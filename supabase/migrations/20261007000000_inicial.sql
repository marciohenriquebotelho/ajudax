-- =====================================================================
-- AJUDAX — Fase 1 — Migration inicial (Supabase / PostgreSQL 15+)
-- ---------------------------------------------------------------------
-- Conteúdo:
--   0. Schemas: administracao (núcleo compartilhado entre módulos),
--      atendimento (chamados e SLA) e app (funções internas, não exposto)
--   1. Tabelas de domínio do sistema (globais, somente leitura)
--   2. Tabelas da empresa (multi-tenant: toda tabela tem empresa_id)
--   3. Funções de acesso (usadas pelo RLS)
--   4. Cálculo de SLA (horário comercial, feriados, pausas)
--   5. Regras internas (distribuição, e-mail, eventos)
--   6. Triggers
--   7. RPCs públicas (todas as escritas em chamados passam por aqui)
--   8. Jobs agendados (pg_cron)
--   9. RLS
--  10. Storage, Realtime, agendamentos e permissões
--
-- Princípios:
--   * Isolamento garantido pelo banco (RLS), nunca só pela aplicação.
--   * Escritas em chamados/mensagens/anexos/eventos somente via RPC
--     (security definer, com checagem explícita de permissão).
--   * Toda regra de prazo vive aqui: telas, relatórios e jobs usam
--     as mesmas funções.
--   * Sem ENUM: valores fixos ficam em tabelas de domínio (PK = código
--     em texto, usado pela lógica); valores que a empresa personaliza
--     (status, prioridades, canais de origem) ficam em tabelas por empresa.
--   * IDs numéricos (bigint identity). Usuários têm id próprio + user_id
--     (uuid do Supabase Auth). URLs usam o número do chamado (HD-10482),
--     nunca o id, para não expor o volume global da plataforma.
-- =====================================================================

create schema if not exists administracao;  -- empresas, usuários, clientes, produtos e cadastros comuns
create schema if not exists atendimento;    -- chamados, SLA e tudo que só existe por causa do chamado
create schema if not exists app;            -- funções internas; NÃO expor na API

-- ---------------------------------------------------------------------
-- 1. TABELAS DE DOMÍNIO DO SISTEMA
-- ---------------------------------------------------------------------
-- Globais (sem empresa_id), somente leitura pela API. O "codigo" é a chave
-- usada pela lógica do banco e do app: não renomeie códigos existentes.
-- Novos valores só entram por migration, junto com o código que os trata.
-- "nome"/"descricao"/"cor" podem ser ajustados livremente (rótulos de UI).

-- Comportamentos fixos que todo status da empresa precisa ter
create table atendimento.comportamentos_status (
  codigo     text primary key,
  nome       text not null,
  descricao  text not null,
  pausa_sla  boolean not null,   -- relógio de SLA parado neste comportamento
  encerrado  boolean not null,   -- fora da carga do atendente e das telas de trabalho
  ordem      smallint not null
);
insert into atendimento.comportamentos_status values
  ('novo',                   'Novo',                   'Chamado aberto, aguardando primeira resposta',          false, false, 1),
  ('em_andamento',           'Em andamento',           'Equipe trabalhando; SLA correndo',                      false, false, 2),
  ('aguardando_solicitante', 'Aguardando solicitante', 'Depende de retorno do cliente; SLA pausado',            true,  false, 3),
  ('aguardando_terceiro',    'Aguardando terceiro',    'Depende de fornecedor ou parceiro; SLA pausado',        true,  false, 4),
  ('resolvido',              'Resolvido',              'Solução aplicada; conta prazo para fechamento automático', true, true, 5),
  ('fechado',                'Fechado',                'Encerrado; conta janela de reabertura',                 true,  true,  6),
  ('cancelado',              'Cancelado',              'Encerrado sem atendimento; fora das métricas de SLA',   true,  true,  7);

-- Perfis da equipe interna (permissões implementadas no RLS e nas RPCs)
create table administracao.perfis (
  codigo    text primary key,
  nome      text not null,
  descricao text not null,
  ordem     smallint not null
);
insert into administracao.perfis values
  ('atendente',     'Atendente',     'Atende chamados dos seus setores',                  1),
  ('supervisor',    'Supervisor',    'Atendente com acesso aos relatórios dos seus setores', 2),
  ('administrador', 'Administrador', 'Vê todos os chamados e configura a empresa',        3);

create table atendimento.regras_distribuicao (
  codigo    text primary key,
  nome      text not null,
  descricao text not null
);
insert into atendimento.regras_distribuicao values
  ('menor_carga',             'Menor carga',             'Vai para quem tem menos chamados em aberto'),
  ('maior_tempo_sem_receber', 'Maior tempo sem receber', 'Vai para quem está há mais tempo sem receber chamado');

create table atendimento.bases_tempo_sla (
  codigo    text primary key,
  nome      text not null,
  descricao text not null
);
insert into atendimento.bases_tempo_sla values
  ('horario_comercial', 'Horário comercial', 'Conta só o horário de atendimento, sem feriados'),
  ('corrido',           'Tempo corrido',     'Conta 24 horas por dia, todos os dias');

create table atendimento.unidades_tempo (
  codigo  text primary key,
  nome    text not null,
  minutos integer not null check (minutos > 0)
);
insert into atendimento.unidades_tempo values
  ('horas', 'Horas', 60),
  ('dias',  'Dias',  1440);

create table atendimento.situacoes_sla (
  codigo text primary key,
  nome   text not null,
  cor    text not null check (cor ~ '^#[0-9a-fA-F]{6}$'),
  ordem  smallint not null
);
insert into atendimento.situacoes_sla values
  ('vencido',   'Vencido',               '#DC2626', 1),
  ('proximo',   'Próximo do vencimento', '#D97706', 2),
  ('no_prazo',  'No prazo',              '#16A34A', 3),
  ('pausado',   'Pausado',               '#64748B', 4),
  ('encerrado', 'Encerrado',             '#94A3B8', 5);

create table atendimento.tipos_evento (
  codigo text primary key,
  nome   text not null
);
insert into atendimento.tipos_evento values
  ('criado',               'Chamado aberto'),
  ('status_alterado',      'Status alterado'),
  ('categoria_alterada',   'Reclassificado'),
  ('prioridade_alterada',  'Prioridade alterada'),
  ('setor_alterado',       'Transferido de setor'),
  ('responsavel_alterado', 'Responsável alterado'),
  ('mensagem_publica',     'Resposta'),
  ('nota_interna',         'Nota interna'),
  ('primeira_resposta',    'Primeira resposta'),
  ('sla_vencido',          'SLA vencido'),
  ('reaberto',             'Reaberto'),
  ('reabertura_bloqueada', 'Reabertura bloqueada'),
  ('avaliado',             'Avaliado'),
  ('cancelado',            'Cancelado');

create table atendimento.modelos_email (
  codigo    text primary key,
  nome      text not null,
  descricao text not null
);
insert into atendimento.modelos_email values
  ('chamado_aberto',          'Chamado aberto',          'Confirma a abertura e informa o protocolo'),
  ('resposta_atendente',      'Nova resposta',           'A equipe respondeu o chamado'),
  ('aguardando_solicitante',  'Aguardando você',         'A equipe precisa de um retorno do solicitante'),
  ('chamado_resolvido',       'Chamado resolvido',       'Chamado resolvido, com link para avaliar'),
  ('fechado_automaticamente', 'Fechado automaticamente', 'Chamado fechado por falta de avaliação no prazo');

create table atendimento.status_envio_email (
  codigo text primary key,
  nome   text not null
);
insert into atendimento.status_envio_email values
  ('pendente', 'Pendente'),
  ('enviando', 'Enviando'),
  ('enviado',  'Enviado'),
  ('falhou',   'Falhou');

-- ---------------------------------------------------------------------
-- 2. TABELAS DA EMPRESA
-- ---------------------------------------------------------------------

-- Empresa (tenant): a software house que assina o Ajudax
create table administracao.empresas (
  id                bigint generated always as identity primary key,
  nome              text not null,
  slug              text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  ativo             boolean not null default true,
  fuso_horario      text not null default 'America/Sao_Paulo',
  proximo_protocolo bigint not null default 1,
  criado_em         timestamptz not null default now()
);

-- Administradores da plataforma (você). Inserção manual / service role.
create table administracao.super_admins (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);

create table administracao.setores (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  nome       text not null,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, nome)
);

-- Parâmetros configuráveis pelo administrador da empresa
create table atendimento.parametros_empresa (
  empresa_id                bigint primary key references administracao.empresas(id) on delete cascade,
  regra_distribuicao        text not null default 'menor_carga' references atendimento.regras_distribuicao(codigo),
  dias_fechamento_automatico integer not null default 3 check (dias_fechamento_automatico between 1 and 90),
  dias_reabertura           integer not null default 7 check (dias_reabertura between 0 and 365),
  aviso_sla_valor           integer not null default 4 check (aviso_sla_valor > 0),
  aviso_sla_unidade         text not null default 'horas' references atendimento.unidades_tempo(codigo),
  prefixo_protocolo         text not null default 'HD' check (prefixo_protocolo ~ '^[A-Z0-9]{1,6}$'),
  setor_triagem_id          bigint,
  foreign key (empresa_id, setor_triagem_id) references administracao.setores(empresa_id, id)
);

-- Equipe interna (id = auth.users.id)
create table administracao.usuarios_internos (
  id                   bigint generated always as identity primary key,
  user_id              uuid not null unique references auth.users(id) on delete cascade,
  empresa_id           bigint not null references administracao.empresas(id) on delete cascade,
  nome                 text not null,
  email                text not null,
  perfil               text not null default 'atendente' references administracao.perfis(codigo),
  ativo                boolean not null default true,
  disponivel           boolean not null default true,
  ultima_atribuicao_em timestamptz,
  criado_em            timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, email)
);

create table administracao.usuario_setores (
  empresa_id bigint not null,
  usuario_id bigint not null,
  setor_id   bigint not null,
  primary key (usuario_id, setor_id),
  foreign key (empresa_id, usuario_id) references administracao.usuarios_internos(empresa_id, id) on delete cascade,
  foreign key (empresa_id, setor_id)   references administracao.setores(empresa_id, id) on delete cascade
);

-- Produtos = sistemas que a empresa vende
create table administracao.produtos (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  nome       text not null,
  descricao  text,
  setor_id   bigint,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, nome),
  foreign key (empresa_id, setor_id) references administracao.setores(empresa_id, id)
);

create table atendimento.politicas_sla (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  nome       text not null,
  base_tempo text not null default 'horario_comercial' references atendimento.bases_tempo_sla(codigo),
  padrao     boolean not null default false,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, nome)
);
create unique index politicas_sla_uma_padrao on atendimento.politicas_sla (empresa_id) where padrao;

