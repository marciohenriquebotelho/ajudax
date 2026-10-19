-- =====================================================================
-- AJUDAX — Corresponsáveis no chamado e painel personalizável
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Corresponsáveis
-- ---------------------------------------------------------------------
-- O chamado continua com UM responsável principal (chamados.responsavel_id):
-- é ele quem conta na carga da distribuição, nas violações de SLA e nos
-- relatórios. Corresponsáveis são outras pessoas da equipe vinculadas ao
-- chamado: veem, respondem e mudam o chamado mesmo fora do setor dele.

insert into atendimento.tipos_evento values
  ('responsavel_adicionado', 'Corresponsável adicionado'),
  ('responsavel_removido',   'Corresponsável removido');

create table atendimento.chamado_responsaveis (
  empresa_id     bigint not null,
  chamado_id     bigint not null,
  usuario_id     bigint not null,
  adicionado_por uuid references auth.users(id),
  adicionado_em  timestamptz not null default now(),
  primary key (chamado_id, usuario_id),
  foreign key (empresa_id, chamado_id) references atendimento.chamados(empresa_id, id) on delete cascade,
  foreign key (empresa_id, usuario_id) references administracao.usuarios_internos(empresa_id, id) on delete cascade
);
create index chamado_responsaveis_usuario on atendimento.chamado_responsaveis (usuario_id);

-- Chamados em que o usuário logado é corresponsável (security definer: evita
-- recursão entre as policies de chamados e chamado_responsaveis)
create or replace function app.meus_chamados_corresponsavel() returns setof bigint
language sql stable security definer set search_path = '' as $$
  select r.chamado_id from atendimento.chamado_responsaveis r
  where r.usuario_id = app.meu_interno_id();
$$;
revoke all on function app.meus_chamados_corresponsavel() from public, anon;
grant execute on function app.meus_chamados_corresponsavel() to authenticated;

-- Visibilidade do interno: admin, setores do usuário ou corresponsável
drop policy chamados_select_interno on atendimento.chamados;
create policy chamados_select_interno on atendimento.chamados for select to authenticated
  using (empresa_id = (select app.empresa_interno())
         and ((select app.e_admin())
              or setor_id in (select app.meus_setores())
              or id in (select app.meus_chamados_corresponsavel())));

create or replace function app.chamado_visivel(c atendimento.chamados) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when app.empresa_interno() = c.empresa_id
      then app.e_admin() or c.setor_id in (select app.meus_setores())
        or c.id in (select app.meus_chamados_corresponsavel())
    when app.solicitante_empresa() = c.empresa_id
      then c.solicitante_id = app.meu_solicitante_id()
        or (app.e_gerente() and app.solicitante_cliente() = c.cliente_id)
    else false
  end;
$$;

alter table atendimento.chamado_responsaveis enable row level security;
create policy chamado_responsaveis_select on atendimento.chamado_responsaveis for select to authenticated
  using ((select app.empresa_interno()) is not null and chamado_id in (select id from atendimento.chamados));
-- Escrita só pelas RPCs abaixo
revoke insert, update, delete on atendimento.chamado_responsaveis from anon, authenticated;

-- Quem pode mexer nos responsáveis: admin, o principal, um corresponsável,
-- ou qualquer um do setor quando o chamado está sem responsável
create or replace function app.exigir_gestor_responsaveis(c atendimento.chamados) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if app.e_admin() or c.responsavel_id is null or c.responsavel_id = app.meu_interno_id()
     or exists (select 1 from atendimento.chamado_responsaveis r
                where r.chamado_id = c.id and r.usuario_id = app.meu_interno_id()) then
    return;
  end if;
  raise exception 'Somente os responsáveis pelo chamado ou um administrador podem alterar os responsáveis';
end $$;

create or replace function atendimento.adicionar_responsavel(p_chamado bigint, p_atendente bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  perform app.exigir_gestor_responsaveis(v_c);
  if v_c.comportamento in ('fechado', 'cancelado') then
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
end $$;

create or replace function atendimento.remover_responsavel(p_chamado bigint, p_atendente bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  perform app.exigir_gestor_responsaveis(v_c);
  delete from atendimento.chamado_responsaveis where chamado_id = v_c.id and usuario_id = p_atendente;
  if not found then
    raise exception 'Esta pessoa não é corresponsável pelo chamado';
  end if;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'responsavel_removido',
    jsonb_build_object('responsavel_id', p_atendente), null);
end $$;

revoke all on function atendimento.adicionar_responsavel(bigint, bigint) from public, anon;
revoke all on function atendimento.remover_responsavel(bigint, bigint) from public, anon;
grant execute on function atendimento.adicionar_responsavel(bigint, bigint) to authenticated;
grant execute on function atendimento.remover_responsavel(bigint, bigint) to authenticated;
revoke all on function app.exigir_gestor_responsaveis(atendimento.chamados) from public, anon, authenticated;

-- Quem vira principal (reatribuição, distribuição) deixa de ser corresponsável
create or replace function app.tg_chamados_principal_corresponsavel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.responsavel_id is not null and new.responsavel_id is distinct from old.responsavel_id then
    delete from atendimento.chamado_responsaveis
    where chamado_id = new.id and usuario_id = new.responsavel_id;
  end if;
  return new;
end $$;

create trigger chamados_principal_corresponsavel after update of responsavel_id on atendimento.chamados
for each row execute function app.tg_chamados_principal_corresponsavel();
revoke all on function app.tg_chamados_principal_corresponsavel() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Painel operacional personalizável (cards por usuário)
-- ---------------------------------------------------------------------
-- filtros: mesmas chaves da lista de chamados (comp, status, setor, cliente,
-- produto, categoria, prioridade, resp, sla, ordem). colunas: quais colunas
-- a tabela do card mostra. Cada pessoa só vê e edita os próprios cards.

create table atendimento.paineis_cards (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null,
  usuario_id bigint not null,
  nome       text not null check (length(btrim(nome)) between 1 and 60),
  filtros    jsonb not null default '{}'::jsonb check (jsonb_typeof(filtros) = 'object'),
  colunas    text[] not null default '{}',
  ordem      integer not null default 0,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, usuario_id) references administracao.usuarios_internos(empresa_id, id) on delete cascade
);
create index paineis_cards_usuario on atendimento.paineis_cards (usuario_id, ordem);

alter table atendimento.paineis_cards enable row level security;
create policy paineis_cards_proprios on atendimento.paineis_cards for all to authenticated
  using (empresa_id = (select app.empresa_interno()) and usuario_id = (select app.meu_interno_id()))
  with check (empresa_id = (select app.empresa_interno()) and usuario_id = (select app.meu_interno_id()));
