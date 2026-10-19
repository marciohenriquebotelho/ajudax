-- =====================================================================
-- AJUDAX — Etapa 8: relatório por atendente
-- =====================================================================
-- Mesmo padrão de relatorio_indicadores: security invoker (o RLS limita o
-- supervisor aos chamados dos seus setores) e checagem de perfil.
--
-- Por atendente, no período:
--   atendidos / resolvidos        chamados abertos no período com ele como responsável
--   sla_*_violado                 violações registradas contra ele (responsavel_violacao_*)
--   reaberturas                   reaberturas dos chamados dele
--   transferencias                transferências de setor feitas por ele (chamado_eventos)
--   reclassificacoes_prazo_maior  reclassificações feitas por ele que aumentaram o prazo
--   csat_medio / avaliacoes       notas dos chamados dele

create or replace function atendimento.relatorio_por_atendente(
  p_inicio timestamptz,
  p_fim    timestamptz,
  p_setor  bigint default null
) returns table (
  atendente_id                  bigint,
  atendente                     text,
  atendidos                     bigint,
  resolvidos                    bigint,
  sla_primeira_resposta_violado bigint,
  sla_resolucao_violado         bigint,
  reaberturas                   bigint,
  transferencias                bigint,
  reclassificacoes_prazo_maior  bigint,
  csat_medio                    numeric,
  avaliacoes                    bigint
)
language plpgsql stable security invoker set search_path = '' as $$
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
    (select count(*) from base b where b.responsavel_id = q.id and b.comportamento in ('resolvido', 'fechado')),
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
end $$;

revoke all on function atendimento.relatorio_por_atendente(timestamptz, timestamptz, bigint) from public, anon;
grant execute on function atendimento.relatorio_por_atendente(timestamptz, timestamptz, bigint) to authenticated;
