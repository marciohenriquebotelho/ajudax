-- ---------------------------------------------------------------------
-- Módulo Frota: veículos da empresa e vistorias de viagem.
--
-- Schema próprio (frotas), depende de administracao. A vistoria referencia
-- atendimento.chamados no único ponto de integração (campo chamado_id).
-- Multi-tenant por empresa_id, isolamento por RLS, sem ENUM (domínios em
-- tabela), IDs bigint. A ficha de vistoria é preenchida na volta da viagem.
-- ---------------------------------------------------------------------

create schema if not exists frotas;

-- ---------------------------------------------------------------------
-- Domínios (globais, somente leitura)
-- ---------------------------------------------------------------------
create table frotas.tipos_vistoria (
  codigo text primary key,
  nome   text not null,
  ordem  integer not null default 0
);
insert into frotas.tipos_vistoria (codigo, nome, ordem) values
  ('inicial', 'Trâmite inicial', 1),
  ('viagem',  'Vistoria de viagem', 2);

create table frotas.situacoes_item (
  codigo text primary key,
  nome   text not null,
  ordem  integer not null default 0
);
insert into frotas.situacoes_item (codigo, nome, ordem) values
  ('regular',  'Regular', 1),
  ('alterado', 'Alterado', 2);

create table frotas.itens_vistoria (
  codigo text primary key,
  nome   text not null,
  ordem  integer not null
);
insert into frotas.itens_vistoria (codigo, nome, ordem) values
  ('farol',                'Farol', 1),
  ('fluido_radiador',      'Fluído do radiador', 2),
  ('vidros',               'Vidros', 3),
  ('lanterna',             'Lanterna', 4),
  ('combustivel',          'Combustível', 5),
  ('oleo',                 'Óleo', 6),
  ('pneu',                 'Pneu', 7),
  ('conservacao_interior', 'Conservação interior', 8),
  ('conservacao_exterior', 'Conservação exterior', 9),
  ('lataria',              'Lataria', 10);

-- ---------------------------------------------------------------------
-- Veículos (próprios e alugados)
-- ---------------------------------------------------------------------
create table frotas.veiculos (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  placa      text not null,
  modelo     text not null,
  marca      text,
  ano        integer check (ano is null or ano between 1900 and 2100),
  cor        text,
  renavam    text,
  proprio    boolean not null default true,  -- false = alugado (não faz vistoria)
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, placa)
);

-- ---------------------------------------------------------------------
-- Vistorias (ficha única, preenchida na volta da viagem)
-- ---------------------------------------------------------------------
create table frotas.vistorias (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  veiculo_id bigint not null,
  tipo       text not null default 'viagem' references frotas.tipos_vistoria(codigo),
  -- saída
  motorista_id       bigint,                 -- quem retirou / assina
  retirada_em        timestamptz,
  municipio_visitado text,
  odometro_inicial   integer check (odometro_inicial is null or odometro_inicial >= 0),
  documento_regular  boolean,
  chamado_id         bigint,                 -- vínculo com o atendimento que gerou a visita
  ocupacao           text,                   -- cargo/função do motorista
  obs_retirada       text,
  -- conferência (gestor)
  gestor_id            bigint,               -- quem confere / assina
  analise_em           timestamptz,
  devolvido_em         timestamptz,
  situacao_condizente  boolean,
  odometro_final       integer check (odometro_final is null or odometro_final >= 0),
  apto_proxima         boolean,
  combustivel_adequado boolean,
  obs_entrega          text,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, veiculo_id)   references frotas.veiculos(empresa_id, id),  -- sem cascade: veículo com vistoria não é excluído
  foreign key (empresa_id, motorista_id) references administracao.usuarios_internos(empresa_id, id),
  foreign key (empresa_id, gestor_id)    references administracao.usuarios_internos(empresa_id, id),
  foreign key (empresa_id, chamado_id)   references atendimento.chamados(empresa_id, id),
  check (odometro_final is null or odometro_inicial is null or odometro_final >= odometro_inicial)
);
create index vistorias_veiculo on frotas.vistorias (empresa_id, veiculo_id);
create index vistorias_chamado on frotas.vistorias (empresa_id, chamado_id);

create table frotas.vistoria_avaliacoes (
  vistoria_id bigint not null references frotas.vistorias(id) on delete cascade,
  item_codigo text not null references frotas.itens_vistoria(codigo),
  situacao    text not null references frotas.situacoes_item(codigo),
  observacao  text,
  primary key (vistoria_id, item_codigo)
);