-- Cliente = organização que compra um software da empresa
create table administracao.clientes (
  id             bigint generated always as identity primary key,
  empresa_id     bigint not null references administracao.empresas(id) on delete cascade,
  nome           text not null,
  documento      text,
  email          text,
  telefone       text,
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  unique (empresa_id, id)
);

create table administracao.cliente_produtos (
  empresa_id    bigint not null,
  cliente_id    bigint not null,
  produto_id    bigint not null,
  contratado_em date not null default current_date,
  primary key (cliente_id, produto_id),
  foreign key (empresa_id, cliente_id) references administracao.clientes(empresa_id, id) on delete cascade,
  foreign key (empresa_id, produto_id) references administracao.produtos(empresa_id, id) on delete cascade
);

-- Solicitante = funcionário do cliente (id = auth.users.id)
-- Política de SLA específica de um cliente (fica no módulo de atendimento)
create table atendimento.cliente_politica_sla (
  empresa_id      bigint not null,
  cliente_id      bigint primary key,
  politica_sla_id bigint not null,
  foreign key (empresa_id, cliente_id)      references administracao.clientes(empresa_id, id) on delete cascade,
  foreign key (empresa_id, politica_sla_id) references atendimento.politicas_sla(empresa_id, id) on delete cascade
);

create table administracao.solicitantes (
  id         bigint generated always as identity primary key,
  user_id    uuid not null unique references auth.users(id) on delete cascade,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  cliente_id bigint not null,
  nome       text not null,
  email      text not null,
  telefone   text,
  gerente    boolean not null default false,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, email),
  foreign key (empresa_id, cliente_id) references administracao.clientes(empresa_id, id)
);

create table atendimento.categorias (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  nome       text not null,
  setor_id   bigint,
  ordem      integer not null default 0,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, nome),
  foreign key (empresa_id, setor_id) references administracao.setores(empresa_id, id)
);

-- Prazos de uma política, por categoria (minutos)
create table atendimento.prazos_sla (
  empresa_id           bigint not null,
  politica_id          bigint not null,
  categoria_id         bigint not null,
  primeira_resposta_min integer not null check (primeira_resposta_min > 0),
  resolucao_min        integer not null check (resolucao_min > 0),
  primary key (politica_id, categoria_id),
  foreign key (empresa_id, politica_id)  references atendimento.politicas_sla(empresa_id, id) on delete cascade,
  foreign key (empresa_id, categoria_id) references atendimento.categorias(empresa_id, id) on delete cascade,
  check (resolucao_min >= primeira_resposta_min)
);

-- Horário de atendimento: vários intervalos por dia (ex.: 08-12 e 13-18)
create table administracao.horarios_atendimento (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  dia_semana smallint not null check (dia_semana between 0 and 6),  -- 0 = domingo
  inicio     time not null,
  fim        time not null,
  check (fim > inicio)
);

create table administracao.feriados (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  data       date not null,
  descricao  text not null,
  unique (empresa_id, data)
);

-- Status personalizados; cada um preso a um comportamento fixo
create table atendimento.status (
  id            bigint generated always as identity primary key,
  empresa_id    bigint not null references administracao.empresas(id) on delete cascade,
  nome          text not null,
  comportamento text not null references atendimento.comportamentos_status(codigo),
  cor           text not null default '#64748b' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  ordem         integer not null default 0,
  padrao        boolean not null default false,
  ativo         boolean not null default true,
  unique (empresa_id, id),
  unique (empresa_id, nome),
  check (not (padrao and not ativo))
);
create unique index status_um_padrao_por_comportamento
  on atendimento.status (empresa_id, comportamento) where padrao;

-- Prioridades da empresa: só ordenam a fila (não alteram prazo de SLA)
create table atendimento.prioridades (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  nome       text not null,
  cor        text not null default '#64748b' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  ordem      integer not null default 0,     -- menor = mais urgente (primeiro na fila)
  padrao     boolean not null default false, -- usada quando o solicitante não escolhe
  ativo      boolean not null default true,
  unique (empresa_id, id),
  unique (empresa_id, nome),
  check (not (padrao and not ativo))
);
create unique index prioridades_uma_padrao on atendimento.prioridades (empresa_id) where padrao;

-- Canais de origem do chamado. "Portal" é do sistema (portal = true).
create table atendimento.canais_origem (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null references administracao.empresas(id) on delete cascade,
  nome       text not null,
  portal     boolean not null default false,
  ordem      integer not null default 0,
  ativo      boolean not null default true,
  unique (empresa_id, id),
  unique (empresa_id, nome),
  check (not (portal and not ativo))
);
create unique index canais_um_portal on atendimento.canais_origem (empresa_id) where portal;

create table atendimento.chamados (
  id                       bigint generated always as identity primary key,
  empresa_id               bigint not null references administracao.empresas(id),
  protocolo                bigint not null,
  numero                   text not null,                      -- ex.: HD-10482
  cliente_id               bigint not null,
  solicitante_id           bigint not null,
  aberto_por_id            bigint,                               -- interno que abriu em nome do cliente
  canal_id                 bigint not null,
  produto_id               bigint not null,
  categoria_id             bigint not null,
  setor_id                 bigint not null,
  status_id                bigint not null,
  comportamento            text not null default 'novo' references atendimento.comportamentos_status(codigo),  -- espelho de status.comportamento
  prioridade_id            bigint not null,
  responsavel_id           bigint,
  assunto                  text not null check (length(assunto) between 3 and 200),
  descricao                text not null,

  -- SLA (capturado na abertura; recalculado por trigger)
  politica_sla_id          bigint not null,
  base_tempo_sla           text not null references atendimento.bases_tempo_sla(codigo),
  prazo_primeira_resposta_min integer not null,
  prazo_resolucao_min      integer not null,
  sla_minutos_pausados     integer not null default 0,
  sla_pausado_desde        timestamptz,
  vence_primeira_resposta_em timestamptz,
  vence_resolucao_em       timestamptz,
  situacao_sla             text not null default 'no_prazo' references atendimento.situacoes_sla(codigo),
  sla_primeira_resposta_violado boolean not null default false,
  sla_resolucao_violado    boolean not null default false,
  responsavel_violacao_primeira_resposta_id bigint,
  responsavel_violacao_resolucao_id bigint,

  -- Datas do ciclo
  aberto_em                timestamptz not null default now(),
  primeira_resposta_em     timestamptz,
  resolvido_em             timestamptz,
  fechado_em               timestamptz,
  cancelado_em             timestamptz,
  atualizado_em            timestamptz not null default now(),

  -- Reabertura e avaliação
  reaberturas              integer not null default 0,
  reabertura_bloqueada     boolean not null default false,
  motivo_bloqueio_reabertura text,
  chamado_relacionado_id   bigint references atendimento.chamados(id),
  avaliacao_nota           smallint check (avaliacao_nota between 1 and 5),
  avaliacao_comentario     text,
  avaliado_em              timestamptz,

  busca tsvector generated always as (
    to_tsvector('portuguese'::regconfig,
      coalesce(numero, '') || ' ' || coalesce(assunto, '') || ' ' || coalesce(descricao, ''))
  ) stored,

  unique (empresa_id, id),
  unique (empresa_id, protocolo),
  foreign key (empresa_id, cliente_id)      references administracao.clientes(empresa_id, id),
  foreign key (empresa_id, solicitante_id)  references administracao.solicitantes(empresa_id, id),
  foreign key (empresa_id, aberto_por_id)   references administracao.usuarios_internos(empresa_id, id),
  foreign key (empresa_id, produto_id)      references administracao.produtos(empresa_id, id),
  foreign key (empresa_id, categoria_id)    references atendimento.categorias(empresa_id, id),
  foreign key (empresa_id, setor_id)        references administracao.setores(empresa_id, id),
  foreign key (empresa_id, status_id)       references atendimento.status(empresa_id, id),
  foreign key (empresa_id, prioridade_id)   references atendimento.prioridades(empresa_id, id),
  foreign key (empresa_id, canal_id)        references atendimento.canais_origem(empresa_id, id),
  foreign key (empresa_id, responsavel_id)  references administracao.usuarios_internos(empresa_id, id),
  foreign key (empresa_id, politica_sla_id) references atendimento.politicas_sla(empresa_id, id),
  check (not (reabertura_bloqueada and motivo_bloqueio_reabertura is null))
);

create table atendimento.mensagens (
  id                   bigint generated always as identity primary key,
  empresa_id           bigint not null,
  chamado_id           bigint not null,
  interna              boolean not null default false,  -- true = nota interna (só equipe)
  autor_id             uuid references auth.users(id),
  autor_interno        boolean not null,
  autor_nome           text not null,           -- snapshot: o portal não lê usuarios_internos
  corpo                text not null check (length(corpo) > 0),
  criado_em            timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, chamado_id) references atendimento.chamados(empresa_id, id) on delete cascade,
  check (not (interna and not autor_interno))
);

create table atendimento.anexos (
  id           bigint generated always as identity primary key,
  empresa_id   bigint not null,
  chamado_id   bigint not null,
  mensagem_id  bigint,
  interno      boolean not null default false,   -- anexo de nota interna
  caminho      text not null unique,             -- storage: anexos/{empresa}/{usuario}/{arquivo}
  nome_arquivo text not null,
  tamanho_bytes bigint not null check (tamanho_bytes > 0),
  tipo_mime    text,
  enviado_por  uuid references auth.users(id),
  criado_em    timestamptz not null default now(),
  foreign key (empresa_id, chamado_id)  references atendimento.chamados(empresa_id, id) on delete cascade,
  foreign key (empresa_id, mensagem_id) references atendimento.mensagens(empresa_id, id) on delete cascade
);

-- Histórico imutável
create table atendimento.chamado_eventos (
  id         bigint generated always as identity primary key,
  empresa_id bigint not null,
  chamado_id bigint not null,
  tipo       text not null references atendimento.tipos_evento(codigo),
  autor_id   uuid,                 -- null = sistema
  de         jsonb,
  para       jsonb,
  motivo     text,
  criado_em  timestamptz not null default now(),
  foreign key (empresa_id, chamado_id) references atendimento.chamados(empresa_id, id) on delete cascade
);

-- Fila de e-mails (processada por Edge Function; nenhum acesso via API)
create table atendimento.fila_emails (
  id           bigint generated always as identity primary key,
  empresa_id   bigint not null references administracao.empresas(id) on delete cascade,
  chamado_id   bigint references atendimento.chamados(id) on delete cascade,
  destinatario text not null,
  modelo       text not null references atendimento.modelos_email(codigo),
  dados        jsonb not null default '{}'::jsonb,
  status       text not null default 'pendente' references atendimento.status_envio_email(codigo),
  tentativas   integer not null default 0,
  ultimo_erro  text,
  enviar_apos  timestamptz not null default now(),
  enviado_em   timestamptz,
  criado_em    timestamptz not null default now()
);

