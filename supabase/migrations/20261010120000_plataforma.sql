-- =====================================================================
-- AJUDAX — Etapa 2: plataforma (empresas e 1º administrador)
-- =====================================================================

-- Validação comum de nome, slug e prefixo, com mensagens em português
-- (as constraints da tabela continuam valendo; isto só traduz o erro).
create or replace function app.validar_empresa(p_nome text, p_slug text, p_prefixo text)
returns void language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(btrim(p_nome), '') = '' then
    raise exception 'Informe o nome da empresa';
  end if;
  if p_slug is not null and p_slug !~ '^[a-z0-9-]{3,40}$' then
    raise exception 'O slug deve ter de 3 a 40 caracteres: letras minúsculas, números e hífen';
  end if;
  if p_prefixo is not null and upper(p_prefixo) !~ '^[A-Z0-9]{1,6}$' then
    raise exception 'O prefixo do protocolo deve ter de 1 a 6 letras ou números';
  end if;
end $$;

revoke all on function app.validar_empresa(text, text, text) from public, anon, authenticated;

-- Substitui a versão da etapa 1: mesmas regras, erros em português.
create or replace function administracao.criar_empresa(p_nome text, p_slug text, p_prefixo text default 'HD')
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
begin
  if not app.e_super_admin() then
    raise exception 'Acesso restrito ao administrador da plataforma';
  end if;
  perform app.validar_empresa(p_nome, lower(btrim(p_slug)), btrim(p_prefixo));

  begin
    insert into administracao.empresas (nome, slug)
      values (btrim(p_nome), lower(btrim(p_slug))) returning id into v_id;
  exception when unique_violation then
    raise exception 'Já existe uma empresa com o slug "%"', lower(btrim(p_slug));
  end;

  update atendimento.parametros_empresa set prefixo_protocolo = upper(btrim(p_prefixo))
    where empresa_id = v_id;
  return v_id;
end $$;

-- Super admin altera nome, prefixo do protocolo e status. O slug não muda.
-- Desativar bloqueia todos os usuários da empresa (as funções de acesso exigem empresa ativa).
create or replace function administracao.atualizar_empresa(
  p_empresa bigint, p_nome text, p_prefixo text, p_ativo boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.e_super_admin() then
    raise exception 'Acesso restrito ao administrador da plataforma';
  end if;
  perform app.validar_empresa(p_nome, null, btrim(p_prefixo));

  update administracao.empresas set nome = btrim(p_nome), ativo = coalesce(p_ativo, ativo)
    where id = p_empresa;
  if not found then
    raise exception 'Empresa não encontrada';
  end if;
  update atendimento.parametros_empresa set prefixo_protocolo = upper(btrim(p_prefixo))
    where empresa_id = p_empresa;
end $$;

-- Lista da plataforma: empresas com prefixo e situação dos administradores.
-- O super admin não lê usuarios_internos pelo RLS; aqui recebe só as contagens.
create or replace function administracao.empresas_plataforma()
returns table (
  id                     bigint,
  nome                   text,
  slug                   text,
  ativo                  boolean,
  prefixo_protocolo      text,
  criado_em              timestamptz,
  administradores        bigint,   -- administradores ativos
  administradores_pendentes bigint -- convidados que ainda não entraram
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.e_super_admin() then
    raise exception 'Acesso restrito ao administrador da plataforma';
  end if;

  return query
    select e.id, e.nome, e.slug, e.ativo, p.prefixo_protocolo, e.criado_em,
           count(ui.id) filter (where ui.id is not null),
           count(ui.id) filter (where ui.id is not null and u.last_sign_in_at is null)
    from administracao.empresas e
    left join atendimento.parametros_empresa p on p.empresa_id = e.id
    left join administracao.usuarios_internos ui
      on ui.empresa_id = e.id and ui.perfil = 'administrador' and ui.ativo
    left join auth.users u on u.id = ui.user_id
    group by e.id, p.prefixo_protocolo
    order by e.nome;
end $$;

revoke all on function administracao.atualizar_empresa(bigint, text, text, boolean) from public, anon;
revoke all on function administracao.empresas_plataforma() from public, anon;
revoke all on function administracao.criar_empresa(text, text, text) from public, anon;
grant execute on function administracao.atualizar_empresa(bigint, text, text, boolean) to authenticated;
grant execute on function administracao.empresas_plataforma() to authenticated;
grant execute on function administracao.criar_empresa(text, text, text) to authenticated;