-- ---------------------------------------------------------------------
-- Anexos (fotos do trâmite inicial e de avarias) — bucket Storage 'frota'
-- caminho = {empresa_id}/{user_id}/{uuid}-{nome}
-- ---------------------------------------------------------------------
create table frotas.anexos (
  id            bigint generated always as identity primary key,
  empresa_id    bigint not null references administracao.empresas(id) on delete cascade,
  veiculo_id    bigint,
  vistoria_id   bigint references frotas.vistorias(id) on delete cascade,
  caminho       text not null unique,
  nome_arquivo  text not null,
  tamanho_bytes bigint not null check (tamanho_bytes > 0),
  tipo_mime     text,
  enviado_por   uuid references auth.users(id),
  criado_em     timestamptz not null default now(),
  foreign key (empresa_id, veiculo_id) references frotas.veiculos(empresa_id, id) on delete cascade,
  check (veiculo_id is not null or vistoria_id is not null)
);
create index anexos_frota_veiculo  on frotas.anexos (veiculo_id);
create index anexos_frota_vistoria on frotas.anexos (vistoria_id);

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table frotas.tipos_vistoria      enable row level security;
alter table frotas.situacoes_item      enable row level security;
alter table frotas.itens_vistoria      enable row level security;
alter table frotas.veiculos            enable row level security;
alter table frotas.vistorias           enable row level security;
alter table frotas.vistoria_avaliacoes enable row level security;
alter table frotas.anexos              enable row level security;

-- Domínios: leitura liberada a qualquer autenticado; escrita bloqueada (sem policy).
create policy tipos_vistoria_select on frotas.tipos_vistoria for select to authenticated using (true);
create policy situacoes_item_select on frotas.situacoes_item for select to authenticated using (true);
create policy itens_vistoria_select on frotas.itens_vistoria for select to authenticated using (true);

-- Veículos e vistorias: qualquer usuário interno da empresa (quem viaja).
do $$
declare t text;
begin
  foreach t in array array['frotas.veiculos', 'frotas.vistorias'] loop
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

-- Avaliações: herdam a visibilidade da vistoria (subquery respeita o RLS acima).
create policy avaliacoes_select on frotas.vistoria_avaliacoes for select to authenticated
  using (vistoria_id in (select id from frotas.vistorias));
create policy avaliacoes_insert on frotas.vistoria_avaliacoes for insert to authenticated
  with check (vistoria_id in (select id from frotas.vistorias));
create policy avaliacoes_update on frotas.vistoria_avaliacoes for update to authenticated
  using (vistoria_id in (select id from frotas.vistorias))
  with check (vistoria_id in (select id from frotas.vistorias));
create policy avaliacoes_delete on frotas.vistoria_avaliacoes for delete to authenticated
  using (vistoria_id in (select id from frotas.vistorias));

-- Anexos: usuário interno da empresa.
create policy anexos_frota_select on frotas.anexos for select to authenticated
  using (empresa_id = (select app.empresa_interno()));
create policy anexos_frota_insert on frotas.anexos for insert to authenticated
  with check (empresa_id = (select app.empresa_interno()));
create policy anexos_frota_delete on frotas.anexos for delete to authenticated
  using (empresa_id = (select app.empresa_interno()));

-- ---------------------------------------------------------------------
-- Grants (o RLS acima é quem restringe de fato)
-- ---------------------------------------------------------------------
grant usage on schema frotas to authenticated, service_role;
grant select, insert, update, delete on all tables in schema frotas to authenticated, service_role;
grant usage, select on all sequences in schema frotas to authenticated, service_role;
alter default privileges in schema frotas
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema frotas
  grant usage, select on sequences to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Storage: bucket privado 'frota' (mesmo padrão dos anexos de chamado)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('frota', 'frota', false)
  on conflict (id) do nothing;

create policy frota_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'frota'
              and (storage.foldername(name))[1] = (select app.empresa_atual_texto())
              and (storage.foldername(name))[2] = (select auth.uid())::text);

create policy frota_download on storage.objects for select to authenticated
  using (bucket_id = 'frota'
         and ((storage.foldername(name))[2] = (select auth.uid())::text
              or name in (select a.caminho from frotas.anexos a)));  -- RLS de frotas.anexos decide
