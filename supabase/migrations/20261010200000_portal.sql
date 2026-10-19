-- =====================================================================
-- AJUDAX — Etapa 4: portal do solicitante
-- =====================================================================
-- Quais ações o usuário logado pode fazer em um chamado. O portal usa isto
-- para mostrar/esconder botões; as RPCs continuam validando tudo de novo.
-- (O solicitante não lê parametros_empresa, então a janela de reabertura
-- é calculada aqui.)

create or replace function atendimento.acoes_chamado(p_chamado bigint)
returns table (
  pode_responder       boolean,
  pode_avaliar         boolean,
  pode_reabrir         boolean,
  pode_cancelar        boolean,
  pode_abrir_vinculado boolean,
  reabrir_ate          timestamptz   -- fim da janela de reabertura (chamado fechado)
)
language plpgsql stable security definer set search_path = '' as $$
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
  if v_c.comportamento = 'fechado' and v_c.fechado_em is not null then
    v_ate := v_c.fechado_em + make_interval(days => v_dias);
  end if;

  v_reabrir := not v_interno and not v_c.reabertura_bloqueada
    and (v_c.comportamento = 'resolvido' or (v_c.comportamento = 'fechado' and v_ate >= now()));

  return query select
    v_c.comportamento not in ('fechado', 'cancelado')
      and (v_interno or v_c.comportamento <> 'resolvido'),
    not v_interno and v_c.solicitante_id = v_sol
      and v_c.comportamento in ('resolvido', 'fechado') and v_c.avaliado_em is null,
    v_reabrir,
    v_c.comportamento not in ('resolvido', 'fechado', 'cancelado')
      and (v_interno or v_c.solicitante_id = v_sol),
    not v_interno and v_c.comportamento in ('fechado', 'cancelado') and not v_reabrir,
    v_ate;
end $$;

revoke all on function atendimento.acoes_chamado(bigint) from public, anon;
grant execute on function atendimento.acoes_chamado(bigint) to authenticated;