-- Índices
create index chamados_setor_comportamento   on atendimento.chamados (empresa_id, setor_id, comportamento);
create index chamados_responsavel_ativos    on atendimento.chamados (responsavel_id, comportamento) where responsavel_id is not null;
create index chamados_fila                  on atendimento.chamados (empresa_id, setor_id, vence_resolucao_em)
  where responsavel_id is null and comportamento in ('novo', 'em_andamento');
create index chamados_solicitante           on atendimento.chamados (solicitante_id, aberto_em desc);
create index chamados_cliente               on atendimento.chamados (cliente_id, aberto_em desc);
create index chamados_vencimento_ativos     on atendimento.chamados (vence_resolucao_em)
  where comportamento in ('novo', 'em_andamento');
create index chamados_resolvidos            on atendimento.chamados (resolvido_em) where comportamento = 'resolvido';
create index chamados_aberto_em             on atendimento.chamados (empresa_id, aberto_em);
create index chamados_busca                 on atendimento.chamados using gin (busca);
create unique index chamados_numero          on atendimento.chamados (empresa_id, numero);
create index mensagens_chamado              on atendimento.mensagens (chamado_id, criado_em);
create index anexos_chamado                 on atendimento.anexos (chamado_id);
create index eventos_chamado                on atendimento.chamado_eventos (chamado_id, criado_em);
create index fila_emails_pendentes          on atendimento.fila_emails (enviar_apos) where status = 'pendente';
create index usuario_setores_setor          on administracao.usuario_setores (setor_id);
create index horarios_empresa_dia           on administracao.horarios_atendimento (empresa_id, dia_semana);

-- ---------------------------------------------------------------------
-- 3. FUNÇÕES DE ACESSO (base do RLS)
-- ---------------------------------------------------------------------
create or replace function app.e_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from administracao.super_admins where user_id = auth.uid());
$$;

-- empresa do usuário interno logado (null se inativo ou empresa inativa)
create or replace function app.empresa_interno() returns bigint
language sql stable security definer set search_path = '' as $$
  select u.empresa_id
  from administracao.usuarios_internos u
  join administracao.empresas e on e.id = u.empresa_id
  where u.user_id = auth.uid() and u.ativo and e.ativo;
$$;

-- id numérico do usuário interno logado
create or replace function app.meu_interno_id() returns bigint
language sql stable security definer set search_path = '' as $$
  select u.id
  from administracao.usuarios_internos u
  join administracao.empresas e on e.id = u.empresa_id
  where u.user_id = auth.uid() and u.ativo and e.ativo;
$$;

create or replace function app.perfil() returns text
language sql stable security definer set search_path = '' as $$
  select u.perfil
  from administracao.usuarios_internos u
  join administracao.empresas e on e.id = u.empresa_id
  where u.user_id = auth.uid() and u.ativo and e.ativo;
$$;

create or replace function app.e_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.perfil() = 'administrador', false);
$$;

create or replace function app.meus_setores() returns setof bigint
language sql stable security definer set search_path = '' as $$
  select us.setor_id
  from administracao.usuario_setores us
  join administracao.setores s on s.id = us.setor_id
  where us.usuario_id = app.meu_interno_id() and s.ativo and app.empresa_interno() is not null;
$$;

create or replace function app.solicitante_empresa() returns bigint
language sql stable security definer set search_path = '' as $$
  select s.empresa_id
  from administracao.solicitantes s
  join administracao.clientes c on c.id = s.cliente_id
  join administracao.empresas e on e.id = s.empresa_id
  where s.user_id = auth.uid() and s.ativo and c.ativo and e.ativo;
$$;

-- id numérico do solicitante logado
create or replace function app.meu_solicitante_id() returns bigint
language sql stable security definer set search_path = '' as $$
  select s.id from administracao.solicitantes s
  where s.user_id = auth.uid() and app.solicitante_empresa() is not null;
$$;

create or replace function app.solicitante_cliente() returns bigint
language sql stable security definer set search_path = '' as $$
  select s.cliente_id from administracao.solicitantes s
  where s.user_id = auth.uid() and app.solicitante_empresa() is not null;
$$;

create or replace function app.e_gerente() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.gerente from administracao.solicitantes s
                   where s.user_id = auth.uid() and app.solicitante_empresa() is not null), false);
$$;

-- empresa de quem está logado (interno ou solicitante), em texto: usado no Storage
create or replace function app.empresa_atual_texto() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(app.empresa_interno(), app.solicitante_empresa())::text;
$$;

create or replace function app.chamado_visivel(c atendimento.chamados) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when app.empresa_interno() = c.empresa_id
      then app.e_admin() or c.setor_id in (select app.meus_setores())
    when app.solicitante_empresa() = c.empresa_id
      then c.solicitante_id = app.meu_solicitante_id()
        or (app.e_gerente() and app.solicitante_cliente() = c.cliente_id)
    else false
  end;
$$;

-- ---------------------------------------------------------------------
-- 4. CÁLCULO DE SLA
-- ---------------------------------------------------------------------

-- Soma N minutos úteis a partir de um instante (horário + feriados da empresa)
create or replace function app.somar_minutos_uteis(p_empresa bigint, p_inicio timestamptz, p_minutos integer)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare
  v_tz       text;
  v_restante interval := make_interval(mins => greatest(p_minutos, 0));
  v_dia      date;
  v_ini      timestamptz;
  v_fim      timestamptz;
  v_guard    integer := 0;
  r          record;
begin
  if p_minutos <= 0 then
    return p_inicio;
  end if;
  select fuso_horario into v_tz from administracao.empresas where id = p_empresa;
  if not exists (select 1 from administracao.horarios_atendimento where empresa_id = p_empresa) then
    raise exception 'Empresa sem horário de atendimento configurado';
  end if;

  v_dia := (p_inicio at time zone v_tz)::date;
  loop
    v_guard := v_guard + 1;
    if v_guard > 3700 then
      raise exception 'Não foi possível calcular o prazo de SLA (horário/feriados inconsistentes)';
    end if;
    if not exists (select 1 from administracao.feriados f where f.empresa_id = p_empresa and f.data = v_dia) then
      for r in
        select h.inicio, h.fim from administracao.horarios_atendimento h
        where h.empresa_id = p_empresa and h.dia_semana = extract(dow from v_dia)::int
        order by h.inicio
      loop
        v_ini := greatest((v_dia + r.inicio) at time zone v_tz, p_inicio);
        v_fim := (v_dia + r.fim) at time zone v_tz;
        if v_fim > v_ini then
          if v_fim - v_ini >= v_restante then
            return v_ini + v_restante;
          end if;
          v_restante := v_restante - (v_fim - v_ini);
        end if;
      end loop;
    end if;
    v_dia := v_dia + 1;
  end loop;
end $$;

-- Minutos úteis entre dois instantes
create or replace function app.minutos_uteis(p_empresa bigint, p_inicio timestamptz, p_fim timestamptz)
returns integer language plpgsql stable set search_path = '' as $$
declare
  v_tz    text;
  v_dia   date;
  v_ult   date;
  v_ini   timestamptz;
  v_fim   timestamptz;
  v_total interval := interval '0';
  r       record;
begin
  if p_fim is null or p_inicio is null or p_fim <= p_inicio then
    return 0;
  end if;
  select fuso_horario into v_tz from administracao.empresas where id = p_empresa;
  v_dia := (p_inicio at time zone v_tz)::date;
  v_ult := (p_fim at time zone v_tz)::date;
  while v_dia <= v_ult loop
    if not exists (select 1 from administracao.feriados f where f.empresa_id = p_empresa and f.data = v_dia) then
      for r in
        select h.inicio, h.fim from administracao.horarios_atendimento h
        where h.empresa_id = p_empresa and h.dia_semana = extract(dow from v_dia)::int
      loop
        v_ini := greatest((v_dia + r.inicio) at time zone v_tz, p_inicio);
        v_fim := least((v_dia + r.fim) at time zone v_tz, p_fim);
        if v_fim > v_ini then
          v_total := v_total + (v_fim - v_ini);
        end if;
      end loop;
    end if;
    v_dia := v_dia + 1;
  end loop;
  return floor(extract(epoch from v_total) / 60)::integer;
end $$;

create or replace function app.sla_somar(p_empresa bigint, p_base text, p_inicio timestamptz, p_minutos integer)
returns timestamptz language sql stable set search_path = '' as $$
  select case p_base
    when 'corrido' then p_inicio + make_interval(mins => greatest(p_minutos, 0))
    else app.somar_minutos_uteis(p_empresa, p_inicio, p_minutos)
  end;
$$;

create or replace function app.sla_minutos(p_empresa bigint, p_base text, p_inicio timestamptz, p_fim timestamptz)
returns integer language sql stable set search_path = '' as $$
  select case p_base
    when 'corrido' then greatest(floor(extract(epoch from (p_fim - p_inicio)) / 60), 0)::integer
    else app.minutos_uteis(p_empresa, p_inicio, p_fim)
  end;
$$;

-- Comportamento lido da tabela de domínio (flags pausa_sla / encerrado)
create or replace function app.comportamento_pausa(c text) returns boolean
language sql stable set search_path = '' as $$
  select pausa_sla from atendimento.comportamentos_status where codigo = c;
$$;

create or replace function app.comportamento_ativo(c text) returns boolean
language sql stable set search_path = '' as $$
  select not pausa_sla from atendimento.comportamentos_status where codigo = c;
$$;

create or replace function app.comportamento_encerrado(c text) returns boolean
language sql stable set search_path = '' as $$
  select encerrado from atendimento.comportamentos_status where codigo = c;
$$;

-- Antecedência do aviso, em tempo de relógio
create or replace function app.aviso_sla(p_empresa bigint) returns interval
language sql stable set search_path = '' as $$
  select make_interval(mins => p.aviso_sla_valor * u.minutos)
  from atendimento.parametros_empresa p
  join atendimento.unidades_tempo u on u.codigo = p.aviso_sla_unidade
  where p.empresa_id = p_empresa;
$$;

-- Prazos de uma categoria: política informada, com fallback para a padrão
create or replace function app.prazos_categoria(p_empresa bigint, p_politica bigint, p_categoria bigint,
  out primeira_resposta_min integer, out resolucao_min integer)
