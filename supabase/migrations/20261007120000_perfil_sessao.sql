-- =====================================================================
-- AJUDAX — Etapa 1: perfil da sessão e cores de SLA do design system
-- =====================================================================

-- Quem está logado, em uma chamada só (roteamento por área e cabeçalho).
-- Precedência: super admin > equipe interna > solicitante.
-- Sem linha = usuário autenticado sem acesso (inativo, empresa inativa ou sem cadastro).
create or replace function administracao.meu_perfil()
returns table (
  tipo          text,     -- 'super_admin' | 'interno' | 'solicitante'
  perfil        text,     -- atendente | supervisor | administrador (interno); null nos demais
  usuario_id    bigint,   -- usuarios_internos.id ou solicitantes.id
  nome          text,
  email         text,
  empresa_id    bigint,
  empresa_nome  text,
  disponivel    boolean,  -- interno: presente/ausente
  cliente_id    bigint,   -- solicitante
  cliente_nome  text,
  gerente       boolean   -- solicitante gerente do cliente
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if app.e_super_admin() then
    return query
      select 'super_admin'::text, null::text, null::bigint,
             coalesce(u.raw_user_meta_data ->> 'nome', u.email::text), u.email::text,
             null::bigint, null::text, null::boolean, null::bigint, null::text, null::boolean
      from auth.users u where u.id = auth.uid();
    return;
  end if;

  return query
    select 'interno'::text, ui.perfil, ui.id, ui.nome, ui.email,
           e.id, e.nome, ui.disponivel, null::bigint, null::text, null::boolean
    from administracao.usuarios_internos ui
    join administracao.empresas e on e.id = ui.empresa_id
    where ui.user_id = auth.uid() and ui.ativo and e.ativo;
  if found then
    return;
  end if;

  return query
    select 'solicitante'::text, null::text, s.id, s.nome, s.email,
           e.id, e.nome, null::boolean, c.id, c.nome, s.gerente
    from administracao.solicitantes s
    join administracao.clientes c on c.id = s.cliente_id
    join administracao.empresas e on e.id = s.empresa_id
    where s.user_id = auth.uid() and s.ativo and c.ativo and e.ativo;
end $$;

revoke all on function administracao.meu_perfil() from public, anon;
grant execute on function administracao.meu_perfil() to authenticated;

-- Cores de situação de SLA alinhadas ao design system (Stitch)
update atendimento.situacoes_sla set cor = '#EF4444' where codigo = 'vencido';
update atendimento.situacoes_sla set cor = '#F59E0B' where codigo = 'proximo';
update atendimento.situacoes_sla set cor = '#10B981' where codigo = 'no_prazo';
update atendimento.situacoes_sla set cor = '#64748B' where codigo = 'pausado';
update atendimento.situacoes_sla set cor = '#94A3B8' where codigo = 'encerrado';
