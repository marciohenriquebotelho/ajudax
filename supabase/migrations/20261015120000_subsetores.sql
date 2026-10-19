-- =====================================================================
-- AJUDAX — Setores e subsetores (dois níveis)
-- =====================================================================
-- Setor principal (sem pai) agrupa subsetores. O chamado pode ficar no
-- setor ou no subsetor. Regra central: um usuário atende um setor se
-- estiver ligado a ele, ao pai dele ou a um dos filhos dele:
--   - chamado no pai (Desenvolvimento) vai para quem está nele ou em
--     qualquer subsetor dele;
--   - chamado no subsetor (Dev Backend) vai para quem está nele ou no pai.
-- Visibilidade segue a mesma regra (app.meus_setores). Relatórios e
-- filtros pelo pai somam os subsetores.

alter table administracao.setores add column setor_pai_id bigint;
alter table administracao.setores
  add foreign key (empresa_id, setor_pai_id) references administracao.setores(empresa_id, id);
create index setores_pai on administracao.setores (setor_pai_id);

-- Dois níveis: o pai é sempre um setor principal, e quem tem subsetores não vira subsetor.
create or replace function app.tg_setor_hierarquia() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.setor_pai_id is not null then
    if new.setor_pai_id = new.id then
      raise exception 'Um setor não pode ser subsetor dele mesmo';
    end if;
    if exists (select 1 from administracao.setores p
               where p.id = new.setor_pai_id and p.setor_pai_id is not null) then
      raise exception 'Escolha um setor principal como pai: subsetores não têm subsetores';
    end if;
    if tg_op = 'UPDATE' and exists (select 1 from administracao.setores f where f.setor_pai_id = new.id) then
      raise exception 'Este setor tem subsetores e não pode virar subsetor de outro';
    end if;
  end if;
  return new;
end $$;

create trigger setor_hierarquia before insert or update of setor_pai_id on administracao.setores
for each row execute function app.tg_setor_hierarquia();

-- O setor, o pai e os filhos: quem está em qualquer um deles atende o setor.
create or replace function app.setores_relacionados(p_setor bigint) returns setof bigint
language sql stable security definer set search_path = '' as $$
  select p_setor
  union
  select s.setor_pai_id from administracao.setores s where s.id = p_setor and s.setor_pai_id is not null
  union
  select f.id from administracao.setores f where f.setor_pai_id = p_setor;
$$;

-- O setor e os subsetores dele (relatórios e filtros pelo pai somam os filhos).
create or replace function app.setor_e_filhos(p_setor bigint) returns setof bigint
language sql stable security definer set search_path = '' as $$
  select p_setor
  union
  select f.id from administracao.setores f where f.setor_pai_id = p_setor;
$$;

create or replace function app.atende_setor(p_usuario bigint, p_setor bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from administracao.usuario_setores us
    where us.usuario_id = p_usuario and us.setor_id in (select app.setores_relacionados(p_setor))
  );
$$;

revoke all on function app.tg_setor_hierarquia(), app.setores_relacionados(bigint),
  app.setor_e_filhos(bigint), app.atende_setor(bigint, bigint) from public, anon, authenticated;
-- Os relatórios rodam com o papel do usuário (security invoker) e filtram por setor
grant execute on function app.setores_relacionados(bigint), app.setor_e_filhos(bigint) to authenticated;

-- Exclusão: subsetores também contam como vínculo
create or replace function app.tg_setor_excluir() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v text;
begin
  if not exists (select 1 from administracao.empresas e where e.id = old.empresa_id) then
    return old;
  end if;
  v := app.texto_vinculos(array[
    app.qtd_texto((select count(*) from administracao.setores f where f.setor_pai_id = old.id), 'subsetor', 'subsetores'),
    app.qtd_texto((select count(*) from atendimento.chamados c where c.setor_id = old.id), 'chamado', 'chamados'),
    app.qtd_texto((select count(*) from atendimento.categorias c where c.setor_id = old.id), 'categoria', 'categorias'),
    app.qtd_texto((select count(*) from administracao.produtos p where p.setor_id = old.id), 'produto', 'produtos'),
    app.qtd_texto((select count(*) from administracao.usuario_setores u where u.setor_id = old.id), 'usuário', 'usuários')]);
  if v is not null then
    raise exception 'Não é possível excluir: o setor está ligado a %. Desative-o em vez de excluir.', v;
  end if;
  return old;
end $$;

-- Regras que olham "quem atende o setor", agora pela hierarquia
-- app.meus_setores
CREATE OR REPLACE FUNCTION app.meus_setores()
 RETURNS SETOF bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- os setores em que está, mais o pai e os filhos de cada um (pai inclui os filhos)
  select distinct r.id
  from administracao.usuario_setores us
  join administracao.setores s on s.id = us.setor_id
  cross join lateral app.setores_relacionados(us.setor_id) r(id)
  where us.usuario_id = app.meu_interno_id() and s.ativo and app.empresa_interno() is not null;