language plpgsql stable set search_path = '' as $$
begin
  select ps.primeira_resposta_min, ps.resolucao_min into primeira_resposta_min, resolucao_min
  from atendimento.prazos_sla ps
  where ps.empresa_id = p_empresa and ps.politica_id = p_politica and ps.categoria_id = p_categoria;

  if not found then
    select ps.primeira_resposta_min, ps.resolucao_min into primeira_resposta_min, resolucao_min
    from atendimento.prazos_sla ps
    join atendimento.politicas_sla pol on pol.id = ps.politica_id and pol.padrao
    where ps.empresa_id = p_empresa and ps.categoria_id = p_categoria;
  end if;

  if primeira_resposta_min is null then
    raise exception 'Categoria sem prazo de SLA na política padrão';
  end if;
end $$;

-- Situação de SLA para exibição (calculada; o job grava em chamados.situacao_sla)
create or replace function app.calcular_situacao_sla(c atendimento.chamados) returns text
language plpgsql stable set search_path = '' as $$
declare
  v_vence timestamptz;
begin
  if app.comportamento_encerrado(c.comportamento) then
    return 'encerrado';
  elsif app.comportamento_pausa(c.comportamento) then
    return 'pausado';
  end if;
  v_vence := case when c.primeira_resposta_em is null
                  then least(c.vence_primeira_resposta_em, c.vence_resolucao_em)
                  else c.vence_resolucao_em end;
  if now() > v_vence then
    return 'vencido';
  elsif now() >= v_vence - app.aviso_sla(c.empresa_id) then
    return 'proximo';
  end if;
  return 'no_prazo';
end $$;

-- ---------------------------------------------------------------------
-- 5. REGRAS INTERNAS
-- ---------------------------------------------------------------------
create or replace function app.status_padrao(p_empresa bigint, p_comportamento text)
returns bigint language sql stable set search_path = '' as $$
  select id from atendimento.status
  where empresa_id = p_empresa and comportamento = p_comportamento and padrao;
$$;

create or replace function app.registrar_evento(p_empresa bigint, p_chamado bigint, p_tipo text,
  p_de jsonb default null, p_para jsonb default null, p_motivo text default null)
returns void language sql security definer set search_path = '' as $$
  insert into atendimento.chamado_eventos (empresa_id, chamado_id, tipo, autor_id, de, para, motivo)
  values (p_empresa, p_chamado, p_tipo, auth.uid(), p_de, p_para, nullif(p_motivo, ''));
$$;

create or replace function app.enfileirar_email(p_chamado bigint, p_modelo text, p_extra jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into atendimento.fila_emails (empresa_id, chamado_id, destinatario, modelo, dados)
  select c.empresa_id, c.id, s.email, p_modelo,
         jsonb_build_object(
           'numero', c.numero, 'assunto', c.assunto,
           'empresa', e.nome, 'empresa_slug', e.slug,
           'solicitante', s.nome, 'chamado_id', c.id,
           'link_portal', '/portal/chamados/' || c.numero) || p_extra
  from atendimento.chamados c
  join administracao.solicitantes s on s.id = c.solicitante_id
  join administracao.empresas e on e.id = c.empresa_id
  where c.id = p_chamado and s.ativo;
end $$;

-- Escolhe atendente conforme a regra da empresa. Lock por setor evita corrida.
create or replace function app.escolher_atendente(p_empresa bigint, p_setor bigint) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_regra text;
  v_id    bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_setor::text, 0));
  select regra_distribuicao into v_regra from atendimento.parametros_empresa where empresa_id = p_empresa;

  with candidatos as (
    select u.id, u.nome, u.ultima_atribuicao_em,
           (select count(*) from atendimento.chamados c
             where c.responsavel_id = u.id
               and not app.comportamento_encerrado(c.comportamento)) as carga
    from administracao.usuarios_internos u
    join administracao.usuario_setores us on us.usuario_id = u.id and us.setor_id = p_setor
    where u.empresa_id = p_empresa and u.ativo and u.disponivel
  )
  select id into v_id
  from candidatos
  order by
    case when v_regra = 'menor_carga' then carga end asc,
    ultima_atribuicao_em asc nulls first,
    case when v_regra <> 'menor_carga' then carga end asc,
    nome asc
  limit 1;

  return v_id;
end $$;

-- Atribui um chamado sem responsável. Retorna o atendente escolhido (ou null = fica na fila).
create or replace function app.distribuir(p_chamado bigint) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_c  atendimento.chamados;
  v_at bigint;
begin
  select * into v_c from atendimento.chamados where id = p_chamado for update;
  if v_c.responsavel_id is not null or not app.comportamento_ativo(v_c.comportamento) then
    return v_c.responsavel_id;
  end if;
  v_at := app.escolher_atendente(v_c.empresa_id, v_c.setor_id);
  if v_at is null then
    return null;
  end if;
  perform set_config('ajudax.motivo', 'Distribuição automática', true);
  update atendimento.chamados set responsavel_id = v_at where id = p_chamado;
  update administracao.usuarios_internos set ultima_atribuicao_em = now() where id = v_at;
  perform set_config('ajudax.motivo', '', true);
  return v_at;
end $$;

-- Carrega um chamado com lock e valida visibilidade do usuário logado
create or replace function app.exigir_chamado(p_chamado bigint) returns atendimento.chamados
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_c atendimento.chamados;
begin
  select * into v_c from atendimento.chamados where id = p_chamado for update;
  if not found or not app.chamado_visivel(v_c) then
    raise exception 'Chamado não encontrado';
  end if;
  return v_c;
end $$;

create or replace function app.exigir_interno() returns administracao.usuarios_internos
language plpgsql stable security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos;
begin
  select u.* into v_u from administracao.usuarios_internos u
  where u.user_id = auth.uid() and app.empresa_interno() is not null;
  if not found then
    raise exception 'Acesso restrito à equipe interna';
  end if;
  return v_u;
end $$;

-- Atendente só mexe nos próprios chamados (ou sem responsável); admin em qualquer um
create or replace function app.exigir_dono_ou_admin(c atendimento.chamados) returns void
language plpgsql stable set search_path = '' as $$
begin
  if not app.e_admin() and c.responsavel_id is not null and c.responsavel_id is distinct from app.meu_interno_id() then
    raise exception 'Somente o responsável pelo chamado ou um administrador pode fazer isso';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 6. TRIGGERS
-- ---------------------------------------------------------------------

-- Seed de uma empresa nova: setor de triagem, parâmetros, status, política e horário
create or replace function app.tg_empresa_seed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_setor bigint;
begin
  perform set_config('ajudax.origem', 'seed', true);
  insert into administracao.setores (empresa_id, nome) values (new.id, 'Triagem') returning id into v_setor;
  insert into atendimento.parametros_empresa (empresa_id, setor_triagem_id) values (new.id, v_setor);

  insert into atendimento.status (empresa_id, nome, comportamento, cor, ordem, padrao) values
    (new.id, 'Novo',                'novo',                   '#3b82f6', 10, true),
    (new.id, 'Em atendimento',      'em_andamento',           '#22c55e', 20, true),
    (new.id, 'Aguardando cliente',  'aguardando_solicitante', '#f59e0b', 30, true),
    (new.id, 'Aguardando terceiro', 'aguardando_terceiro',    '#8b5cf6', 40, true),
    (new.id, 'Resolvido',           'resolvido',              '#14b8a6', 50, true),
    (new.id, 'Fechado',             'fechado',                '#64748b', 60, true),
    (new.id, 'Cancelado',           'cancelado',              '#ef4444', 70, true);

  insert into atendimento.politicas_sla (empresa_id, nome, base_tempo, padrao)
  values (new.id, 'Padrão', 'horario_comercial', true);

  insert into atendimento.prioridades (empresa_id, nome, cor, ordem, padrao) values
    (new.id, 'Urgente', '#dc2626', 10, false),
    (new.id, 'Alta',    '#ea580c', 20, false),
    (new.id, 'Média',   '#2563eb', 30, true),
    (new.id, 'Baixa',   '#64748b', 40, false);

  insert into atendimento.canais_origem (empresa_id, nome, portal, ordem) values
    (new.id, 'Portal',     true,  10),
    (new.id, 'Telefone',   false, 20),
    (new.id, 'E-mail',     false, 30),
    (new.id, 'WhatsApp',   false, 40),
    (new.id, 'Presencial', false, 50),
    (new.id, 'Interno',    false, 60);
  perform set_config('ajudax.origem', '', true);

  insert into administracao.horarios_atendimento (empresa_id, dia_semana, inicio, fim)
  select new.id, d, time '08:00', time '18:00' from generate_series(1, 5) d;
  return new;
end $$;

create trigger empresa_seed after insert on administracao.empresas
for each row execute function app.tg_empresa_seed();

-- Regras do chamado antes de gravar: comportamento, pausas, vencimentos, violações, situação
create or replace function app.tg_chamados_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_recalcular boolean := false;
  v_prazos     record;
begin
  -- comportamento espelha o status
  if tg_op = 'INSERT' or new.status_id is distinct from old.status_id then
    select s.comportamento into new.comportamento
    from atendimento.status s where s.id = new.status_id and s.empresa_id = new.empresa_id;
    if new.comportamento is null then
      raise exception 'Status inválido para esta empresa';
    end if;
  end if;

  if tg_op = 'INSERT' then
    v_recalcular := true;
  else
    -- violações: avaliadas com os prazos de antes, se o relógio estava correndo
    if app.comportamento_ativo(old.comportamento) then
      if old.primeira_resposta_em is null and not old.sla_primeira_resposta_violado
         and now() > old.vence_primeira_resposta_em then
        new.sla_primeira_resposta_violado := true;
        new.responsavel_violacao_primeira_resposta_id := old.responsavel_id;
      end if;
      if not old.sla_resolucao_violado and now() > old.vence_resolucao_em then
        new.sla_resolucao_violado := true;
        new.responsavel_violacao_resolucao_id := old.responsavel_id;
      end if;
    end if;

    -- pausa / retomada
    if not app.comportamento_pausa(old.comportamento) and app.comportamento_pausa(new.comportamento) then
      new.sla_pausado_desde := now();
    elsif app.comportamento_pausa(old.comportamento) and not app.comportamento_pausa(new.comportamento) then
      new.sla_minutos_pausados := old.sla_minutos_pausados
        + app.sla_minutos(new.empresa_id, new.base_tempo_sla, old.sla_pausado_desde, now());
      new.sla_pausado_desde := null;
      v_recalcular := true;
    end if;

    -- reclassificação: novos prazos, contados desde a abertura
    if new.categoria_id is distinct from old.categoria_id then
      select * into v_prazos from app.prazos_categoria(new.empresa_id, new.politica_sla_id, new.categoria_id);
      new.prazo_primeira_resposta_min := v_prazos.primeira_resposta_min;
      new.prazo_resolucao_min := v_prazos.resolucao_min;
      v_recalcular := true;
    end if;

    -- datas do ciclo
    if new.comportamento is distinct from old.comportamento then
      if new.comportamento = 'resolvido' then new.resolvido_em := now(); end if;
      if new.comportamento = 'fechado'   then new.fechado_em   := now(); end if;
      if new.comportamento = 'cancelado' then new.cancelado_em := now(); end if;
      if app.comportamento_ativo(new.comportamento) then
        new.fechado_em := null;
      end if;
    end if;

    if coalesce(current_setting('ajudax.origem', true), '') <> 'job_sla' then
      new.atualizado_em := now();
    end if;
  end if;

  if v_recalcular then
    new.vence_primeira_resposta_em := app.sla_somar(new.empresa_id, new.base_tempo_sla, new.aberto_em,
      new.prazo_primeira_resposta_min + new.sla_minutos_pausados);
    new.vence_resolucao_em := app.sla_somar(new.empresa_id, new.base_tempo_sla, new.aberto_em,
      new.prazo_resolucao_min + new.sla_minutos_pausados);
  end if;

  new.situacao_sla := app.calcular_situacao_sla(new);
  return new;
