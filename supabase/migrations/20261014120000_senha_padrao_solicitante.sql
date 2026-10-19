-- =====================================================================
-- AJUDAX — Senha padrão para novos solicitantes
-- =====================================================================
-- Quando a empresa define uma senha padrão, os solicitantes novos são
-- criados já com ela (sem convite por e-mail) e precisam trocá-la no
-- primeiro acesso. Fica fora de parametros_empresa porque aquela tabela
-- é lida por toda a equipe interna; esta só o administrador vê.

create table administracao.parametros_acesso (
  empresa_id               bigint primary key references administracao.empresas(id) on delete cascade,
  senha_padrao_solicitante text check (senha_padrao_solicitante is null or length(senha_padrao_solicitante) between 8 and 72),
  atualizado_em            timestamptz not null default now()
);

alter table administracao.parametros_acesso enable row level security;

create policy parametros_acesso_admin_select on administracao.parametros_acesso for select to authenticated
  using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
create policy parametros_acesso_admin_insert on administracao.parametros_acesso for insert to authenticated
  with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
create policy parametros_acesso_admin_update on administracao.parametros_acesso for update to authenticated
  using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()))
  with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));

grant select, insert, update on administracao.parametros_acesso to authenticated, service_role;
