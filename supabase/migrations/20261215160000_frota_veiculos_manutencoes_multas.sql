-- ---------------------------------------------------------------------
-- Frota — fase 2: veículos mais completos + manutenções + multas.
--
-- Acrescenta ao módulo de frota (20261120150000_frota.sql):
--   - domínios: tipos_veiculo, status_veiculo, tipos_manutencao, situacoes_multa
--   - colunas novas em frotas.veiculos (tipo, chassi, km, valor, rastreador,
--     foto, observações, status, exclusão lógica)
--   - tabelas frotas.manutencoes e frotas.multas
--   - máquina de status do veículo (dirigida pelas vistorias) e atualização
--     de km a partir das manutenções
--
-- Idempotente de propósito: este mesmo conteúdo já foi aplicado à mão no
-- banco; rodar de novo não quebra nem duplica nada. Multi-tenant por
-- empresa_id, RLS por app.empresa_interno(), sem ENUM (domínios em tabela).
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- Domínios
-- ---------------------------------------------------------------------
create table if not exists frotas.tipos_veiculo (
  codigo text primary key,
  nome   text not null,
  ordem  integer not null default 0
);
insert into frotas.tipos_veiculo (codigo, nome, ordem) values
  ('carro', 'Carro', 1),
  ('moto',  'Moto', 2),
  ('outro', 'Outro', 3)
  on conflict (codigo) do nothing;

-- automatico = true: status controlado pela máquina de status (vistorias).
-- automatico = false: status que só a equipe define à mão (não é sobrescrito).
create table if not exists frotas.status_veiculo (
  codigo     text primary key,
  nome       text not null,
  ordem      integer not null default 0,
  automatico boolean not null default false
);
insert into frotas.status_veiculo (codigo, nome, ordem, automatico) values
  ('disponivel',             'Disponível',              1, true),
  ('em_uso',                 'Em uso',                  2, true),
  ('aguardando_conferencia', 'Aguardando conferência',  3, true),
  ('manutencao',             'Em manutenção',           4, false),
  ('sinistro',               'Sinistro',                5, false),
  ('inativo',                'Inativo',                 6, false)
  on conflict (codigo) do nothing;

create table if not exists frotas.tipos_manutencao (
  codigo text primary key,
  nome   text not null,
  ordem  integer not null default 0
);
insert into frotas.tipos_manutencao (codigo, nome, ordem) values
  ('preventiva', 'Preventiva', 1),
  ('corretiva',  'Corretiva', 2),
  ('revisao',    'Revisão', 3),
  ('troca_oleo', 'Troca de óleo', 4),
  ('pneus',      'Pneus', 5),
  ('outro',      'Outro', 6)
  on conflict (codigo) do nothing;

create table if not exists frotas.situacoes_multa (
  codigo text primary key,
  nome   text not null,
  ordem  integer not null default 0
);
insert into frotas.situacoes_multa (codigo, nome, ordem) values
  ('pendente',   'Pendente', 1),
  ('paga',       'Paga', 2),
  ('em_recurso', 'Em recurso', 3),
  ('cancelada',  'Cancelada', 4)
  on conflict (codigo) do nothing;

-- ---------------------------------------------------------------------
-- Veículos: campos novos
-- ---------------------------------------------------------------------
alter table frotas.veiculos
  add column if not exists tipo           text references frotas.tipos_veiculo(codigo),
  add column if not exists chassi         text,
  add column if not exists km_atual       integer check (km_atual is null or km_atual >= 0),
  add column if not exists valor_custo    numeric(12,2),
  add column if not exists rastreador_url text,
  add column if not exists foto_caminho   text,
  add column if not exists observacoes    text,
  add column if not exists status         text not null default 'disponivel'
                                           references frotas.status_veiculo(codigo),
  add column if not exists excluido_em     timestamptz;

-- ---------------------------------------------------------------------
-- Manutenções
-- ---------------------------------------------------------------------
create table if not exists frotas.manutencoes (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  veiculo_id bigint not null,
  tipo       text not null references frotas.tipos_manutencao(codigo),
  descricao  text not null,
  data       date not null default current_date,
  km         integer check (km is null or km >= 0),
  valor      numeric(12,2),
  fornecedor text,
  obs        text,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, veiculo_id) references frotas.veiculos(empresa_id, id) on delete cascade
);
create index if not exists manutencoes_veiculo on frotas.manutencoes (empresa_id, veiculo_id);

-- ---------------------------------------------------------------------
-- Multas
-- ---------------------------------------------------------------------
create table if not exists frotas.multas (
  id            bigint generated always as identity primary key,
  empresa_id    bigint not null references administracao.empresas(id) on delete cascade,
  veiculo_id    bigint not null,
  motorista_id  bigint,                       -- quem conduzia (interno), opcional
  descricao     text not null,
  data_infracao date,
  valor         numeric(12,2),
  pontos        smallint check (pontos is null or pontos between 0 and 7),
  situacao      text not null default 'pendente' references frotas.situacoes_multa(codigo),
  vencimento    date,
  obs           text,
  criado_em     timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, veiculo_id)   references frotas.veiculos(empresa_id, id) on delete cascade,
  foreign key (empresa_id, motorista_id) references administracao.usuarios_internos(empresa_id, id)
);
create index if not exists multas_veiculo on frotas.multas (empresa_id, veiculo_id);

