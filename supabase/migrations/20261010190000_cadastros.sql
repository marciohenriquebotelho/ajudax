-- =====================================================================
-- AJUDAX — Etapa 3: regras dos cadastros da administração
-- =====================================================================
-- O administrador escreve direto nas tabelas de configuração (o RLS valida).
-- Estes triggers garantem as regras que o RLS não cobre, com mensagens em
-- português prontas para o toast.

-- Canal Portal: do sistema; não pode ser removido
create or replace function app.tg_canal_excluir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Na exclusão da empresa (cascade) a empresa já não existe: deixa passar
  if old.portal and exists (select 1 from administracao.empresas e where e.id = old.empresa_id) then
    raise exception 'O canal Portal é do sistema e não pode ser removido';
  end if;
  if exists (select 1 from atendimento.chamados c where c.canal_id = old.id) then
    raise exception 'Canal usado por chamados: desative em vez de excluir';
  end if;
  return old;
end $$;

create trigger canal_excluir before delete on atendimento.canais_origem
for each row execute function app.tg_canal_excluir();

-- Política de SLA: exatamente uma padrão por empresa.
-- Marcar outra como padrão desmarca a anterior; não dá para desmarcar a padrão
-- diretamente nem excluí-la.
create or replace function app.tg_politica_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.padrao and exists (select 1 from administracao.empresas e where e.id = old.empresa_id) then
      raise exception 'Não é possível excluir a política padrão. Marque outra como padrão antes';
    end if;
    if exists (select 1 from atendimento.chamados c where c.politica_sla_id = old.id) then
      raise exception 'Política usada por chamados: não pode ser excluída';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.padrao and not new.padrao
     and coalesce(current_setting('ajudax.troca_padrao', true), '') <> 'sim' then
    raise exception 'A empresa precisa de uma política padrão. Marque outra como padrão';
  end if;
  if new.padrao and (tg_op = 'INSERT' or not old.padrao) then
    perform set_config('ajudax.troca_padrao', 'sim', true);
    update atendimento.politicas_sla set padrao = false
      where empresa_id = new.empresa_id and padrao and id <> new.id;
    perform set_config('ajudax.troca_padrao', '', true);
  end if;
  return new;
end $$;

create trigger politica_validar before insert or update or delete on atendimento.politicas_sla
for each row execute function app.tg_politica_validar();

-- Setor de triagem não pode ser desativado (é o destino final da distribuição)
create or replace function app.tg_setor_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.ativo and not new.ativo and exists (
    select 1 from atendimento.parametros_empresa p
    where p.empresa_id = new.empresa_id and p.setor_triagem_id = new.id
  ) then
    raise exception 'O setor de triagem não pode ser desativado. Escolha outro setor de triagem antes';
  end if;
  return new;
end $$;

create trigger setor_validar before update on administracao.setores
for each row execute function app.tg_setor_validar();

-- Triagem precisa apontar para um setor ativo
create or replace function app.tg_parametros_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.setor_triagem_id is distinct from old.setor_triagem_id and not exists (
    select 1 from administracao.setores s
    where s.id = new.setor_triagem_id and s.empresa_id = new.empresa_id and s.ativo
  ) then
    raise exception 'Escolha um setor ativo para a triagem';
  end if;
  return new;
end $$;

create trigger parametros_validar before update on atendimento.parametros_empresa
for each row execute function app.tg_parametros_validar();

-- A empresa nunca fica sem administrador ativo (evita se trancar fora)
create or replace function app.tg_usuario_interno_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.perfil = 'administrador' and old.ativo
     and (new.perfil <> 'administrador' or not new.ativo)
     and not exists (
       select 1 from administracao.usuarios_internos u
       where u.empresa_id = old.empresa_id and u.id <> old.id
         and u.perfil = 'administrador' and u.ativo)
  then
    raise exception 'A empresa precisa de ao menos um administrador ativo';
  end if;
  -- Inativo não fica disponível para a distribuição
  if not new.ativo then
    new.disponivel := false;
  end if;
  return new;
end $$;

create trigger usuario_interno_validar before update on administracao.usuarios_internos
for each row execute function app.tg_usuario_interno_validar();

-- Situação do convite da equipe e dos solicitantes (o RLS não lê auth.users).
-- Devolve só quem o chamador já enxerga pelo RLS.
create or replace function administracao.situacao_convites()
returns table (user_id uuid, convite_pendente boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.e_admin() then
    raise exception 'Acesso restrito ao administrador da empresa';
  end if;
  return query
    select u.id, u.last_sign_in_at is null
    from auth.users u
    where u.id in (
      select ui.user_id from administracao.usuarios_internos ui where ui.empresa_id = app.empresa_interno()
      union all
      select s.user_id from administracao.solicitantes s where s.empresa_id = app.empresa_interno());
end $$;

revoke all on function administracao.situacao_convites() from public, anon;
grant execute on function administracao.situacao_convites() to authenticated;

revoke all on function app.tg_canal_excluir(), app.tg_politica_validar(), app.tg_setor_validar(),
  app.tg_parametros_validar(), app.tg_usuario_interno_validar() from public, anon, authenticated;