$function$;

-- app.escolher_atendente
CREATE OR REPLACE FUNCTION app.escolher_atendente(p_empresa bigint, p_setor bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_regra text;
  v_id    bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_setor::text, 0));
  select regra_distribuicao into v_regra from atendimento.parametros_empresa where empresa_id = p_empresa;

  with candidatos as (
    select u.id, u.nome, u.ultima_atribuicao_em,
           (select count(*) from atendimento.chamados c
             where c.responsavel_id = u.id
               and not app.comportamento_encerrado(c.comportamento)) as carga
    from administracao.usuarios_internos u
    where u.empresa_id = p_empresa and u.ativo and u.disponivel
      and app.atende_setor(u.id, p_setor)
  )
  select id into v_id
  from candidatos
  order by
    case when v_regra = 'menor_carga' then carga end asc,
    ultima_atribuicao_em asc nulls first,
    case when v_regra <> 'menor_carga' then carga end asc,
    nome asc
  limit 1;

  return v_id;
end $function$;

-- atendimento.definir_disponibilidade
CREATE OR REPLACE FUNCTION atendimento.definir_disponibilidade(p_disponivel boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_u  administracao.usuarios_internos := app.exigir_interno();
  v_id bigint;
begin
  update administracao.usuarios_internos set disponivel = p_disponivel where id = v_u.id;
  if p_disponivel then
    for v_id in
      select c.id from atendimento.chamados c
      where c.empresa_id = v_u.empresa_id and c.responsavel_id is null
        and app.comportamento_ativo(c.comportamento)
        and app.atende_setor(v_u.id, c.setor_id)
      order by c.vence_resolucao_em
    loop
      perform app.distribuir(v_id);
    end loop;
  end if;
end $function$;

-- atendimento.reatribuir_chamado
CREATE OR REPLACE FUNCTION atendimento.reatribuir_chamado(p_chamado bigint, p_atendente bigint, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  perform app.exigir_dono_ou_admin(v_c);
  if not exists (select 1 from administracao.usuarios_internos u
                 where u.id = p_atendente and u.empresa_id = v_c.empresa_id and u.ativo
                   and app.atende_setor(u.id, v_c.setor_id)) then
    raise exception 'Atendente não pertence ao setor do chamado';
  end if;
  perform set_config('ajudax.motivo', coalesce(p_motivo, ''), true);
  update atendimento.chamados set responsavel_id = p_atendente where id = v_c.id;
  update administracao.usuarios_internos set ultima_atribuicao_em = now() where id = p_atendente;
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
  where u.id = v_c.responsavel_id and u.ativo and u.disponivel
    and app.atende_setor(u.id, v_c.setor_id);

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

-- atendimento.relatorio_por_atendente
CREATE OR REPLACE FUNCTION atendimento.relatorio_por_atendente(p_inicio timestamp with time zone, p_fim timestamp with time zone, p_setor bigint DEFAULT NULL::bigint)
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
      and (p_setor is null or c.setor_id in (select app.setor_e_filhos(p_setor)))
  ), eventos as (
    select e.tipo, e.autor_id, e.para
    from atendimento.chamado_eventos e
    join atendimento.chamados c on c.id = e.chamado_id
    where e.criado_em >= p_inicio and e.criado_em < p_fim
      and e.tipo in ('setor_alterado', 'categoria_alterada')
      and (p_setor is null or c.setor_id in (select app.setor_e_filhos(p_setor))
           or (e.tipo = 'setor_alterado' and (e.de ->> 'setor_id')::bigint in (select app.setor_e_filhos(p_setor))))
  ), equipe as (
    -- Atendentes do escopo: do setor filtrado (ou dos setores do supervisor), mais quem teve atividade
    select u.id, u.user_id, u.nome
    from administracao.usuarios_internos u
    where u.empresa_id = app.empresa_interno()
      and (
        (u.ativo and exists (
           select 1 from administracao.usuario_setores us
           where us.usuario_id = u.id
             and (p_setor is null or us.setor_id in (select app.setores_relacionados(p_setor)))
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

-- atendimento.relatorio_indicadores
CREATE OR REPLACE FUNCTION atendimento.relatorio_indicadores(p_inicio timestamp with time zone, p_fim timestamp with time zone, p_setor bigint DEFAULT NULL::bigint, p_cliente bigint DEFAULT NULL::bigint, p_produto bigint DEFAULT NULL::bigint, p_categoria bigint DEFAULT NULL::bigint, p_responsavel bigint DEFAULT NULL::bigint)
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
      and (p_setor is null or c.setor_id in (select app.setor_e_filhos(p_setor)))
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
