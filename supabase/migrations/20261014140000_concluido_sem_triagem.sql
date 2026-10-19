-- =====================================================================
-- AJUDAX — "Resolvido" e "Fechado" viram um só: "Concluído".
-- Fim do setor de triagem e do fechamento automático.
-- =====================================================================
-- Concluído: encerra o atendimento (SLA parado), avisa o solicitante para
-- avaliar e abre a janela de reabertura (parametros_empresa.dias_reabertura),
-- contada de concluido_em. A equipe ainda pode responder e mudar o status
-- (conclusão por engano); reclassificar e cancelar, não.
-- Setor do chamado: o da categoria, senão o do produto. Sem nenhum dos dois,
-- a abertura é recusada (não existe mais setor de triagem).

-- 1. Novo comportamento e novo modelo de e-mail ------------------------
insert into atendimento.comportamentos_status (codigo, nome, descricao, pausa_sla, encerrado, ordem) values
  ('concluido', 'Concluído', 'Atendimento encerrado; o solicitante pode avaliar e reabrir dentro do prazo', true, true, 5);
update atendimento.comportamentos_status set ordem = 6 where codigo = 'cancelado';

insert into atendimento.modelos_email (codigo, nome, descricao) values
  ('chamado_concluido', 'Chamado concluído', 'Chamado concluído, com link para avaliar');

-- 2. Conversão dos dados (sem disparar eventos, e-mails nem validações) --
alter table atendimento.chamados disable trigger user;
alter table atendimento.status disable trigger status_validar;

alter table atendimento.chamados rename column resolvido_em to concluido_em;
-- quem estava fechado conta a janela de reabertura a partir do fechamento
update atendimento.chamados set concluido_em = coalesce(fechado_em, concluido_em)
  where comportamento = 'fechado';

-- status "resolvido" viram "concluído"
update atendimento.status
  set comportamento = 'concluido', nome = case when nome = 'Resolvido' then 'Concluído' else nome end
  where comportamento = 'resolvido';
-- empresa sem status resolvido: o próprio "fechado" vira o "concluído"
update atendimento.status s
  set comportamento = 'concluido', nome = case when nome = 'Fechado' then 'Concluído' else nome end
  where s.comportamento = 'fechado'
    and not exists (select 1 from atendimento.status x
                    where x.empresa_id = s.empresa_id and x.comportamento = 'concluido');
-- chamados nos demais status "fechado" passam para o concluído padrão da empresa
update atendimento.chamados c
  set status_id = (select x.id from atendimento.status x
                   where x.empresa_id = c.empresa_id and x.comportamento = 'concluido'
                   order by x.padrao desc, x.ordem limit 1)
  where c.status_id in (select id from atendimento.status where comportamento = 'fechado');
delete from atendimento.status where comportamento = 'fechado';
-- garante um padrão de concluído por empresa
update atendimento.status s set padrao = true
  where s.comportamento = 'concluido'
    and s.id = (select x.id from atendimento.status x
                where x.empresa_id = s.empresa_id and x.comportamento = 'concluido'
                order by x.padrao desc, x.ordem limit 1)
    and not exists (select 1 from atendimento.status y
                    where y.empresa_id = s.empresa_id and y.comportamento = 'concluido' and y.padrao);

update atendimento.chamados set comportamento = 'concluido'
  where comportamento in ('resolvido', 'fechado');

drop index if exists atendimento.chamados_resolvidos;
alter table atendimento.chamados drop column fechado_em;
create index chamados_concluidos on atendimento.chamados (concluido_em) where comportamento = 'concluido';

alter table atendimento.status enable trigger status_validar;
alter table atendimento.chamados enable trigger user;

delete from atendimento.comportamentos_status where codigo in ('resolvido', 'fechado');

update atendimento.fila_emails set modelo = 'chamado_concluido' where modelo = 'chamado_resolvido';
delete from atendimento.fila_emails where modelo = 'fechado_automaticamente';
delete from atendimento.modelos_email where codigo in ('chamado_resolvido', 'fechado_automaticamente');

-- 3. Fim do fechamento automático ---------------------------------------
select cron.unschedule('ajudax-fechamento')
  where exists (select 1 from cron.job where jobname = 'ajudax-fechamento');
drop function app.job_fechamento_automatico();
alter table atendimento.parametros_empresa drop column dias_fechamento_automatico;

-- 4. Fim do setor de triagem --------------------------------------------
drop trigger parametros_validar on atendimento.parametros_empresa;
drop function app.tg_parametros_validar();
drop trigger setor_validar on administracao.setores;
drop function app.tg_setor_validar();
alter table atendimento.parametros_empresa drop column setor_triagem_id;

