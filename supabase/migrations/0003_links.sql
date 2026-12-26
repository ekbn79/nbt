-- Links to two other systems: the government's constituency fund dashboard (projects come in),
-- and the Harmonised Grievance Redress Mechanism, HGRM (private complaints go out).

-- ---------- Projects from the fund dashboard ----------
-- It publishes contracts, not approved budgets, so an approved amount can now be missing.
alter table projects alter column approved_amount drop not null;
alter table projects add column source_id text unique, add column place text not null default '',
  add column contract_amount numeric check (contract_amount > 0), add column contractor text;
alter table projects add constraint amount_or_source check (approved_amount is not null or source_id is not null);

-- When each project's own page was last read. Kept apart so that looking does not write to the public record.
create table app.cdf_checked (source_id text primary key, at timestamptz not null default now());

create or replace function public.cdf_due(n int) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'list', coalesce((select at < now() - interval '20 hours' from app.cdf_checked where source_id = 'list'), true),
    'pages', coalesce((select jsonb_agg(source_id) from (
      select p.source_id from public.projects p left join app.cdf_checked c using (source_id)
      where p.source_id is not null and (c.at is null or c.at < now() - interval '14 days') order by c.at nulls first, p.source_id limit n) x), '[]')) $$;
create or replace function public.cdf_seen(ids text[]) returns void language sql security definer set search_path = '' as
$$ insert into app.cdf_checked (source_id) select distinct unnest(ids) on conflict (source_id) do update set at = now() $$;

-- ---------- Private complaints ----------
-- The complaint itself is never stored here. This only counts how many were tried, against a scrambled address, for one day.
create table app.grievance_tries (day date not null, who text not null, n int not null default 1, primary key (day, who));
create or replace function public.grievance_try(who text, most int) returns boolean language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  delete from app.grievance_tries where day < current_date;
  insert into app.grievance_tries as t (day, who) values (current_date, grievance_try.who) on conflict on constraint grievance_tries_pkey do update set n = t.n + 1 returning n into c;
  return c <= most;
end $$;

revoke all on app.cdf_checked, app.grievance_tries from public, anon, authenticated;
revoke all on function public.cdf_due(int), public.cdf_seen(text[]), public.grievance_try(text, int) from public, anon, authenticated;
grant execute on function public.cdf_due(int), public.cdf_seen(text[]), public.grievance_try(text, int) to service_role;

-- Each run does a little: the project list once a day, otherwise some project pages. Nothing is sent when nothing is due.
-- It runs from us-east-1 because looking up the dashboard's address failed every time from eu-west-1 and only sometimes from there.
select cron.schedule('sync-cdf', '7,37 * * * *', $$
  select net.http_post(url := u.decrypted_secret || '/functions/v1/sync-cdf', timeout_milliseconds := 140000,
    headers := jsonb_build_object('content-type', 'application/json', 'x-region', 'us-east-1', 'x-cron-secret', s.decrypted_secret), body := '{}'::jsonb)
  from vault.decrypted_secrets u, vault.decrypted_secrets s where u.name = 'project_url' and s.name = 'cron_secret' $$);