end $$;

create trigger chamados_antes before insert or update on atendimento.chamados
for each row execute function app.tg_chamados_antes();

-- Depois de gravar: histórico e e-mails disparados por mudança de comportamento
create or replace function app.tg_chamados_depois() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_motivo text := current_setting('ajudax.motivo', true);
begin
  if tg_op = 'INSERT' then
    perform app.registrar_evento(new.empresa_id, new.id, 'criado', null,
      jsonb_build_object('status_id', new.status_id, 'categoria_id', new.categoria_id,
                         'setor_id', new.setor_id, 'canal_id', new.canal_id,
                         'prioridade_id', new.prioridade_id));
    perform app.enfileirar_email(new.id, 'chamado_aberto');
    return new;
  end if;

  if new.status_id is distinct from old.status_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'status_alterado',
      jsonb_build_object('status_id', old.status_id, 'comportamento', old.comportamento),
      jsonb_build_object('status_id', new.status_id, 'comportamento', new.comportamento), v_motivo);
  end if;
  if new.categoria_id is distinct from old.categoria_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'categoria_alterada',
      jsonb_build_object('categoria_id', old.categoria_id, 'prazo_resolucao_min', old.prazo_resolucao_min),
      jsonb_build_object('categoria_id', new.categoria_id, 'prazo_resolucao_min', new.prazo_resolucao_min,
                         'aumentou_prazo', new.prazo_resolucao_min > old.prazo_resolucao_min), v_motivo);
  end if;
  if new.prioridade_id is distinct from old.prioridade_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'prioridade_alterada',
      jsonb_build_object('prioridade_id', old.prioridade_id),
      jsonb_build_object('prioridade_id', new.prioridade_id), v_motivo);
  end if;
  if new.setor_id is distinct from old.setor_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'setor_alterado',
      jsonb_build_object('setor_id', old.setor_id), jsonb_build_object('setor_id', new.setor_id), v_motivo);
  end if;
  if new.responsavel_id is distinct from old.responsavel_id then
    perform app.registrar_evento(new.empresa_id, new.id, 'responsavel_alterado',
      jsonb_build_object('responsavel_id', old.responsavel_id),
      jsonb_build_object('responsavel_id', new.responsavel_id), v_motivo);
  end if;
  if new.sla_primeira_resposta_violado and not old.sla_primeira_resposta_violado then
    perform app.registrar_evento(new.empresa_id, new.id, 'sla_vencido', null,
      jsonb_build_object('prazo', 'primeira_resposta', 'responsavel_id', new.responsavel_violacao_primeira_resposta_id));
  end if;
  if new.sla_resolucao_violado and not old.sla_resolucao_violado then
    perform app.registrar_evento(new.empresa_id, new.id, 'sla_vencido', null,
      jsonb_build_object('prazo', 'resolucao', 'responsavel_id', new.responsavel_violacao_resolucao_id));
  end if;

  if new.comportamento is distinct from old.comportamento then
    if new.comportamento = 'aguardando_solicitante' then
      perform app.enfileirar_email(new.id, 'aguardando_solicitante');
    elsif new.comportamento = 'resolvido' then
      perform app.enfileirar_email(new.id, 'chamado_resolvido');
    elsif new.comportamento = 'fechado'
      and coalesce(current_setting('ajudax.origem', true), '') = 'fechamento_automatico' then
      perform app.enfileirar_email(new.id, 'fechado_automaticamente');
    end if;
  end if;
  return new;
end $$;

create trigger chamados_depois after insert or update on atendimento.chamados
for each row execute function app.tg_chamados_depois();

-- Histórico imutável
create or replace function app.tg_bloquear_alteracao() returns trigger
language plpgsql as $$
begin
  raise exception 'Registro imutável';
end $$;

create trigger eventos_imutaveis before update or delete on atendimento.chamado_eventos
for each row execute function app.tg_bloquear_alteracao();

-- Status padrão não pode ser desativado; status em uso não pode ser desativado
create or replace function app.tg_status_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.ativo and not new.ativo then
    if old.padrao then
      raise exception 'Não é possível desativar o status padrão de um comportamento';
    end if;
    if exists (select 1 from atendimento.chamados c where c.status_id = old.id
               and c.comportamento not in ('fechado', 'cancelado')) then
      raise exception 'Status em uso por chamados abertos';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.comportamento is distinct from old.comportamento
     and exists (select 1 from atendimento.chamados c where c.status_id = old.id) then
    raise exception 'Não é possível mudar o comportamento de um status já usado';
  end if;
  -- ao marcar um novo padrão, desmarca o anterior do mesmo comportamento
  if new.padrao and (tg_op = 'INSERT' or not old.padrao) then
    update atendimento.status set padrao = false
    where empresa_id = new.empresa_id and comportamento = new.comportamento
      and padrao and id <> new.id;
  end if;
  return new;
end $$;

create trigger status_validar before insert or update on atendimento.status
for each row execute function app.tg_status_validar();

create or replace function app.tg_prioridade_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.ativo and not new.ativo and old.padrao then
    raise exception 'Não é possível desativar a prioridade padrão';
  end if;
  if new.padrao and (tg_op = 'INSERT' or not old.padrao) then
    update atendimento.prioridades set padrao = false
    where empresa_id = new.empresa_id and padrao and id <> new.id;
  end if;
  return new;
end $$;

create trigger prioridade_validar before insert or update on atendimento.prioridades
for each row execute function app.tg_prioridade_validar();

create or replace function app.tg_canal_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.portal
     and coalesce(current_setting('ajudax.origem', true), '') <> 'seed' then
    raise exception 'O canal Portal é criado pelo sistema';
  end if;
  if tg_op = 'UPDATE' and new.portal is distinct from old.portal then
    raise exception 'Não é possível alterar qual canal é o Portal';
  end if;
  return new;
end $$;

create trigger canal_validar before insert or update on atendimento.canais_origem
for each row execute function app.tg_canal_validar();

-- ---------------------------------------------------------------------
-- 7. RPCs (expostas via supabase.rpc; todas security definer)
-- ---------------------------------------------------------------------

-- Super admin cria empresa (o 1º admin é convidado pelo servidor com service role)
create or replace function administracao.criar_empresa(p_nome text, p_slug text, p_prefixo text default 'HD')
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
begin
  if not app.e_super_admin() then
    raise exception 'Acesso restrito ao administrador da plataforma';
  end if;
  insert into administracao.empresas (nome, slug) values (p_nome, lower(p_slug)) returning id into v_id;
  update atendimento.parametros_empresa set prefixo_protocolo = upper(p_prefixo) where empresa_id = v_id;
  return v_id;
end $$;

-- Abertura (solicitante pelo portal, ou interno em nome de um solicitante)
-- p_anexos: [{"caminho": "...", "nome": "...", "tamanho": 123, "tipo": "image/png"}]
create or replace function atendimento.abrir_chamado(
  p_produto     bigint,
  p_categoria   bigint,
  p_assunto     text,
  p_descricao   text,
  p_prioridade  bigint default null,     -- null = prioridade padrão da empresa
  p_anexos      jsonb default '[]'::jsonb,
  p_solicitante bigint default null,
  p_canal       bigint default null,     -- obrigatório quando aberto pela equipe
  p_relacionado bigint default null
) returns atendimento.chamados
language plpgsql security definer set search_path = '' as $$
declare
  v_interno   bigint := app.empresa_interno();
  v_empresa   bigint;
  v_sol       administracao.solicitantes;
  v_cat       atendimento.categorias;
  v_prod      administracao.produtos;
  v_param     atendimento.parametros_empresa;
  v_politica  atendimento.politicas_sla;
  v_prazos    record;
  v_protocolo bigint;
  v_setor     bigint;
  v_canal     bigint;
  v_prioridade bigint;
  v_c         atendimento.chamados;
  v_rel       atendimento.chamados;