-- 5. Regras reescritas para "concluido" e sem triagem --------------------
-- Os relatórios mudam a coluna de saída (resolvidos -> concluidos): DROP + CREATE.
drop function atendimento.relatorio_indicadores(timestamptz, timestamptz, bigint, bigint, bigint, bigint, bigint);
drop function atendimento.relatorio_por_atendente(timestamptz, timestamptz, bigint);

-- app.tg_chamados_antes
CREATE OR REPLACE FUNCTION app.tg_chamados_antes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_recalcular boolean := false;
  v_prazos     record;
begin
  -- comportamento espelha o status
  if tg_op = 'INSERT' or new.status_id is distinct from old.status_id then
    select s.comportamento into new.comportamento
    from atendimento.status s where s.id = new.status_id and s.empresa_id = new.empresa_id;
    if new.comportamento is null then
      raise exception 'Status inválido para esta empresa';
    end if;
  end if;

  if tg_op = 'INSERT' then
    v_recalcular := true;
  else
    -- violações: avaliadas com os prazos de antes, se o relógio estava correndo
    if app.comportamento_ativo(old.comportamento) then
      if old.primeira_resposta_em is null and not old.sla_primeira_resposta_violado
         and now() > old.vence_primeira_resposta_em then
        new.sla_primeira_resposta_violado := true;
        new.responsavel_violacao_primeira_resposta_id := old.responsavel_id;
      end if;
      if not old.sla_resolucao_violado and now() > old.vence_resolucao_em then
        new.sla_resolucao_violado := true;
        new.responsavel_violacao_resolucao_id := old.responsavel_id;
      end if;
    end if;

    -- pausa / retomada
    if not app.comportamento_pausa(old.comportamento) and app.comportamento_pausa(new.comportamento) then
      new.sla_pausado_desde := now();
    elsif app.comportamento_pausa(old.comportamento) and not app.comportamento_pausa(new.comportamento) then
      new.sla_minutos_pausados := old.sla_minutos_pausados
        + app.sla_minutos(new.empresa_id, new.base_tempo_sla, old.sla_pausado_desde, now());
      new.sla_pausado_desde := null;
      v_recalcular := true;
    end if;

    -- reclassificação: novos prazos, contados desde a abertura
    if new.categoria_id is distinct from old.categoria_id then
      select * into v_prazos from app.prazos_categoria(new.empresa_id, new.politica_sla_id, new.categoria_id);
      new.prazo_primeira_resposta_min := v_prazos.primeira_resposta_min;
      new.prazo_resolucao_min := v_prazos.resolucao_min;
      v_recalcular := true;
    end if;

    -- datas do ciclo
    if new.comportamento is distinct from old.comportamento then
      if new.comportamento = 'concluido' then new.concluido_em := now(); end if;
      if new.comportamento = 'cancelado' then new.cancelado_em := now(); end if;
    end if;

    if coalesce(current_setting('ajudax.origem', true), '') <> 'job_sla' then
      new.atualizado_em := now();
    end if;
  end if;

  if v_recalcular then
    new.vence_primeira_resposta_em := app.sla_somar(new.empresa_id, new.base_tempo_sla, new.aberto_em,
      new.prazo_primeira_resposta_min + new.sla_minutos_pausados);
    new.vence_resolucao_em := app.sla_somar(new.empresa_id, new.base_tempo_sla, new.aberto_em,
      new.prazo_resolucao_min + new.sla_minutos_pausados);
  end if;

  new.situacao_sla := app.calcular_situacao_sla(new);
  return new;
end $function$;

