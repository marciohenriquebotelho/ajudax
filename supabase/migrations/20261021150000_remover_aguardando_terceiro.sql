-- =====================================================================
-- AJUDAX — Fim do comportamento "Aguardando terceiro"
-- =====================================================================
-- Ficam: novo, em andamento, aguardando solicitante, concluído e cancelado.
-- Não há conversão automática de chamados: mover para "em andamento"
-- retomaria o SLA e para "aguardando solicitante" avisaria o cliente.
-- Se algum chamado ainda estiver nesse comportamento, a migration para e
-- pede que ele seja movido antes.

do $$
declare
  v_qtd bigint;
begin
  select count(*) into v_qtd from atendimento.chamados where comportamento = 'aguardando_terceiro';
  if v_qtd > 0 then
    raise exception 'Há % chamado(s) em status "Aguardando terceiro". Mova-os para outro status antes de aplicar esta migration.', v_qtd;
  end if;
end $$;

-- Status desse comportamento (inclusive o padrão, que o trigger de exclusão protege).
-- setor_status_padrao sai junto pelo on delete cascade.
alter table atendimento.status disable trigger status_excluir;
delete from atendimento.status where comportamento = 'aguardando_terceiro';
alter table atendimento.status enable trigger status_excluir;

delete from atendimento.comportamentos_status where codigo = 'aguardando_terceiro';
update atendimento.comportamentos_status set ordem = 4 where codigo = 'concluido';
update atendimento.comportamentos_status set ordem = 5 where codigo = 'cancelado';

-- Empresas novas não recebem mais o status "Aguardando terceiro"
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