begin
  -- quem está abrindo
  if v_interno is not null then
    if p_solicitante is null then
      raise exception 'Informe o solicitante';
    end if;
    select * into v_sol from administracao.solicitantes
      where id = p_solicitante and empresa_id = v_interno and ativo;
    select id into v_canal from atendimento.canais_origem
      where id = p_canal and empresa_id = v_interno and ativo and not portal;
    if v_canal is null then
      raise exception 'Informe o canal de origem do chamado';
    end if;
  else
    if p_solicitante is not null and p_solicitante is distinct from app.meu_solicitante_id() then
      raise exception 'Solicitante só abre chamado para si mesmo';
    end if;
    select * into v_sol from administracao.solicitantes
      where user_id = auth.uid() and app.solicitante_empresa() is not null;
    select id into v_canal from atendimento.canais_origem
      where empresa_id = v_sol.empresa_id and portal;
  end if;
  if v_sol.id is null then
    raise exception 'Solicitante não encontrado';
  end if;
  v_empresa := v_sol.empresa_id;

  -- produto contratado pelo cliente e categoria ativa
  select p.* into v_prod from administracao.produtos p
  join administracao.cliente_produtos cp on cp.produto_id = p.id and cp.cliente_id = v_sol.cliente_id
  where p.id = p_produto and p.empresa_id = v_empresa and p.ativo;
  if v_prod.id is null then
    raise exception 'Produto não contratado por este cliente';
  end if;

  select * into v_cat from atendimento.categorias
  where id = p_categoria and empresa_id = v_empresa and ativo;
  if v_cat.id is null then
    raise exception 'Categoria inválida';
  end if;

  if p_relacionado is not null then
    select * into v_rel from atendimento.chamados where id = p_relacionado and empresa_id = v_empresa;
    if v_rel.id is null or v_rel.cliente_id <> v_sol.cliente_id then
      raise exception 'Chamado relacionado inválido';
    end if;
  end if;

  -- prioridade: a informada (se ativa) ou a padrão
  select id into v_prioridade from atendimento.prioridades
  where empresa_id = v_empresa and ativo
    and (id = p_prioridade or (p_prioridade is null and padrao));
  if v_prioridade is null then
    raise exception 'Prioridade inválida';
  end if;

  -- setor: categoria > produto > triagem
  select * into v_param from atendimento.parametros_empresa where empresa_id = v_empresa;
  v_setor := coalesce(v_cat.setor_id, v_prod.setor_id, v_param.setor_triagem_id);
  if v_setor is null then
    raise exception 'Nenhum setor definido para este chamado (configure o setor de triagem)';
  end if;

  -- política: do cliente, senão a padrão
  select pol.* into v_politica from atendimento.politicas_sla pol
  join atendimento.cliente_politica_sla cp on cp.politica_sla_id = pol.id
  where cp.cliente_id = v_sol.cliente_id;
  if v_politica.id is null then
    select * into v_politica from atendimento.politicas_sla where empresa_id = v_empresa and padrao;
  end if;
  select * into v_prazos from app.prazos_categoria(v_empresa, v_politica.id, v_cat.id);

  -- protocolo sequencial por empresa
  update administracao.empresas set proximo_protocolo = proximo_protocolo + 1
  where id = v_empresa returning proximo_protocolo - 1 into v_protocolo;

  insert into atendimento.chamados (
    empresa_id, protocolo, numero, cliente_id, solicitante_id, aberto_por_id, canal_id,
    produto_id, categoria_id, setor_id, status_id, prioridade_id, assunto, descricao,
    politica_sla_id, base_tempo_sla, prazo_primeira_resposta_min, prazo_resolucao_min,
    chamado_relacionado_id
  ) values (
    v_empresa, v_protocolo, v_param.prefixo_protocolo || '-' || v_protocolo,
    v_sol.cliente_id, v_sol.id, case when v_interno is not null then app.meu_interno_id() end, v_canal,
    v_prod.id, v_cat.id, v_setor, app.status_padrao(v_empresa, 'novo'),
    v_prioridade, trim(p_assunto), p_descricao,
    v_politica.id, v_politica.base_tempo, v_prazos.primeira_resposta_min, v_prazos.resolucao_min,
    p_relacionado
  ) returning * into v_c;

  perform app.registrar_anexos(v_c, null, false, p_anexos);
  perform app.distribuir(v_c.id);

  select * into v_c from atendimento.chamados where id = v_c.id;
  return v_c;
end $$;

