-- Runs the notification service every 15 minutes. Its secrets are made here and by the service itself, and stay in the vault.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select vault.create_secret(encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'), 'cron_secret')
  where not exists (select 1 from vault.secrets where name = 'cron_secret');

create or replace function public.notify_config() returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce(jsonb_object_agg(name, decrypted_secret), '{}') from vault.decrypted_secrets where name in ('cron_secret','push_public','push_private','site_url') $$;
create or replace function public.save_push_keys(pub text, priv text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(720064);
  if exists (select 1 from vault.secrets where name = 'push_public') then return; end if;
  perform vault.create_secret(pub, 'push_public'); perform vault.create_secret(priv, 'push_private');
end $$;
revoke all on function public.notify_config(), public.save_push_keys(text, text) from public, anon, authenticated;
grant execute on function public.notify_config(), public.save_push_keys(text, text) to service_role;

-- Does nothing until the vault holds project_url, so a new copy never calls someone else's service.
select cron.schedule('notify', '*/15 * * * *', $$
  select net.http_post(url := u.decrypted_secret || '/functions/v1/notify', timeout_milliseconds := 60000,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', s.decrypted_secret), body := '{}'::jsonb)
  from vault.decrypted_secrets u, vault.decrypted_secrets s where u.name = 'project_url' and s.name = 'cron_secret' $$);
