-- =====================================================================
-- AJUDAX — Agendamentos (pg_cron + pg_net)
-- =====================================================================
-- Ativa os jobs que estavam comentados no fim da migration inicial.
-- O disparo de e-mails lê a URL das funções e o segredo do Vault, para
-- que nada sensível fique no repositório. Cadastre uma vez por projeto:
--
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1', 'ajudax_funcoes_url');
--   select vault.create_secret('<mesmo valor de ENVIAR_EMAILS_SEGREDO>', 'ajudax_emails_segredo');
--
-- Enquanto os segredos não existirem, o job de e-mails não faz nada.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function app.job_disparar_emails() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_segredo text;
begin
  select decrypted_secret into v_url
    from vault.decrypted_secrets where name = 'ajudax_funcoes_url';
  select decrypted_secret into v_segredo
    from vault.decrypted_secrets where name = 'ajudax_emails_segredo';

  if v_url is null or v_segredo is null then
    return null;
  end if;
  -- Só chama a função se houver algo na fila (evita invocações vazias)
  if not exists (
    select 1 from atendimento.fila_emails f
    where (f.status = 'pendente' and f.enviar_apos <= now())
       or (f.status = 'enviando' and f.enviar_apos <= now() - interval '10 minutes')
  ) then
    return null;
  end if;

  return net.http_post(
    url := rtrim(v_url, '/') || '/enviar-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ajudax-segredo', v_segredo),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
end $$;

revoke all on function app.job_disparar_emails() from public, anon, authenticated;

-- cron.schedule com o mesmo nome substitui o agendamento existente
select cron.schedule('ajudax-sla',        '*/2 * * * *',  $$ select app.job_sla() $$);
select cron.schedule('ajudax-fechamento', '*/15 * * * *', $$ select app.job_fechamento_automatico() $$);
select cron.schedule('ajudax-emails',     '* * * * *',    $$ select app.job_disparar_emails() $$);