-- app.tg_chamados_depois
CREATE OR REPLACE FUNCTION app.tg_chamados_depois()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_motivo text := current_setting('ajudax.motivo', true);
begin
  if tg_op = 'INSERT' then
    perform app.registrar_evento(new.empresa_id, new.id, 'criado', null,
      jsonb_build_object('status_id', new.status_id, 'categoria_id', new.categoria_id,
                         'setor_id', new.setor_id, 'canal_id', new.canal_id,
                         'prioridade_id', new.prioridade_id));
    perform app.enfileirar_email(new.id, 'chamado_aberto');
    return new;
  end if;

  if new.status_id is distinct from old.status_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'status_alterado',
      jsonb_build_object('status_id', old.status_id, 'comportamento', old.comportamento),
      jsonb_build_object('status_id', new.status_id, 'comportamento', new.comportamento), v_motivo);
  end if;
  if new.categoria_id is distinct from old.categoria_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'categoria_alterada',
      jsonb_build_object('categoria_id', old.categoria_id, 'prazo_resolucao_min', old.prazo_resolucao_min),
      jsonb_build_object('categoria_id', new.categoria_id, 'prazo_resolucao_min', new.prazo_resolucao_min,
                         'aumentou_prazo', new.prazo_resolucao_min > old.prazo_resolucao_min), v_motivo);
  end if;
  if new.prioridade_id is distinct from old.prioridade_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'prioridade_alterada',
      jsonb_build_object('prioridade_id', old.prioridade_id),
      jsonb_build_object('prioridade_id', new.prioridade_id), v_motivo);
  end if;
  if new.setor_id is distinct from old.setor_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'setor_alterado',
      jsonb_build_object('setor_id', old.setor_id), jsonb_build_object('setor_id', new.setor_id), v_motivo);
  end if;
  if new.responsavel_id is distinct from old.responsavel_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'responsavel_alterado',
      jsonb_build_object('responsavel_id', old.responsavel_id),
      jsonb_build_object('responsavel_id', new.responsavel_id), v_motivo);
  end if;
  if new.sla_primeira_resposta_violado and not old.sla_primeira_resposta_violado then
    perform app.registrar_evento(new.empresa_id, new.id, 'sla_vencido', null,
      jsonb_build_object('prazo', 'primeira_resposta', 'responsavel_id', new.responsavel_violacao_primeira_resposta_id));
  end if;
  if new.sla_resolucao_violado and not old.sla_resolucao_violado then
    perform app.registrar_evento(new.empresa_id, new.id, 'sla_vencido', null,
      jsonb_build_object('prazo', 'resolucao', 'responsavel_id', new.responsavel_violacao_resolucao_id));
  end if;

  if new.comportamento is distinct from old.comportamento then
    if new.comportamento = 'aguardando_solicitante' then
      perform app.enfileirar_email(new.id, 'aguardando_solicitante');
    elsif new.comportamento = 'concluido' then
      perform app.enfileirar_email(new.id, 'chamado_concluido');
    end if;
  end if;
  return new;
end $function$;

-- app.tg_empresa_seed
CREATE OR REPLACE FUNCTION app.tg_empresa_seed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform set_config('ajudax.origem', 'seed', true);
  insert into atendimento.parametros_empresa (empresa_id) values (new.id);

  insert into atendimento.status (empresa_id, nome, comportamento, cor, ordem, padrao) values
    (new.id, 'Novo',                'novo',                   '#3b82f6', 10, true),
    (new.id, 'Em atendimento',      'em_andamento',           '#22c55e', 20, true),
    (new.id, 'Aguardando cliente',  'aguardando_solicitante', '#f59e0b', 30, true),
    (new.id, 'Aguardando terceiro', 'aguardando_terceiro',    '#8b5cf6', 40, true),
    (new.id, 'Concluído',           'concluido',              '#14b8a6', 50, true),
    (new.id, 'Cancelado',           'cancelado',              '#ef4444', 60, true);

  insert into atendimento.politicas_sla (empresa_id, nome, base_tempo, padrao)
  values (new.id, 'Padrão', 'horario_comercial', true);

  insert into atendimento.prioridades (empresa_id, nome, cor, ordem, padrao) values
    (new.id, 'Urgente', '#dc2626', 10, false),
    (new.id, 'Alta',    '#ea580c', 20, false),
    (new.id, 'Média',   '#2563eb', 30, true),
    (new.id, 'Baixa',   '#64748b', 40, false);

  insert into atendimento.canais_origem (empresa_id, nome, portal, ordem) values
    (new.id, 'Portal',     true,  10),
    (new.id, 'Telefone',   false, 20),
    (new.id, 'E-mail',     false, 30),
    (new.id, 'WhatsApp',   false, 40),
    (new.id, 'Presencial', false, 50),
    (new.id, 'Interno',    false, 60);
  perform set_config('ajudax.origem', '', true);

  insert into administracao.horarios_atendimento (empresa_id, dia_semana, inicio, fim)
  select new.id, d, time '08:00', time '18:00' from generate_series(1, 5) d;
  return new;
end $function$;

-- app.tg_status_validar
CREATE OR REPLACE FUNCTION app.tg_status_validar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'UPDATE' and old.ativo and not new.ativo then
    if old.padrao then
      raise exception 'Não é possível desativar o status padrão de um comportamento';
    end if;
    if exists (select 1 from atendimento.chamados c where c.status_id = old.id
               and c.comportamento not in ('concluido', 'cancelado')) then
      raise exception 'Status em uso por chamados abertos';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.comportamento is distinct from old.comportamento
     and exists (select 1 from atendimento.chamados c where c.status_id = old.id) then
    raise exception 'Não é possível mudar o comportamento de um status já usado';
  end if;
  -- ao marcar um novo padrão, desmarca o anterior do mesmo comportamento
  if new.padrao and (tg_op = 'INSERT' or not old.padrao) then
    update atendimento.status set padrao = false
    where empresa_id = new.empresa_id and comportamento = new.comportamento
      and padrao and id <> new.id;
  end if;
  return new;
