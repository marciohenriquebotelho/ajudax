-- =====================================================================
-- AJUDAX — Status padrão por setor
-- =====================================================================
-- Cada setor pode ter um status padrão. Ao transferir o chamado para o
-- setor, ele passa para esse status (se ainda estiver em atendimento).
-- Fica em atendimento (e não em administracao.setores) porque status é
-- do atendimento: administracao nunca depende de atendimento.

create table atendimento.setor_status_padrao (
  empresa_id bigint not null,
  setor_id   bigint not null,
  status_id  bigint not null,
  primary key (setor_id),
  foreign key (empresa_id, setor_id)  references administracao.setores(empresa_id, id) on delete cascade,
  foreign key (empresa_id, status_id) references atendimento.status(empresa_id, id) on delete cascade
);
create index setor_status_padrao_status on atendimento.setor_status_padrao (status_id);

-- Só status ativo e de atendimento em curso: transferir não pode encerrar o chamado.
create or replace function app.tg_setor_status_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from atendimento.status s
    join atendimento.comportamentos_status cs on cs.codigo = s.comportamento
    where s.id = new.status_id and s.empresa_id = new.empresa_id and s.ativo and not cs.encerrado
  ) then
    raise exception 'Escolha um status ativo de atendimento em curso (não concluído nem cancelado)';
  end if;
  return new;
end $$;

create trigger setor_status_validar before insert or update on atendimento.setor_status_padrao
for each row execute function app.tg_setor_status_validar();

revoke all on function app.tg_setor_status_validar() from public, anon, authenticated;

alter table atendimento.setor_status_padrao enable row level security;

create policy setor_status_padrao_select_interno on atendimento.setor_status_padrao for select to authenticated
  using (empresa_id = (select app.empresa_interno()));
create policy setor_status_padrao_admin_insert on atendimento.setor_status_padrao for insert to authenticated
  with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
create policy setor_status_padrao_admin_update on atendimento.setor_status_padrao for update to authenticated
  using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()))
  with check (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));
create policy setor_status_padrao_admin_delete on atendimento.setor_status_padrao for delete to authenticated
  using (empresa_id = (select app.empresa_interno()) and (select app.e_admin()));

grant select, insert, update, delete on atendimento.setor_status_padrao to authenticated, service_role;

-- Transferência aplica o status padrão do setor de destino
create or replace function atendimento.transferir_setor(p_chamado bigint, p_setor bigint, p_motivo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_u      administracao.usuarios_internos := app.exigir_interno();
  v_c      atendimento.chamados := app.exigir_chamado(p_chamado);
  v_status bigint;
begin
  perform app.exigir_dono_ou_admin(v_c);
  if not exists (select 1 from administracao.setores where id = p_setor and empresa_id = v_c.empresa_id and ativo) then
    raise exception 'Setor inválido';
  end if;
  if p_setor = v_c.setor_id then
    raise exception 'O chamado já está neste setor';
  end if;

  -- status padrão do novo setor, só para chamado ainda em atendimento
  if not app.comportamento_encerrado(v_c.comportamento) then
    select sp.status_id into v_status
    from atendimento.setor_status_padrao sp
    join atendimento.status s on s.id = sp.status_id and s.ativo
    where sp.setor_id = p_setor and sp.empresa_id = v_c.empresa_id;
  end if;

  perform set_config('ajudax.motivo', coalesce(p_motivo, ''), true);
  update atendimento.chamados
    set setor_id = p_setor, responsavel_id = null, status_id = coalesce(v_status, status_id)
    where id = v_c.id;
  perform set_config('ajudax.motivo', '', true);
  perform app.distribuir(v_c.id);
end $$;
