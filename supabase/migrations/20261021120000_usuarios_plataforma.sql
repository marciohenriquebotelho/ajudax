-- =====================================================================
-- AJUDAX — Plataforma: usuários internos de cada empresa
-- =====================================================================
-- O super admin não lê usuarios_internos nem setores pelo RLS (ele não
-- pertence a nenhuma empresa). Estas funções dão a ele a lista da equipe
-- de uma empresa e a edição do cadastro. A criação do acesso e a troca de
-- senha continuam no servidor com a service role (Supabase Auth).

-- Equipe interna da empresa, com setores e situação do acesso.
create or replace function administracao.usuarios_empresa_plataforma(p_empresa bigint)
returns table (
  id               bigint,
  user_id          uuid,
  nome             text,
  email            text,
  perfil           text,
  ativo            boolean,
  setores          bigint[],
  convite_pendente boolean,     -- nunca entrou
  ultimo_acesso_em timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.e_super_admin() then
    raise exception 'Acesso restrito ao administrador da plataforma';
  end if;

  return query
    select ui.id, ui.user_id, ui.nome, ui.email, ui.perfil, ui.ativo,
           coalesce(array_agg(us.setor_id order by us.setor_id) filter (where us.setor_id is not null), '{}'),
           u.last_sign_in_at is null,
           u.last_sign_in_at
    from administracao.usuarios_internos ui
    left join auth.users u on u.id = ui.user_id
    left join administracao.usuario_setores us on us.usuario_id = ui.id
    where ui.empresa_id = p_empresa
    group by ui.id, u.last_sign_in_at
    order by ui.ativo desc, ui.nome;
end $$;

-- Setores da empresa, para vincular usuários pela plataforma.
create or replace function administracao.setores_empresa_plataforma(p_empresa bigint)
returns table (id bigint, nome text, ativo boolean, setor_pai_id bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.e_super_admin() then
    raise exception 'Acesso restrito ao administrador da plataforma';
  end if;

  return query
    select s.id, s.nome, s.ativo, s.setor_pai_id
    from administracao.setores s
    where s.empresa_id = p_empresa
    order by s.nome;
end $$;

-- Edita nome, perfil, situação e setores de um usuário interno.
-- A regra "a empresa precisa de ao menos um administrador ativo" continua
-- no trigger usuario_interno_validar.
create or replace function administracao.atualizar_usuario_plataforma(
  p_usuario bigint, p_nome text, p_perfil text, p_ativo boolean, p_setores bigint[]
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_empresa bigint;
begin
  if not app.e_super_admin() then
    raise exception 'Acesso restrito ao administrador da plataforma';
  end if;
  if coalesce(btrim(p_nome), '') = '' then
    raise exception 'Informe o nome';
  end if;
  if not exists (select 1 from administracao.perfis where codigo = p_perfil) then
    raise exception 'Perfil inválido';
  end if;

  select empresa_id into v_empresa from administracao.usuarios_internos where id = p_usuario;
  if not found then
    raise exception 'Usuário não encontrado';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_setores, '{}')) s(id)
    where not exists (select 1 from administracao.setores st where st.id = s.id and st.empresa_id = v_empresa)
  ) then
    raise exception 'Setor não pertence à empresa do usuário';
  end if;

  update administracao.usuarios_internos
    set nome = btrim(p_nome), perfil = p_perfil, ativo = coalesce(p_ativo, ativo)
    where id = p_usuario;

  delete from administracao.usuario_setores
    where usuario_id = p_usuario and setor_id <> all (coalesce(p_setores, '{}'));
  insert into administracao.usuario_setores (empresa_id, usuario_id, setor_id)
    select v_empresa, p_usuario, s.id from unnest(coalesce(p_setores, '{}')) s(id)
    on conflict do nothing;
end $$;

revoke all on function administracao.usuarios_empresa_plataforma(bigint) from public, anon;
revoke all on function administracao.setores_empresa_plataforma(bigint) from public, anon;
revoke all on function administracao.atualizar_usuario_plataforma(bigint, text, text, boolean, bigint[]) from public, anon;
grant execute on function administracao.usuarios_empresa_plataforma(bigint) to authenticated;
grant execute on function administracao.setores_empresa_plataforma(bigint) to authenticated;
grant execute on function administracao.atualizar_usuario_plataforma(bigint, text, text, boolean, bigint[]) to authenticated;