end $function$;

-- atendimento.abrir_chamado
CREATE OR REPLACE FUNCTION atendimento.abrir_chamado(p_produto bigint, p_categoria bigint, p_assunto text, p_descricao text, p_prioridade bigint DEFAULT NULL::bigint, p_anexos jsonb DEFAULT '[]'::jsonb, p_solicitante bigint DEFAULT NULL::bigint, p_canal bigint DEFAULT NULL::bigint, p_relacionado bigint DEFAULT NULL::bigint)
 RETURNS atendimento.chamados
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_interno   bigint := app.empresa_interno();
  v_empresa   bigint;
  v_sol       administracao.solicitantes;
  v_cat       atendimento.categorias;
  v_prod      administracao.produtos;
  v_param     atendimento.parametros_empresa;
  v_politica  atendimento.politicas_sla;
  v_prazos    record;
  v_protocolo bigint;
  v_setor     bigint;
  v_canal     bigint;
  v_prioridade bigint;
  v_c         atendimento.chamados;
  v_rel       atendimento.chamados;
begin
  -- quem está abrindo
  if v_interno is not null then
    if p_solicitante is null then
      raise exception 'Informe o solicitante';
    end if;
    select * into v_sol from administracao.solicitantes
      where id = p_solicitante and empresa_id = v_interno and ativo;
    select id into v_canal from atendimento.canais_origem
      where id = p_canal and empresa_id = v_interno and ativo and not portal;
    if v_canal is null then
      raise exception 'Informe o canal de origem do chamado';
    end if;
  else
    if p_solicitante is not null and p_solicitante is distinct from app.meu_solicitante_id() then
      raise exception 'Solicitante só abre chamado para si mesmo';
    end if;
    select * into v_sol from administracao.solicitantes
      where user_id = auth.uid() and app.solicitante_empresa() is not null;
    select id into v_canal from atendimento.canais_origem
      where empresa_id = v_sol.empresa_id and portal;
  end if;
  if v_sol.id is null then
    raise exception 'Solicitante não encontrado';
  end if;
  v_empresa := v_sol.empresa_id;

  -- produto contratado pelo cliente e categoria ativa
  select p.* into v_prod from administracao.produtos p
  join administracao.cliente_produtos cp on cp.produto_id = p.id and cp.cliente_id = v_sol.cliente_id
  where p.id = p_produto and p.empresa_id = v_empresa and p.ativo;
  if v_prod.id is null then
    raise exception 'Produto não contratado por este cliente';
  end if;

  select * into v_cat from atendimento.categorias
  where id = p_categoria and empresa_id = v_empresa and ativo;
  if v_cat.id is null then
    raise exception 'Categoria inválida';
  end if;

  if p_relacionado is not null then
    select * into v_rel from atendimento.chamados where id = p_relacionado and empresa_id = v_empresa;
    if v_rel.id is null or v_rel.cliente_id <> v_sol.cliente_id then
      raise exception 'Chamado relacionado inválido';
    end if;
  end if;

  -- prioridade: a informada (se ativa) ou a padrão
  select id into v_prioridade from atendimento.prioridades
  where empresa_id = v_empresa and ativo
    and (id = p_prioridade or (p_prioridade is null and padrao));
  if v_prioridade is null then
    raise exception 'Prioridade inválida';
  end if;

  -- setor: o da categoria, senão o do produto
  select * into v_param from atendimento.parametros_empresa where empresa_id = v_empresa;
  v_setor := coalesce(v_cat.setor_id, v_prod.setor_id);
  if v_setor is null then
    raise exception 'Esta categoria e este produto não têm setor definido. O administrador precisa configurar o setor em um deles';
  end if;

  -- política: do cliente, senão a padrão
  select pol.* into v_politica from atendimento.politicas_sla pol
  join atendimento.cliente_politica_sla cp on cp.politica_sla_id = pol.id
  where cp.cliente_id = v_sol.cliente_id;
  if v_politica.id is null then
    select * into v_politica from atendimento.politicas_sla where empresa_id = v_empresa and padrao;
  end if;
  select * into v_prazos from app.prazos_categoria(v_empresa, v_politica.id, v_cat.id);

  -- protocolo sequencial por empresa
  update administracao.empresas set proximo_protocolo = proximo_protocolo + 1
  where id = v_empresa returning proximo_protocolo - 1 into v_protocolo;

  insert into atendimento.chamados (
    empresa_id, protocolo, numero, cliente_id, solicitante_id, aberto_por_id, canal_id,
    produto_id, categoria_id, setor_id, status_id, prioridade_id, assunto, descricao,
    politica_sla_id, base_tempo_sla, prazo_primeira_resposta_min, prazo_resolucao_min,
    chamado_relacionado_id
  ) values (
    v_empresa, v_protocolo, v_param.prefixo_protocolo || '-' || v_protocolo,
    v_sol.cliente_id, v_sol.id, case when v_interno is not null then app.meu_interno_id() end, v_canal,
    v_prod.id, v_cat.id, v_setor, app.status_padrao(v_empresa, 'novo'),
    v_prioridade, trim(p_assunto), p_descricao,
    v_politica.id, v_politica.base_tempo, v_prazos.primeira_resposta_min, v_prazos.resolucao_min,
    p_relacionado
  ) returning * into v_c;

  perform app.registrar_anexos(v_c, null, false, p_anexos);
  perform app.distribuir(v_c.id);

  select * into v_c from atendimento.chamados where id = v_c.id;
  return v_c;