-- Grava anexos já enviados ao Storage (caminho precisa estar na pasta do usuário)
create or replace function app.registrar_anexos(c atendimento.chamados, p_mensagem bigint, p_interno boolean, p_anexos jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a jsonb;
begin
  for a in select * from jsonb_array_elements(coalesce(p_anexos, '[]'::jsonb)) loop
    if (a ->> 'caminho') not like c.empresa_id::text || '/' || auth.uid()::text || '/%' then
      raise exception 'Caminho de anexo inválido';
    end if;
    insert into atendimento.anexos (empresa_id, chamado_id, mensagem_id, interno, caminho,
                               nome_arquivo, tamanho_bytes, tipo_mime, enviado_por)
    values (c.empresa_id, c.id, p_mensagem, p_interno, a ->> 'caminho',
            a ->> 'nome', (a ->> 'tamanho')::bigint, a ->> 'tipo', auth.uid());
  end loop;
end $$;

-- Mensagem pública ou nota interna
create or replace function atendimento.responder_chamado(
  p_chamado bigint,
  p_corpo   text,
  p_interna boolean default false,  -- true = nota interna
  p_anexos  jsonb default '[]'::jsonb
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_c       atendimento.chamados := app.exigir_chamado(p_chamado);
  v_interno boolean := app.empresa_interno() is not null;
  v_nome    text;
  v_msg     bigint;
begin
  if v_c.comportamento in ('fechado', 'cancelado') then
    raise exception 'Chamado encerrado. Reabra o chamado para continuar.';
  end if;

  if v_interno then
    select nome into v_nome from administracao.usuarios_internos where user_id = auth.uid();
  else
    if p_interna then
      raise exception 'Operação não permitida';
    end if;
    if v_c.comportamento = 'resolvido' then
      raise exception 'Chamado resolvido. Use a opção Reabrir se o problema continua.';
    end if;
    select nome into v_nome from administracao.solicitantes where user_id = auth.uid();
  end if;

  insert into atendimento.mensagens (empresa_id, chamado_id, interna, autor_id, autor_interno, autor_nome, corpo)
  values (v_c.empresa_id, v_c.id, coalesce(p_interna, false), auth.uid(), v_interno, v_nome, p_corpo)
  returning id into v_msg;

  perform app.registrar_anexos(v_c, v_msg, coalesce(p_interna, false), p_anexos);
  perform app.registrar_evento(v_c.empresa_id, v_c.id,
    case when p_interna then 'nota_interna' else 'mensagem_publica' end,
    null, jsonb_build_object('mensagem_id', v_msg));

  if v_interno and not coalesce(p_interna, false) then
    if v_c.primeira_resposta_em is null then
      update atendimento.chamados set primeira_resposta_em = now() where id = v_c.id;
      perform app.registrar_evento(v_c.empresa_id, v_c.id, 'primeira_resposta');
    end if;
    if v_c.comportamento = 'novo' then
      update atendimento.chamados set status_id = app.status_padrao(v_c.empresa_id, 'em_andamento')
      where id = v_c.id;
    end if;
    perform app.enfileirar_email(v_c.id, 'resposta_atendente', jsonb_build_object('mensagem_id', v_msg));
  elsif not v_interno and v_c.comportamento = 'aguardando_solicitante' then
    perform set_config('ajudax.motivo', 'Resposta do solicitante', true);
    update atendimento.chamados set status_id = app.status_padrao(v_c.empresa_id, 'em_andamento')
    where id = v_c.id;
  end if;
  return v_msg;
end $$;

create or replace function atendimento.alterar_status(p_chamado bigint, p_status bigint, p_motivo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
  v_s atendimento.status;
begin
  select * into v_s from atendimento.status where id = p_status and empresa_id = v_c.empresa_id and ativo;
  if v_s.id is null then
    raise exception 'Status inválido';
  end if;
  if v_c.comportamento in ('fechado', 'cancelado') then
    raise exception 'Chamado encerrado só volta por reabertura';
  end if;
  if v_s.comportamento = 'cancelado' and coalesce(trim(p_motivo), '') = '' then
    raise exception 'Informe o motivo do cancelamento';
  end if;
  perform set_config('ajudax.motivo', coalesce(p_motivo, ''), true);
  update atendimento.chamados set status_id = p_status where id = v_c.id;
end $$;

create or replace function atendimento.alterar_prioridade(p_chamado bigint, p_prioridade bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  if not exists (select 1 from atendimento.prioridades where id = p_prioridade and empresa_id = v_c.empresa_id and ativo) then
    raise exception 'Prioridade inválida';
  end if;
  update atendimento.chamados set prioridade_id = p_prioridade where id = v_c.id;
end $$;

create or replace function atendimento.reclassificar_chamado(p_chamado bigint, p_categoria bigint, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Informe o motivo da reclassificação';
  end if;
  if not exists (select 1 from atendimento.categorias where id = p_categoria and empresa_id = v_c.empresa_id and ativo) then
    raise exception 'Categoria inválida';
  end if;
  if v_c.comportamento in ('resolvido', 'fechado', 'cancelado') then
    raise exception 'Chamado encerrado não pode ser reclassificado';
  end if;
  perform set_config('ajudax.motivo', p_motivo, true);
  update atendimento.chamados set categoria_id = p_categoria where id = v_c.id;
end $$;

-- Passa para outro atendente do mesmo setor (também serve para "assumir" da fila)
create or replace function atendimento.reatribuir_chamado(p_chamado bigint, p_atendente bigint, p_motivo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  perform app.exigir_dono_ou_admin(v_c);
  if not exists (select 1 from administracao.usuarios_internos u
                 join administracao.usuario_setores us on us.usuario_id = u.id and us.setor_id = v_c.setor_id
                 where u.id = p_atendente and u.empresa_id = v_c.empresa_id and u.ativo) then
    raise exception 'Atendente não pertence ao setor do chamado';
  end if;
  perform set_config('ajudax.motivo', coalesce(p_motivo, ''), true);
  update atendimento.chamados set responsavel_id = p_atendente where id = v_c.id;
  update administracao.usuarios_internos set ultima_atribuicao_em = now() where id = p_atendente;
end $$;

-- Transfere para outro setor; o chamado volta para a distribuição automática
create or replace function atendimento.transferir_setor(p_chamado bigint, p_setor bigint, p_motivo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  perform app.exigir_dono_ou_admin(v_c);
  if not exists (select 1 from administracao.setores where id = p_setor and empresa_id = v_c.empresa_id and ativo) then
    raise exception 'Setor inválido';
  end if;
  if p_setor = v_c.setor_id then
    raise exception 'O chamado já está neste setor';
  end if;
  perform set_config('ajudax.motivo', coalesce(p_motivo, ''), true);
  update atendimento.chamados set setor_id = p_setor, responsavel_id = null where id = v_c.id;
  perform set_config('ajudax.motivo', '', true);
  perform app.distribuir(v_c.id);
end $$;

-- Presente / ausente. Ao voltar, puxa a fila dos seus setores por vencimento.
create or replace function atendimento.definir_disponibilidade(p_disponivel boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u  administracao.usuarios_internos := app.exigir_interno();
  v_id bigint;
begin
  update administracao.usuarios_internos set disponivel = p_disponivel where id = v_u.id;
  if p_disponivel then
    for v_id in
      select c.id from atendimento.chamados c
      where c.empresa_id = v_u.empresa_id and c.responsavel_id is null
        and app.comportamento_ativo(c.comportamento)
        and c.setor_id in (select setor_id from administracao.usuario_setores where usuario_id = v_u.id)
      order by c.vence_resolucao_em
    loop
      perform app.distribuir(v_id);
    end loop;
  end if;
end $$;

create or replace function atendimento.bloquear_reabertura(p_chamado bigint, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u administracao.usuarios_internos := app.exigir_interno();
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Informe o motivo do bloqueio';
  end if;
  update atendimento.chamados set reabertura_bloqueada = true, motivo_bloqueio_reabertura = p_motivo
  where id = v_c.id;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'reabertura_bloqueada', null, null, p_motivo);
end $$;

create or replace function atendimento.reabrir_chamado(p_chamado bigint, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c     atendimento.chamados := app.exigir_chamado(p_chamado);
  v_dias  integer;
  v_resp  bigint;
begin
  if app.solicitante_empresa() is null then
    raise exception 'Somente o solicitante pode reabrir o chamado';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Conte o que ainda não foi resolvido';
  end if;
  if v_c.reabertura_bloqueada then
    raise exception 'Este chamado não pode ser reaberto. Abra um novo chamado vinculado a ele.';
  end if;
  select dias_reabertura into v_dias from atendimento.parametros_empresa where empresa_id = v_c.empresa_id;
  if not (v_c.comportamento = 'resolvido'
          or (v_c.comportamento = 'fechado' and v_c.fechado_em >= now() - make_interval(days => v_dias))) then
    raise exception 'Prazo de reabertura encerrado. Abra um novo chamado vinculado a este.';
  end if;

  -- mantém o responsável se ainda pode atender este setor
  select u.id into v_resp from administracao.usuarios_internos u
  join administracao.usuario_setores us on us.usuario_id = u.id and us.setor_id = v_c.setor_id
  where u.id = v_c.responsavel_id and u.ativo and u.disponivel;

  perform set_config('ajudax.motivo', p_motivo, true);
  update atendimento.chamados set
    status_id = app.status_padrao(v_c.empresa_id, 'em_andamento'),
    responsavel_id = v_resp,
    reaberturas = reaberturas + 1,
    avaliacao_nota = null, avaliacao_comentario = null, avaliado_em = null
  where id = v_c.id;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'reaberto', null, null, p_motivo);
  insert into atendimento.mensagens (empresa_id, chamado_id, interna, autor_id, autor_interno, autor_nome, corpo)
  select v_c.empresa_id, v_c.id, false, auth.uid(), false, s.nome, 'Chamado reaberto: ' || p_motivo
  from administracao.solicitantes s where s.user_id = auth.uid();
  perform app.distribuir(v_c.id);
end $$;

create or replace function atendimento.avaliar_chamado(p_chamado bigint, p_nota integer, p_comentario text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  if p_nota not between 1 and 5 then
    raise exception 'A nota deve ser de 1 a 5';
  end if;
  if v_c.solicitante_id is distinct from app.meu_solicitante_id() then
    raise exception 'Somente quem abriu o chamado pode avaliar';
  end if;
  if v_c.comportamento not in ('resolvido', 'fechado') or v_c.avaliado_em is not null then
    raise exception 'Este chamado não está disponível para avaliação';
  end if;
  perform set_config('ajudax.motivo', 'Avaliado pelo solicitante', true);
  update atendimento.chamados set
    avaliacao_nota = p_nota, avaliacao_comentario = p_comentario, avaliado_em = now(),
    status_id = case when comportamento = 'resolvido'
                     then app.status_padrao(empresa_id, 'fechado') else status_id end
  where id = v_c.id;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'avaliado', null,
    jsonb_build_object('nota', p_nota));
end $$;

create or replace function atendimento.cancelar_chamado(p_chamado bigint, p_motivo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c atendimento.chamados := app.exigir_chamado(p_chamado);
begin
  if v_c.comportamento in ('resolvido', 'fechado', 'cancelado') then
    raise exception 'Chamado já encerrado';
  end if;
  if app.empresa_interno() is not null then
    if coalesce(trim(p_motivo), '') = '' then
      raise exception 'Informe o motivo do cancelamento';
    end if;
  elsif v_c.solicitante_id is distinct from app.meu_solicitante_id() then
    raise exception 'Somente quem abriu o chamado pode cancelá-lo';
  end if;
  perform set_config('ajudax.motivo', coalesce(p_motivo, ''), true);
  update atendimento.chamados set status_id = app.status_padrao(v_c.empresa_id, 'cancelado') where id = v_c.id;
  perform app.registrar_evento(v_c.empresa_id, v_c.id, 'cancelado', null, null, p_motivo);
end $$;

-- Indicadores (security invoker: o RLS limita supervisor aos seus setores)
create or replace function atendimento.relatorio_indicadores(
  p_inicio      timestamptz,
  p_fim         timestamptz,
  p_setor       bigint default null,
  p_cliente     bigint default null,
  p_produto     bigint default null,
  p_categoria   bigint default null,
  p_responsavel bigint default null
) returns table (
  abertos                       bigint,
  resolvidos                    bigint,
  cancelados                    bigint,
  pct_primeira_resposta_no_prazo numeric,
  pct_resolucao_no_prazo        numeric,
  media_primeira_resposta_min   numeric,
  media_resolucao_min           numeric,
  csat_medio                    numeric,
  taxa_avaliacao                numeric,
  reaberturas                   bigint,
  reclassificacoes_prazo_maior  bigint
)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if coalesce(app.perfil()::text, '') not in ('supervisor', 'administrador') then
    raise exception 'Relatórios disponíveis para supervisor e administrador';
  end if;
  return query
  with base as (
    select c.* from atendimento.chamados c
    where c.aberto_em >= p_inicio and c.aberto_em < p_fim
      and (p_setor is null or c.setor_id = p_setor)
      and (p_cliente is null or c.cliente_id = p_cliente)
      and (p_produto is null or c.produto_id = p_produto)
      and (p_categoria is null or c.categoria_id = p_categoria)
      and (p_responsavel is null or c.responsavel_id = p_responsavel)
  ), encerrados as (
    select * from base where comportamento in ('resolvido', 'fechado')
  )
  select
    (select count(*) from base),
    (select count(*) from encerrados),
    (select count(*) from base where comportamento = 'cancelado'),
    (select round(100.0 * count(*) filter (where not sla_primeira_resposta_violado)
                 / nullif(count(*), 0), 1)
       from base where primeira_resposta_em is not null or sla_primeira_resposta_violado),
    (select round(100.0 * count(*) filter (where not sla_resolucao_violado)
                 / nullif(count(*), 0), 1)
       from base where comportamento in ('resolvido', 'fechado') or sla_resolucao_violado),
    (select round(avg(app.sla_minutos(empresa_id, base_tempo_sla, aberto_em, primeira_resposta_em)), 0)
       from base where primeira_resposta_em is not null),
    (select round(avg(greatest(app.sla_minutos(empresa_id, base_tempo_sla, aberto_em, resolvido_em)
                               - sla_minutos_pausados, 0)), 0)
       from encerrados where resolvido_em is not null),
    (select round(avg(avaliacao_nota), 2) from encerrados where avaliacao_nota is not null),
    (select round(100.0 * count(*) filter (where avaliacao_nota is not null) / nullif(count(*), 0), 1)
       from encerrados),
    (select coalesce(sum(b.reaberturas), 0)::bigint from base b),
    (select count(*) from atendimento.chamado_eventos e
       join base b on b.id = e.chamado_id
       where e.tipo = 'categoria_alterada' and (e.para ->> 'aumentou_prazo')::boolean);
end $$;

-- ---------------------------------------------------------------------
-- 8. JOBS (executados pelo pg_cron como postgres)
-- ---------------------------------------------------------------------

-- Atualiza situação de SLA e marca violações (a lógica está no trigger)
create or replace function app.job_sla() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_qtd integer;
begin
  perform set_config('ajudax.origem', 'job_sla', true);
  update atendimento.chamados c set situacao_sla = c.situacao_sla
  where app.comportamento_ativo(c.comportamento)
    and (c.situacao_sla is distinct from app.calcular_situacao_sla(c)
         or (not c.sla_resolucao_violado and now() > c.vence_resolucao_em)
         or (c.primeira_resposta_em is null and not c.sla_primeira_resposta_violado
             and now() > c.vence_primeira_resposta_em));
  get diagnostics v_qtd = row_count;
  perform set_config('ajudax.origem', '', true);
  return v_qtd;
end $$;

create or replace function app.job_fechamento_automatico() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_qtd integer;
begin
  perform set_config('ajudax.origem', 'fechamento_automatico', true);
  perform set_config('ajudax.motivo', 'Fechamento automático', true);
  update atendimento.chamados c
  set status_id = app.status_padrao(c.empresa_id, 'fechado')
  from atendimento.parametros_empresa p
  where p.empresa_id = c.empresa_id
    and c.comportamento = 'resolvido'
    and c.resolvido_em < now() - make_interval(days => p.dias_fechamento_automatico);
  get diagnostics v_qtd = row_count;
  perform set_config('ajudax.origem', '', true);
  perform set_config('ajudax.motivo', '', true);
  return v_qtd;
end $$;

-- Usado pela Edge Function de e-mail: reserva um lote de forma segura
create or replace function app.reservar_emails(p_limite integer default 20)
returns setof atendimento.fila_emails
language sql volatile security definer set search_path = '' as $$
  update atendimento.fila_emails f set status = 'enviando', tentativas = f.tentativas + 1, enviar_apos = now()
  where f.id in (
    select id from atendimento.fila_emails
    where (status = 'pendente' and enviar_apos <= now())
       or (status = 'enviando' and enviar_apos <= now() - interval '10 minutes')  -- envio interrompido
    order by id limit p_limite
    for update skip locked)
  returning f.*;
$$;

-- Chamadas pela Edge Function 'enviar-emails' (somente service role)
create or replace function atendimento.servico_reservar_emails(p_limite integer default 20)
returns setof atendimento.fila_emails
language sql volatile security definer set search_path = '' as $$
  select * from app.reservar_emails(p_limite);
$$;

create or replace function atendimento.servico_concluir_email(p_id bigint, p_erro text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update atendimento.fila_emails set
    status      = case when p_erro is null then 'enviado'
                       when tentativas >= 5 then 'falhou'
                       else 'pendente' end,
    enviado_em  = case when p_erro is null then now() end,
    ultimo_erro = p_erro,
    enviar_apos = case when p_erro is null then enviar_apos
                       else now() + make_interval(mins => power(2, tentativas)::integer) end
  where id = p_id;
end $$;

-- ---------------------------------------------------------------------
-- 9. RLS
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['administracao.perfis', 'atendimento.comportamentos_status',
                           'atendimento.regras_distribuicao', 'atendimento.bases_tempo_sla',
                           'atendimento.unidades_tempo', 'atendimento.situacoes_sla',
                           'atendimento.tipos_evento', 'atendimento.modelos_email',
                           'atendimento.status_envio_email'] loop
    execute format('alter table %s enable row level security', t);
    execute format('create policy %s_leitura on %s for select to authenticated using (true)',
                   split_part(t, '.', 2), t);
  end loop;
end $$;

alter table administracao.empresas             enable row level security;
alter table administracao.super_admins         enable row level security;
alter table administracao.setores              enable row level security;
alter table atendimento.parametros_empresa   enable row level security;
alter table administracao.usuarios_internos    enable row level security;
alter table administracao.usuario_setores      enable row level security;
alter table administracao.produtos             enable row level security;
alter table atendimento.politicas_sla        enable row level security;
alter table administracao.clientes             enable row level security;
alter table administracao.cliente_produtos     enable row level security;
alter table administracao.solicitantes         enable row level security;
alter table atendimento.categorias           enable row level security;
alter table atendimento.prazos_sla           enable row level security;
alter table administracao.horarios_atendimento enable row level security;
alter table administracao.feriados             enable row level security;
alter table atendimento.status               enable row level security;
alter table atendimento.cliente_politica_sla enable row level security;
alter table atendimento.prioridades          enable row level security;
alter table atendimento.canais_origem        enable row level security;
alter table atendimento.chamados             enable row level security;
alter table atendimento.mensagens            enable row level security;
alter table atendimento.anexos               enable row level security;
alter table atendimento.chamado_eventos      enable row level security;
alter table atendimento.fila_emails          enable row level security;  -- sem policies: só service role

-- empresas
create policy empresas_select on administracao.empresas for select to authenticated
  using ((select app.e_super_admin())
         or id = (select app.empresa_interno())
         or id = (select app.solicitante_empresa()));
create policy empresas_super_admin on administracao.empresas for update to authenticated
  using ((select app.e_super_admin())) with check ((select app.e_super_admin()));

create policy super_admins_select on administracao.super_admins for select to authenticated
  using (user_id = (select auth.uid()));

-- Tabelas de configuração: equipe interna lê; administrador escreve
do $$
declare
  t text;
begin
  foreach t in array array['administracao.setores', 'administracao.usuario_setores',
                           'administracao.horarios_atendimento', 'administracao.feriados',
                           'atendimento.politicas_sla', 'atendimento.prazos_sla',
                           'atendimento.canais_origem', 'atendimento.cliente_politica_sla'] loop
    execute format($f$
      create policy %1$s_select_interno on %2$s for select to authenticated
        using (empresa_id = (select app.empresa_interno()));
      create policy %1$s_admin_insert on %2$s for insert to authenticated
        with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
      create policy %1$s_admin_update on %2$s for update to authenticated
        using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()))
        with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
      create policy %1$s_admin_delete on %2$s for delete to authenticated
        using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
    $f$, split_part(t, '.', 2), t);
  end loop;
end $$;

-- Parâmetros: uma linha por empresa, criada no seed; admin só edita
create policy parametros_select_interno on atendimento.parametros_empresa for select to authenticated
  using (empresa_id = (select app.empresa_interno()));
create policy parametros_admin_update on atendimento.parametros_empresa for update to authenticated
  using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()))
  with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));

-- Tabelas que o solicitante também lê (parcialmente)
do $$
declare
  t text;
begin
  foreach t in array array['administracao.produtos', 'administracao.clientes',
                           'administracao.cliente_produtos', 'atendimento.categorias',
                           'atendimento.status', 'atendimento.prioridades'] loop
    execute format($f$
      create policy %1$s_select_interno on %2$s for select to authenticated
        using (empresa_id = (select app.empresa_interno()));
      create policy %1$s_admin_insert on %2$s for insert to authenticated
        with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
      create policy %1$s_admin_update on %2$s for update to authenticated
        using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()))
        with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
      create policy %1$s_admin_delete on %2$s for delete to authenticated
        using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
    $f$, split_part(t, '.', 2), t);
  end loop;
end $$;

create policy produtos_select_solicitante on administracao.produtos for select to authenticated
  using (empresa_id = (select app.solicitante_empresa()) and ativo
         and id in (select cp.produto_id from administracao.cliente_produtos cp
                    where cp.cliente_id = (select app.solicitante_cliente())));
create policy categorias_select_solicitante on atendimento.categorias for select to authenticated
  using (empresa_id = (select app.solicitante_empresa()) and ativo);
create policy status_select_solicitante on atendimento.status for select to authenticated
  using (empresa_id = (select app.solicitante_empresa()));
create policy prioridades_select_solicitante on atendimento.prioridades for select to authenticated
  using (empresa_id = (select app.solicitante_empresa()) and ativo);
create policy clientes_select_solicitante on administracao.clientes for select to authenticated
  using (id = (select app.solicitante_cliente()));
create policy cliente_produtos_select_solicitante on administracao.cliente_produtos for select to authenticated
  using (cliente_id = (select app.solicitante_cliente()));

-- usuários internos: equipe lê; admin edita (inserção via servidor com service role)
create policy usuarios_internos_select on administracao.usuarios_internos for select to authenticated
  using (empresa_id = (select app.empresa_interno()));
create policy usuarios_internos_admin_update on administracao.usuarios_internos for update to authenticated
  using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()))
  with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));