-- ---------------------------------------------------------------------
-- Máquina de status do veículo (dirigida pelas vistorias)
--   retirada  -> em_uso
--   devolução -> aguardando_conferencia
--   conferência concluída -> disponivel
-- Respeita status manuais (manutencao/sinistro/inativo): não sobrescreve.
-- ---------------------------------------------------------------------
create or replace function frotas.sincronizar_status_veiculo()
returns trigger
language plpgsql
security definer
set search_path = frotas, public
as $$
declare
  manual boolean;
  novo   text;
begin
  select not sv.automatico into manual
    from frotas.veiculos v
    join frotas.status_veiculo sv on sv.codigo = v.status
   where v.empresa_id = new.empresa_id and v.id = new.veiculo_id;

  if coalesce(manual, false) then
    return new;  -- status definido à mão pela equipe; não mexe
  end if;

  if new.analise_em is not null then
    novo := 'disponivel';
  elsif new.devolvido_em is not null then
    novo := 'aguardando_conferencia';
  elsif new.retirada_em is not null then
    novo := 'em_uso';
  end if;

  if novo is not null then
    update frotas.veiculos
       set status = novo
     where empresa_id = new.empresa_id and id = new.veiculo_id;
  end if;
  return new;
end $$;

drop trigger if exists sincronizar_status_veiculo on frotas.vistorias;
create trigger sincronizar_status_veiculo
  after insert or update of retirada_em, devolvido_em, analise_em on frotas.vistorias
  for each row execute function frotas.sincronizar_status_veiculo();

-- Km do veículo acompanha a maior quilometragem lançada em manutenção.
create or replace function frotas.km_por_manutencao()
returns trigger
language plpgsql
security definer
set search_path = frotas, public
as $$
begin
  if new.km is not null then
    update frotas.veiculos
       set km_atual = greatest(coalesce(km_atual, 0), new.km)
     where empresa_id = new.empresa_id and id = new.veiculo_id;
  end if;
  return new;
end $$;

drop trigger if exists km_por_manutencao on frotas.manutencoes;
create trigger km_por_manutencao
  after insert or update of km on frotas.manutencoes
  for each row execute function frotas.km_por_manutencao();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table frotas.tipos_veiculo    enable row level security;
alter table frotas.status_veiculo   enable row level security;
alter table frotas.tipos_manutencao enable row level security;
alter table frotas.situacoes_multa  enable row level security;
alter table frotas.manutencoes      enable row level security;
alter table frotas.multas           enable row level security;

-- Domínios: leitura liberada a qualquer autenticado; escrita bloqueada.
do $$
declare t text;
begin
  foreach t in array array[
    'frotas.tipos_veiculo', 'frotas.status_veiculo',
    'frotas.tipos_manutencao', 'frotas.situacoes_multa'
  ] loop
    execute format('drop policy if exists %1$s_select on %2$s', replace(t, 'frotas.', ''), t);
    execute format(
      'create policy %1$s_select on %2$s for select to authenticated using (true)',
      replace(t, 'frotas.', ''), t);
  end loop;
end $$;

-- Manutenções e multas: qualquer usuário interno da empresa.
do $$
declare t text;
begin
  foreach t in array array['frotas.manutencoes', 'frotas.multas'] loop
    execute format('drop policy if exists %1$s_select on %2$s', replace(t, 'frotas.', ''), t);
    execute format('drop policy if exists %1$s_insert on %2$s', replace(t, 'frotas.', ''), t);
    execute format('drop policy if exists %1$s_update on %2$s', replace(t, 'frotas.', ''), t);
    execute format('drop policy if exists %1$s_delete on %2$s', replace(t, 'frotas.', ''), t);
    execute format($f$
      create policy %1$s_select on %2$s for select to authenticated
        using (empresa_id = (select app.empresa_interno()));
      create policy %1$s_insert on %2$s for insert to authenticated
        with check (empresa_id = (select app.empresa_interno()));
      create policy %1$s_update on %2$s for update to authenticated
        using (empresa_id = (select app.empresa_interno()))
        with check (empresa_id = (select app.empresa_interno()));
      create policy %1$s_delete on %2$s for delete to authenticated
        using (empresa_id = (select app.empresa_interno()));
    $f$, replace(t, 'frotas.', ''), t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Grants (o RLS acima é quem restringe de fato)
-- ---------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema frotas to authenticated, service_role;
grant usage, select on all sequences in schema frotas to authenticated, service_role;