end $function$;

-- atendimento.acoes_chamado
CREATE OR REPLACE FUNCTION atendimento.acoes_chamado(p_chamado bigint)
 RETURNS TABLE(pode_responder boolean, pode_avaliar boolean, pode_reabrir boolean, pode_cancelar boolean, pode_abrir_vinculado boolean, reabrir_ate timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c        atendimento.chamados;
  v_dias     integer;
  v_sol      bigint := app.meu_solicitante_id();
  v_interno  boolean := app.empresa_interno() is not null;
  v_ate      timestamptz;
  v_reabrir  boolean;
begin
  select * into v_c from atendimento.chamados where id = p_chamado;
  if not found or not app.chamado_visivel(v_c) then
    return;
  end if;

  select p.dias_reabertura into v_dias from atendimento.parametros_empresa p where p.empresa_id = v_c.empresa_id;
  if v_c.comportamento = 'concluido' and v_c.concluido_em is not null then
    v_ate := v_c.concluido_em + make_interval(days => v_dias);
  end if;

  v_reabrir := not v_interno and not v_c.reabertura_bloqueada
    and v_c.comportamento = 'concluido' and v_ate >= now();

  return query select
    v_c.comportamento <> 'cancelado'
      and (v_interno or v_c.comportamento <> 'concluido'),
    not v_interno and v_c.solicitante_id = v_sol
      and v_c.comportamento = 'concluido' and v_c.avaliado_em is null,
    v_reabrir,
    v_c.comportamento not in ('concluido', 'cancelado')
      and (v_interno or v_c.solicitante_id = v_sol),
    not v_interno and v_c.comportamento in ('concluido', 'cancelado') and not v_reabrir,
    v_ate;
end $function$;

-- atendimento.adicionar_responsavel
CREATE OR REPLACE FUNCTION atendimento.adicionar_responsavel(p_chamado bigint, p_atendente bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  perform app.exigir_gestor_responsaveis(v_c);
  if v_c.comportamento = 'cancelado' then
    raise exception 'Chamado encerrado não recebe novos responsáveis';
  end if;
  if not exists (select 1 from administracao.usuarios_internos u
                 where u.id = p_atendente and u.empresa_id = v_c.empresa_id and u.ativo) then
    raise exception 'Atendente inválido';
  end if;
  if p_atendente = v_c.responsavel_id then
    raise exception 'Esta pessoa já é a responsável principal';
  end if;

  -- Sem principal: quem entra vira o principal
  if v_c.responsavel_id is null then
    perform set_config('ajudax.motivo', 'Responsável definido', true);
    update atendimento.chamados set responsavel_id = p_atendente where id = v_c.id;
    update administracao.usuarios_internos set ultima_atribuicao_em = now() where id = p_atendente;
    return;
  end if;

  insert into atendimento.chamado_responsaveis (empresa_id, chamado_id, usuario_id, adicionado_por)
  values (v_c.empresa_id, v_c.id, p_atendente, auth.uid())
  on conflict do nothing;
  if not found then
    raise exception 'Esta pessoa já é corresponsável pelo chamado';
  end if;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'responsavel_adicionado', null,
    jsonb_build_object('responsavel_id', p_atendente));
end $function$;

-- atendimento.alterar_status
CREATE OR REPLACE FUNCTION atendimento.alterar_status(p_chamado bigint, p_status bigint, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
  v_s atendimento.status;
begin
  select * into v_s from atendimento.status where id = p_status and empresa_id = v_c.empresa_id and ativo;
  if v_s.id is null then
    raise exception 'Status inválido';
  end if;
  if v_c.comportamento = 'cancelado' then
    raise exception 'Chamado cancelado não muda de status';
  end if;
  if v_s.comportamento = 'cancelado' and coalesce(trim(p_motivo), '') = '' then
    raise exception 'Informe o motivo do cancelamento';
  end if;
  perform set_config('ajudax.motivo', coalesce(p_motivo, ''), true);
  update atendimento.chamados set status_id = p_status where id = v_c.id;
end $function$;

-- atendimento.avaliar_chamado
CREATE OR REPLACE FUNCTION atendimento.avaliar_chamado(p_chamado bigint, p_nota integer, p_comentario text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  if p_nota not between 1 and 5 then
    raise exception 'A nota deve ser de 1 a 5';
  end if;
  if v_c.solicitante_id is distinct from app.meu_solicitante_id() then
    raise exception 'Somente quem abriu o chamado pode avaliar';
  end if;
  if v_c.comportamento <> 'concluido' or v_c.avaliado_em is not null then
    raise exception 'Este chamado não está disponível para avaliação';
  end if;
  perform set_config('ajudax.motivo', 'Avaliado pelo solicitante', true);
  update atendimento.chamados set
    avaliacao_nota = p_nota, avaliacao_comentario = p_comentario, avaliado_em = now()
  where id = v_c.id;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'avaliado', null,
    jsonb_build_object('nota', p_nota));
end $function$;

-- atendimento.cancelar_chamado
CREATE OR REPLACE FUNCTION atendimento.cancelar_chamado(p_chamado bigint, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  if v_c.comportamento in ('concluido', 'cancelado') then
    raise exception 'Chamado já encerrado';
  end if;
  if app.empresa_interno() is not null then
    if coalesce(trim(p_motivo), '') = '' then
      raise exception 'Informe o motivo do cancelamento';
    end if;
  elsif v_c.solicitante_id is distinct from app.meu_solicitante_id() then
    raise exception 'Somente quem abriu o chamado pode cancelá-lo';
  end if;
  perform set_config('ajudax.motivo', coalesce(p_motivo, ''), true);
  update atendimento.chamados set status_id = app.status_padrao(v_c.empresa_id, 'cancelado') where id = v_c.id;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'cancelado', null, null, p_motivo);
end $function$;

-- atendimento.reabrir_chamado
CREATE OR REPLACE FUNCTION atendimento.reabrir_chamado(p_chamado bigint, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c     atendimento.chamados := app.exigir_chamado(p_chamado);
  v_dias  integer;
  v_resp  bigint;
begin
  if app.solicitante_empresa() is null then
    raise exception 'Somente o solicitante pode reabrir o chamado';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Conte o que ainda não foi resolvido';
  end if;
  if v_c.reabertura_bloqueada then
    raise exception 'Este chamado não pode ser reaberto. Abra um novo chamado vinculado a ele.';
  end if;
  select dias_reabertura into v_dias from atendimento.parametros_empresa where empresa_id = v_c.empresa_id;
  if v_c.comportamento <> 'concluido' then
    raise exception 'Somente chamados concluídos podem ser reabertos';
  end if;
  if v_c.concluido_em < now() - make_interval(days => v_dias) then
    raise exception 'Prazo de reabertura encerrado. Abra um novo chamado vinculado a este.';
  end if;

  -- mantém o responsável se ainda pode atender este setor
  select u.id into v_resp from administracao.usuarios_internos u
  join administracao.usuario_setores us on us.usuario_id = u.id and us.setor_id = v_c.setor_id
  where u.id = v_c.responsavel_id and u.ativo and u.disponivel;

  perform set_config('ajudax.motivo', p_motivo, true);
  update atendimento.chamados set
    status_id = app.status_padrao(v_c.empresa_id, 'em_andamento'),
    responsavel_id = v_resp,
    reaberturas = reaberturas + 1,
    avaliacao_nota = null, avaliacao_comentario = null, avaliado_em = null
  where id = v_c.id;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'reaberto', null, null, p_motivo);
  insert into atendimento.mensagens (empresa_id, chamado_id, interna, autor_id, autor_interno, autor_nome, corpo)
  select v_c.empresa_id, v_c.id, false, auth.uid(), false, s.nome, 'Chamado reaberto: ' || p_motivo
  from administracao.solicitantes s where s.user_id = auth.uid();
  perform app.distribuir(v_c.id);
end $function$;

-- atendimento.reclassificar_chamado
CREATE OR REPLACE FUNCTION atendimento.reclassificar_chamado(p_chamado bigint, p_categoria bigint, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Informe o motivo da reclassificação';
  end if;
  if not exists (select 1 from atendimento.categorias where id = p_categoria and empresa_id = v_c.empresa_id and ativo) then
    raise exception 'Categoria inválida';
  end if;
  if v_c.comportamento in ('concluido', 'cancelado') then
    raise exception 'Chamado encerrado não pode ser reclassificado';
  end if;
  perform set_config('ajudax.motivo', p_motivo, true);
  update atendimento.chamados set categoria_id = p_categoria where id = v_c.id;
end $function$;

-- atendimento.responder_chamado
CREATE OR REPLACE FUNCTION atendimento.responder_chamado(p_chamado bigint, p_corpo text, p_interna boolean DEFAULT false, p_anexos jsonb DEFAULT '[]'::jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c       atendimento.chamados := app.exigir_chamado(p_chamado);
  v_interno boolean := app.empresa_interno() is not null;
  v_nome    text;
  v_msg     bigint;
begin
  if v_c.comportamento = 'cancelado' then
    raise exception 'Chamado cancelado. Abra um novo chamado vinculado a este.';
  end if;

  if v_interno then
    select nome into v_nome from administracao.usuarios_internos where user_id = auth.uid();
  else
    if p_interna then
      raise exception 'Operação não permitida';
    end if;
    if v_c.comportamento = 'concluido' then
      raise exception 'Chamado concluído. Use a opção Reabrir se o problema continua.';
    end if;
    select nome into v_nome from administracao.solicitantes where user_id = auth.uid();
  end if;

  insert into atendimento.mensagens (empresa_id, chamado_id, interna, autor_id, autor_interno, autor_nome, corpo)
  values (v_c.empresa_id, v_c.id, coalesce(p_interna, false), auth.uid(), v_interno, v_nome, p_corpo)
  returning id into v_msg;

  perform app.registrar_anexos(v_c, v_msg, coalesce(p_interna, false), p_anexos);
  perform app.registrar_evento(v_c.empresa_id, v_c.id,
    case when p_interna then 'nota_interna' else 'mensagem_publica' end,
    null, jsonb_build_object('mensagem_id', v_msg));

  if v_interno and not coalesce(p_interna, false) then
    if v_c.primeira_resposta_em is null then
      update atendimento.chamados set primeira_resposta_em = now() where id = v_c.id;
      perform app.registrar_evento(v_c.empresa_id, v_c.id, 'primeira_resposta');
    end if;
    if v_c.comportamento = 'novo' then
      update atendimento.chamados set status_id = app.status_padrao(v_c.empresa_id, 'em_andamento')
      where id = v_c.id;
    end if;
    perform app.enfileirar_email(v_c.id, 'resposta_atendente', jsonb_build_object('mensagem_id', v_msg));
  elsif not v_interno and v_c.comportamento = 'aguardando_solicitante' then
    perform set_config('ajudax.motivo', 'Resposta do solicitante', true);
    update atendimento.chamados set status_id = app.status_padrao(v_c.empresa_id, 'em_andamento')
    where id = v_c.id;
  end if;
  return v_msg;
end $function$;

-- atendimento.relatorio_indicadores
CREATE FUNCTION atendimento.relatorio_indicadores(p_inicio timestamp with time zone, p_fim timestamp with time zone, p_setor bigint DEFAULT NULL::bigint, p_cliente bigint DEFAULT NULL::bigint, p_produto bigint DEFAULT NULL::bigint, p_categoria bigint DEFAULT NULL::bigint, p_responsavel bigint DEFAULT NULL::bigint)
 RETURNS TABLE(abertos bigint, concluidos bigint, cancelados bigint, pct_primeira_resposta_no_prazo numeric, pct_resolucao_no_prazo numeric, media_primeira_resposta_min numeric, media_resolucao_min numeric, csat_medio numeric, taxa_avaliacao numeric, reaberturas bigint, reclassificacoes_prazo_maior bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  if coalesce(app.perfil()::text, '') not in ('supervisor', 'administrador') then
    raise exception 'Relatórios disponíveis para supervisor e administrador';
  end if;
  return query
  with base as (
    select c.* from atendimento.chamados c
    where c.aberto_em >= p_inicio and c.aberto_em < p_fim
      and (p_setor is null or c.setor_id = p_setor)
      and (p_cliente is null or c.cliente_id = p_cliente)
      and (p_produto is null or c.produto_id = p_produto)
      and (p_categoria is null or c.categoria_id = p_categoria)
      and (p_responsavel is null or c.responsavel_id = p_responsavel)
  ), encerrados as (
    select * from base where comportamento = 'concluido'
  )
  select
    (select count(*) from base),
    (select count(*) from encerrados),
    (select count(*) from base where comportamento = 'cancelado'),
    (select round(100.0 * count(*) filter (where not sla_primeira_resposta_violado)
                 / nullif(count(*), 0), 1)
       from base where primeira_resposta_em is not null or sla_primeira_resposta_violado),
    (select round(100.0 * count(*) filter (where not sla_resolucao_violado)
                 / nullif(count(*), 0), 1)
       from base where comportamento = 'concluido' or sla_resolucao_violado),
    (select round(avg(app.sla_minutos(empresa_id, base_tempo_sla, aberto_em, primeira_resposta_em)), 0)
       from base where primeira_resposta_em is not null),
    (select round(avg(greatest(app.sla_minutos(empresa_id, base_tempo_sla, aberto_em, concluido_em)
                               - sla_minutos_pausados, 0)), 0)
       from encerrados where concluido_em is not null),
    (select round(avg(avaliacao_nota), 2) from encerrados where avaliacao_nota is not null),
    (select round(100.0 * count(*) filter (where avaliacao_nota is not null) / nullif(count(*), 0), 1)
       from encerrados),
    (select coalesce(sum(b.reaberturas), 0)::bigint from base b),
    (select count(*) from atendimento.chamado_eventos e
       join base b on b.id = e.chamado_id
       where e.tipo = 'categoria_alterada' and (e.para ->> 'aumentou_prazo')::boolean);
end $function$;

-- atendimento.relatorio_por_atendente
CREATE FUNCTION atendimento.relatorio_por_atendente(p_inicio timestamp with time zone, p_fim timestamp with time zone, p_setor bigint DEFAULT NULL::bigint)
 RETURNS TABLE(atendente_id bigint, atendente text, atendidos bigint, concluidos bigint, sla_primeira_resposta_violado bigint, sla_resolucao_violado bigint, reaberturas bigint, transferencias bigint, reclassificacoes_prazo_maior bigint, csat_medio numeric, avaliacoes bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  if coalesce(app.perfil()::text, '') not in ('supervisor', 'administrador') then
    raise exception 'Relatórios disponíveis para supervisor e administrador';
  end if;
  if p_fim <= p_inicio then
    raise exception 'O fim do período deve ser depois do início';
  end if;

  return query
  with base as (
    select c.* from atendimento.chamados c
    where c.aberto_em >= p_inicio and c.aberto_em < p_fim
      and (p_setor is null or c.setor_id = p_setor)
  ), eventos as (
    select e.tipo, e.autor_id, e.para
    from atendimento.chamado_eventos e
    join atendimento.chamados c on c.id = e.chamado_id
    where e.criado_em >= p_inicio and e.criado_em < p_fim
      and e.tipo in ('setor_alterado', 'categoria_alterada')
      and (p_setor is null or c.setor_id = p_setor
           or (e.tipo = 'setor_alterado' and (e.de ->> 'setor_id')::bigint = p_setor))
  ), equipe as (
    -- Atendentes do escopo: do setor filtrado (ou dos setores do supervisor), mais quem teve atividade
    select u.id, u.user_id, u.nome
    from administracao.usuarios_internos u
    where u.empresa_id = app.empresa_interno()
      and (
        (u.ativo and exists (
           select 1 from administracao.usuario_setores us
           where us.usuario_id = u.id
             and (p_setor is null or us.setor_id = p_setor)
             and (app.e_admin() or us.setor_id in (select app.meus_setores()))))
        or u.id in (select b.responsavel_id from base b)
        or u.id in (select b.responsavel_violacao_primeira_resposta_id from base b)
        or u.id in (select b.responsavel_violacao_resolucao_id from base b)
        or u.user_id in (select ev.autor_id from eventos ev)
      )
  )
  select
    q.id,
    q.nome,
    (select count(*) from base b where b.responsavel_id = q.id),
    (select count(*) from base b where b.responsavel_id = q.id and b.comportamento = 'concluido'),
    (select count(*) from base b where b.responsavel_violacao_primeira_resposta_id = q.id),
    (select count(*) from base b where b.responsavel_violacao_resolucao_id = q.id),
    (select coalesce(sum(b.reaberturas), 0)::bigint from base b where b.responsavel_id = q.id),
    (select count(*) from eventos ev where ev.autor_id = q.user_id and ev.tipo = 'setor_alterado'),
    (select count(*) from eventos ev where ev.autor_id = q.user_id and ev.tipo = 'categoria_alterada'
       and coalesce((ev.para ->> 'aumentou_prazo')::boolean, false)),
    (select round(avg(b.avaliacao_nota), 2) from base b where b.responsavel_id = q.id and b.avaliacao_nota is not null),
    (select count(*) from base b where b.responsavel_id = q.id and b.avaliacao_nota is not null)
  from equipe q
  order by q.nome;
end $function$;

revoke all on function atendimento.relatorio_indicadores(timestamptz, timestamptz, bigint, bigint, bigint, bigint, bigint) from public, anon;
revoke all on function atendimento.relatorio_por_atendente(timestamptz, timestamptz, bigint) from public, anon;
grant execute on function atendimento.relatorio_indicadores(timestamptz, timestamptz, bigint, bigint, bigint, bigint, bigint) to authenticated;
grant execute on function atendimento.relatorio_por_atendente(timestamptz, timestamptz, bigint) to authenticated;
