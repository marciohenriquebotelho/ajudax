-- =====================================================================
-- AJUDAX — Exclusão de setores, produtos, categorias, prioridades e status
-- =====================================================================
-- Só exclui o que não tem vínculo. A checagem fica em triggers (e não só na
-- tela) porque algumas FKs são ON DELETE CASCADE e apagariam os vínculos em
-- silêncio (usuários do setor, clientes do produto, setor com status padrão).
-- Não contam como vínculo, e saem junto: prazos de SLA da categoria e o
-- status padrão configurado no próprio setor.
-- Na exclusão da empresa (cascade) a empresa já não existe: deixa passar.

-- "3 chamados" / null quando zero
create or replace function app.qtd_texto(p_qtd bigint, p_singular text, p_plural text) returns text
language sql immutable set search_path = '' as $$
  select case when p_qtd > 0 then p_qtd || ' ' || case when p_qtd = 1 then p_singular else p_plural end end;
$$;

-- {"3 chamados", null, "2 categorias"} -> "3 chamados e 2 categorias" / null quando vazio
create or replace function app.texto_vinculos(p_partes text[]) returns text
language plpgsql immutable set search_path = '' as $$
declare
  v text[] := array_remove(p_partes, null);
  n int := coalesce(array_length(v, 1), 0);
begin
  if n = 0 then return null; end if;
  if n = 1 then return v[1]; end if;
  return array_to_string(v[1:n - 1], ', ') || ' e ' || v[n];
end $$;

create or replace function app.tg_setor_excluir() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v text;
begin
  if not exists (select 1 from administracao.empresas e where e.id = old.empresa_id) then
    return old;
  end if;
  v := app.texto_vinculos(array[
    app.qtd_texto((select count(*) from atendimento.chamados c where c.setor_id = old.id), 'chamado', 'chamados'),
    app.qtd_texto((select count(*) from atendimento.categorias c where c.setor_id = old.id), 'categoria', 'categorias'),
    app.qtd_texto((select count(*) from administracao.produtos p where p.setor_id = old.id), 'produto', 'produtos'),
    app.qtd_texto((select count(*) from administracao.usuario_setores u where u.setor_id = old.id), 'usuário', 'usuários')]);
  if v is not null then
    raise exception 'Não é possível excluir: o setor está ligado a %. Desative-o em vez de excluir.', v;
  end if;
  return old;
end $$;

create or replace function app.tg_produto_excluir() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v text;
begin
  if not exists (select 1 from administracao.empresas e where e.id = old.empresa_id) then
    return old;
  end if;
  v := app.texto_vinculos(array[
    app.qtd_texto((select count(*) from atendimento.chamados c where c.produto_id = old.id), 'chamado', 'chamados'),
    app.qtd_texto((select count(*) from administracao.cliente_produtos cp where cp.produto_id = old.id), 'cliente', 'clientes')]);
  if v is not null then
    raise exception 'Não é possível excluir: o produto está ligado a %. Desative-o em vez de excluir.', v;
  end if;
  return old;
end $$;

create or replace function app.tg_categoria_excluir() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v text;
begin
  if not exists (select 1 from administracao.empresas e where e.id = old.empresa_id) then
    return old;
  end if;
  v := app.qtd_texto((select count(*) from atendimento.chamados c where c.categoria_id = old.id), 'chamado', 'chamados');
  if v is not null then
    raise exception 'Não é possível excluir: a categoria está ligada a %. Desative-a em vez de excluir.', v;
  end if;
  return old;
end $$;

create or replace function app.tg_prioridade_excluir() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v text;
begin
  if not exists (select 1 from administracao.empresas e where e.id = old.empresa_id) then
    return old;
  end if;
  if old.padrao then
    raise exception 'A prioridade padrão não pode ser excluída. Marque outra como padrão antes.';
  end if;
  v := app.qtd_texto((select count(*) from atendimento.chamados c where c.prioridade_id = old.id), 'chamado', 'chamados');
  if v is not null then
    raise exception 'Não é possível excluir: a prioridade está ligada a %. Desative-a em vez de excluir.', v;
  end if;
  return old;
end $$;

create or replace function app.tg_status_excluir() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v text;
begin
  if not exists (select 1 from administracao.empresas e where e.id = old.empresa_id) then
    return old;
  end if;
  if old.padrao then
    raise exception 'O status padrão do comportamento não pode ser excluído. Marque outro como padrão antes.';
  end if;
  v := app.texto_vinculos(array[
    app.qtd_texto((select count(*) from atendimento.chamados c where c.status_id = old.id), 'chamado', 'chamados'),
    app.qtd_texto((select count(*) from atendimento.setor_status_padrao sp where sp.status_id = old.id),
                  'setor (como status padrão)', 'setores (como status padrão)')]);
  if v is not null then
    raise exception 'Não é possível excluir: o status está ligado a %. Desative-o em vez de excluir.', v;
  end if;
  return old;
end $$;

create trigger setor_excluir before delete on administracao.setores
for each row execute function app.tg_setor_excluir();
create trigger produto_excluir before delete on administracao.produtos
for each row execute function app.tg_produto_excluir();
create trigger categoria_excluir before delete on atendimento.categorias
for each row execute function app.tg_categoria_excluir();
create trigger prioridade_excluir before delete on atendimento.prioridades
for each row execute function app.tg_prioridade_excluir();
create trigger status_excluir before delete on atendimento.status
for each row execute function app.tg_status_excluir();

revoke all on function app.qtd_texto(bigint, text, text), app.texto_vinculos(text[]),
  app.tg_setor_excluir(), app.tg_produto_excluir(), app.tg_categoria_excluir(),
  app.tg_prioridade_excluir(), app.tg_status_excluir()
  from public, anon, authenticated;