-- solicitantes: equipe lê, admin edita; solicitante lê a si; gerente lê o cliente
create policy solicitantes_select_interno on administracao.solicitantes for select to authenticated
  using (empresa_id = (select app.empresa_interno()));
create policy solicitantes_admin_update on administracao.solicitantes for update to authenticated
  using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()))
  with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
create policy solicitantes_select_proprio on administracao.solicitantes for select to authenticated
  using (user_id = (select auth.uid())
         or ((select app.e_gerente()) and cliente_id = (select app.solicitante_cliente())));

-- chamados: só leitura via API (escrita pelas RPCs)
create policy chamados_select_interno on atendimento.chamados for select to authenticated
  using (empresa_id = (select app.empresa_interno())
         and ((select app.e_admin()) or setor_id in (select app.meus_setores())));
create policy chamados_select_solicitante on atendimento.chamados for select to authenticated
  using (empresa_id = (select app.solicitante_empresa())
         and (solicitante_id = (select app.meu_solicitante_id())
              or ((select app.e_gerente()) and cliente_id = (select app.solicitante_cliente()))));

-- mensagens / anexos: herdam a visibilidade do chamado (subquery respeita o RLS de chamados)
create policy mensagens_select on atendimento.mensagens for select to authenticated
  using (chamado_id in (select id from atendimento.chamados)
         and (not interna or (select app.empresa_interno()) is not null));
create policy anexos_select on atendimento.anexos for select to authenticated
  using (chamado_id in (select id from atendimento.chamados)
         and (not interno or (select app.empresa_interno()) is not null));

-- histórico: só equipe interna
create policy eventos_select on atendimento.chamado_eventos for select to authenticated
  using ((select app.empresa_interno()) is not null and chamado_id in (select id from atendimento.chamados));

-- ---------------------------------------------------------------------
-- 10. STORAGE, REALTIME, AGENDAMENTOS E PERMISSÕES
-- ---------------------------------------------------------------------

-- Bucket privado de anexos: caminho = {empresa_id}/{user_id}/{uuid}-{nome}
insert into storage.buckets (id, name, public) values ('anexos', 'anexos', false)
on conflict (id) do nothing;

create policy anexos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos'
              and (storage.foldername(name))[1] = (select app.empresa_atual_texto())
              and (storage.foldername(name))[2] = (select auth.uid())::text);

create policy anexos_download on storage.objects for select to authenticated
  using (bucket_id = 'anexos'
         and ((storage.foldername(name))[2] = (select auth.uid())::text
              or name in (select a.caminho from atendimento.anexos a)));  -- RLS de anexos decide

-- Realtime: tela inicial escuta mudanças em chamados (RLS se aplica)
alter publication supabase_realtime add table atendimento.chamados;

-- Agendamentos (requer extensão pg_cron habilitada no painel do Supabase)
-- select cron.schedule('ajudax-sla',        '*/2 * * * *',  $$ select app.job_sla() $$);
-- select cron.schedule('ajudax-fechamento', '*/15 * * * *', $$ select app.job_fechamento_automatico() $$);
-- E-mails: pg_net chama a Edge Function 'enviar-emails' a cada minuto (ajuste URL e segredo):
-- select cron.schedule('ajudax-emails', '* * * * *', $$
--   select net.http_post(
--     url := 'https://<PROJETO>.supabase.co/functions/v1/enviar-emails',
--     headers := jsonb_build_object('Authorization', 'Bearer <SEGREDO_DA_FUNCAO>')
--   ) $$);

-- Permissões
-- Schemas expostos na API: administracao e atendimento (configure em
-- Settings > API > Exposed schemas, ou [api] schemas no config.toml).
-- O schema app NÃO é exposto. O papel anon não recebe nada.
grant usage on schema administracao, atendimento to authenticated, service_role;
grant select, insert, update, delete on all tables in schema administracao, atendimento
  to authenticated, service_role;
grant usage, select on all sequences in schema administracao, atendimento to authenticated, service_role;
alter default privileges in schema administracao, atendimento
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema administracao, atendimento
  grant usage, select on sequences to authenticated, service_role;
revoke all on all functions in schema administracao, atendimento from public, anon;
alter default privileges in schema administracao, atendimento revoke execute on functions from public;

-- Tabelas de domínio: somente leitura pela API
revoke insert, update, delete, truncate on
  administracao.perfis, atendimento.comportamentos_status, atendimento.regras_distribuicao,
  atendimento.bases_tempo_sla, atendimento.unidades_tempo, atendimento.situacoes_sla,
  atendimento.tipos_evento, atendimento.modelos_email, atendimento.status_envio_email
  from authenticated;

revoke all on schema app from public, anon;
grant usage on schema app to authenticated;
revoke all on all functions in schema app from public, anon, authenticated;
grant execute on function
  app.e_super_admin(), app.empresa_interno(), app.perfil(), app.e_admin(), app.meus_setores(),
  app.solicitante_empresa(), app.solicitante_cliente(), app.e_gerente(), app.empresa_atual_texto(),
  app.meu_interno_id(), app.meu_solicitante_id(),
  app.sla_minutos(bigint, text, timestamptz, timestamptz),
  app.comportamento_encerrado(text), app.comportamento_pausa(text),
  app.minutos_uteis(bigint, timestamptz, timestamptz)
  to authenticated;

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('administracao', 'atendimento') and p.proname in (
      'criar_empresa', 'abrir_chamado', 'responder_chamado', 'alterar_status', 'alterar_prioridade',
      'reclassificar_chamado', 'reatribuir_chamado', 'transferir_setor', 'definir_disponibilidade',
      'bloquear_reabertura', 'reabrir_chamado', 'avaliar_chamado', 'cancelar_chamado',
      'relatorio_indicadores')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

revoke all on function atendimento.servico_reservar_emails(integer) from public, anon, authenticated;
revoke all on function atendimento.servico_concluir_email(bigint, text) from public, anon, authenticated;
grant execute on function atendimento.servico_reservar_emails(integer) to service_role;
grant execute on function atendimento.servico_concluir_email(bigint, text) to service_role;

-- Escrita direta bloqueada: chamados, mensagens, anexos e eventos só mudam pelas RPCs
revoke insert, update, delete on atendimento.chamados, atendimento.mensagens, atendimento.anexos,
  atendimento.chamado_eventos, atendimento.fila_emails from anon, authenticated;
revoke all on atendimento.fila_emails from anon, authenticated;
