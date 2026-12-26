-- National Budget Tracker: tables, access rules and the tamper-evident record.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to anon, authenticated;

create or replace function app.new_id() returns text language sql volatile as $$ select replace(gen_random_uuid()::text, '-', '') $$;
grant execute on function app.new_id() to authenticated;

-- ---------- Published reference data ----------
create table settings (
  id text primary key default 'main' check (id = 'main'),
  country text not null, currency text not null default 'K',
  fiscal_year text not null, year_start date not null, year_end date not null check (year_end > year_start),
  question_days int not null default 21 check (question_days between 1 and 180),
  confirmations_needed int not null default 3 check (confirmations_needed between 1 and 50)
);
create table areas (
  id text primary key default app.new_id(), name text not null, region text not null,
  kind text not null default 'district' check (kind in ('district','city','municipal','town')),
  sample boolean not null default false
);
create table institutions (
  id text primary key default app.new_id(), name text not null,
  kind text not null check (kind in ('ministry','council','agency','donor','contractor','community')),
  sample boolean not null default false
);
create table positions (
  id text primary key default app.new_id(), title text not null,
  kind text not null check (kind in ('government','elected','community')),
  institution_id text references institutions, area_id text references areas,
  holder text, holder_since date, sample boolean not null default false
);
create index on positions (area_id);
create table fiscal (
  id text primary key default app.new_id(), year text not null, line text not null,
  kind text not null check (kind in ('approved','revised','outturn','projection')),
  amount numeric not null, source text not null, source_url text not null check (source_url like 'https://%'),
  unique (year, line, kind)
);
create table council_budgets (
  id text primary key default app.new_id(), area_id text not null references areas, year text not null,
  salaries numeric not null check (salaries >= 0), running numeric not null check (running >= 0),
  development numeric not null check (development >= 0),
  source text not null, source_url text not null check (source_url like 'https://%'),
  unique (area_id, year)
);
create table releases (
  id text primary key default app.new_id(), fund text not null, year text not null, on_date date not null,
  amount numeric not null check (amount >= 0), source text not null, source_url text not null check (source_url like 'https://%'),
  unique (fund, on_date)
);
create table indicators (
  id text primary key default app.new_id(), name text not null, unit text not null,
  better text not null check (better in ('up','down')), pillar text not null,
  target numeric, target_year int, target_source text, position_id text references positions, sample boolean not null default false
);
create table readings (
  id text primary key default app.new_id(), indicator_id text not null references indicators,
  year int not null, value numeric not null, source text not null, unique (indicator_id, year)
);

-- ---------- Projects and money ----------
create table projects (
  id text primary key default app.new_id(), title text not null, description text not null default '',
  sector text not null, area_id text references areas,
  funding text not null check (funding in ('government','donor','mixed')), donor_id text references institutions,
  implementer_id text references institutions, position_id text references positions,
  approved_amount numeric not null check (approved_amount >= 0),
  approval_ref text not null, approval_url text check (approval_url like 'https://%'), approval_date date,
  start_date date, end_date date, status text not null default 'active' check (status in ('planned','active','stopped','completed')),
  progress int check (progress between 0 and 100), progress_date date, sample boolean not null default false,
  check (end_date is null or start_date is null or end_date >= start_date),
  check (funding = 'government' or donor_id is not null)
);
create index on projects (area_id); create index on projects (position_id);
create table money (
  id text primary key default app.new_id(), project_id text not null references projects,
  kind text not null check (kind in ('release','spend','budget_change')), amount numeric not null check (amount <> 0),
  on_date date not null, ref text not null default '', url text check (url like 'https://%'), created_at timestamptz not null default now()
);
create index on money (project_id);
create table milestones (
  id text primary key default app.new_id(), project_id text not null references projects, title text not null,
  due_date date not null, done_date date, position_id text references positions, evidence text not null default ''
);
create index on milestones (project_id);
create table commitments (
  id text primary key default app.new_id(), position_id text not null references positions, project_id text references projects,
  body text not null, made_on date not null, due_date date not null, source text not null, kept_on date, evidence text not null default ''
);
create index on commitments (position_id);

-- ---------- People who use the tracker ----------
create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null default 'citizen' check (role in ('citizen','monitor','official','editor','admin')),
  position_id text references positions, prefs jsonb not null default '{}',
  check (role <> 'official' or position_id is not null)
);
create table follows (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('project','area','position','indicator')), ref_id text not null,
  primary key (user_id, kind, ref_id)
);
create table push_subs (
  endpoint text primary key check (endpoint ~ '^https://([a-z0-9.-]+\.)?(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'),
  user_id uuid not null default auth.uid() references auth.users on delete cascade, p256dh text not null, auth text not null
);
create index on push_subs (user_id);
create table notifications (
  id text primary key default app.new_id(), user_id uuid not null references auth.users on delete cascade,
  key text not null, title text not null, body text not null, link text not null, level text not null,
  created_at timestamptz not null default now(), read_at timestamptz, unique (user_id, key)
);

-- ---------- Community evidence and questions ----------
create table reports (
  id text primary key default app.new_id(), project_id text not null references projects,
  body text not null check (length(body) between 10 and 2000), percent int check (percent between 0 and 100),
  concern boolean not null default false, visited_on date not null, photo text,
  status text not null default 'pending' check (status in ('pending','published','rejected')), note text not null default '',
  agree int not null default 0, disagree int not null default 0, reply text not null default '', replied_on date,
  created_at timestamptz not null default now(), check (status <> 'rejected' or length(note) >= 5)
);
create index on reports (project_id);
create table questions (
  id text primary key default app.new_id(), position_id text not null references positions, project_id text references projects,
  body text not null check (length(body) between 10 and 1000), asked_on date not null default current_date, due_date date,
  status text not null default 'pending' check (status in ('pending','published','rejected')), note text not null default '',
  answer text not null default '', answered_on date, check (status <> 'rejected' or length(note) >= 5)
);
create index on questions (position_id);
-- Who wrote what lives apart from the public tables, and nobody can read it through the API.
create table authors (
  item text not null check (item in ('reports','questions')), item_id text not null,
  user_id uuid not null references auth.users on delete cascade, created_at timestamptz not null default now(), primary key (item, item_id)
);
create index on authors (user_id, created_at);
create table confirmations (
  report_id text not null references reports, user_id uuid not null references auth.users on delete cascade,
  agrees boolean not null, primary key (report_id, user_id)
);

-- ---------- The record: each entry carries the fingerprint of the one before ----------
create table record (seq bigint primary key, body text not null, prev text not null, hash text not null unique);

create or replace function app.my_role() returns text language sql stable security definer set search_path = '' as
$$ select coalesce((select role from public.profiles where user_id = auth.uid()), 'visitor') $$;
create or replace function app.my_position() returns text language sql stable security definer set search_path = '' as
$$ select position_id from public.profiles where user_id = auth.uid() and role = 'official' $$;
create or replace function app.is_editor() returns boolean language sql stable set search_path = '' as
$$ select app.my_role() in ('editor','admin') $$;
create or replace function app.is_mine(what text, ref text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.authors where item = what and item_id = ref and user_id = auth.uid()) $$;
grant execute on function app.my_role(), app.my_position(), app.is_editor(), app.is_mine(text, text) to anon, authenticated;

create or replace function app.write_record() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end); last record; b text; p text;
begin
  -- Unreviewed text is never published: the record holds its fingerprint, so hiding or altering it later still shows.
  if tg_table_name = 'reports' then
    r := jsonb_build_object('id', r->'id', 'project_id', r->'project_id', 'status', r->'status', 'note', r->'note', 'agree', r->'agree', 'disagree', r->'disagree',
      'text_sha256', encode(sha256(convert_to(r->>'body', 'UTF8')), 'hex'), 'reply_sha256', encode(sha256(convert_to(r->>'reply', 'UTF8')), 'hex'));
  elsif tg_table_name = 'questions' then
    r := jsonb_build_object('id', r->'id', 'position_id', r->'position_id', 'status', r->'status', 'note', r->'note', 'due_date', r->'due_date', 'answered_on', r->'answered_on',
      'text_sha256', encode(sha256(convert_to(r->>'body', 'UTF8')), 'hex'), 'answer_sha256', encode(sha256(convert_to(r->>'answer', 'UTF8')), 'hex'));
  end if;
  perform pg_advisory_xact_lock(720063);
  select seq, hash into last from public.record order by seq desc limit 1;
  p := coalesce(last.hash, '');
  b := jsonb_build_object('at', to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'by', case when auth.uid() is null then 'system' else app.my_role() end, 'did', lower(tg_op), 'table', tg_table_name, 'row', r)::text;
  insert into public.record values (coalesce(last.seq, 0) + 1, b, p, encode(sha256(convert_to(p || E'\n' || b, 'UTF8')), 'hex'));
  return null;
end $$;
create or replace function app.refuse_change() returns trigger language plpgsql as
$$ begin raise exception '% entries cannot be changed or removed. Add a correcting entry instead.', tg_table_name using errcode = 'P0001'; end $$;

create trigger no_change before update or delete on record for each row execute function app.refuse_change();
create trigger no_truncate before truncate on record execute function app.refuse_change();
create trigger no_change before update or delete on money for each row execute function app.refuse_change();
create trigger no_truncate before truncate on money execute function app.refuse_change();

do $$ declare t text; begin
  foreach t in array array['settings','areas','institutions','positions','fiscal','council_budgets','releases','indicators','readings','projects','money','milestones','commitments','reports','questions'] loop
    execute format('create trigger to_record after insert or update or delete on %I for each row execute function app.write_record()', t);
  end loop;
end $$;

-- ---------- Row access ----------
do $$ declare t text; begin
  foreach t in array array['settings','areas','institutions','positions','fiscal','council_budgets','releases','indicators','readings','projects','money','milestones','commitments'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to anon, authenticated', t);
    execute format('grant insert, update on %I to authenticated', t);
    execute format('create policy read_all on %I for select using (true)', t);
    execute format('create policy editors_add on %I for insert to authenticated with check ((select app.is_editor()))', t);
    execute format('create policy editors_change on %I for update to authenticated using ((select app.is_editor())) with check ((select app.is_editor()))', t);
  end loop;
  foreach t in array array['reports','questions','authors','confirmations','record','profiles','follows','push_subs','notifications'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;
revoke update on money from authenticated;

grant select on record, reports, questions to anon, authenticated;
create policy read_all on record for select using (true);
create policy read_published on reports for select using (status = 'published' or (select app.is_editor()) or app.is_mine('reports', id));
create policy read_published on questions for select using (status = 'published' or (select app.is_editor()) or app.is_mine('questions', id));

grant select on profiles to authenticated; grant update (prefs) on profiles to authenticated;
create policy own on profiles for select to authenticated using (user_id = (select auth.uid()) or (select app.my_role()) = 'admin');
create policy own_prefs on profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, delete on follows, push_subs to authenticated;
create policy own on follows for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on push_subs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select on notifications to authenticated; grant update (read_at) on notifications to authenticated;
create policy own on notifications for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function app.on_signup() returns trigger language plpgsql security definer set search_path = '' as
$$ begin insert into public.profiles (user_id) values (new.id); return new; end $$;
create trigger tracker_signup after insert on auth.users for each row execute function app.on_signup();

-- ---------- Actions ----------
create or replace function app.need_user(what text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from public.authors where user_id = auth.uid() and item = what and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You have sent 10 today. Try again tomorrow.' using errcode = 'P0001'; end if;
end $$;

create or replace function submit_report(project text, body text, percent int, concern boolean, visited_on date, photo text) returns text
language plpgsql security definer set search_path = '' as $$
declare new_id text;
begin
  perform app.need_user('reports');
  if visited_on > current_date + 1 then raise exception 'The visit date is in the future.' using errcode = 'P0001'; end if;
  if photo is not null and photo !~ '^[0-9a-f-]{36}\.jpg$' then raise exception 'That photo name is not valid.' using errcode = 'P0001'; end if;
  insert into public.reports (project_id, body, percent, concern, visited_on, photo) values (project, trim(submit_report.body), submit_report.percent, coalesce(submit_report.concern, false), submit_report.visited_on, submit_report.photo) returning id into new_id;
  insert into public.authors (item, item_id, user_id) values ('reports', new_id, auth.uid());
  return new_id;
end $$;

create or replace function ask_question(pos text, project text, body text) returns text
language plpgsql security definer set search_path = '' as $$
declare new_id text;
begin
  perform app.need_user('questions');
  insert into public.questions (position_id, project_id, body) values (pos, project, trim(ask_question.body)) returning id into new_id;
  insert into public.authors (item, item_id, user_id) values ('questions', new_id, auth.uid());
  return new_id;
end $$;

create or replace function confirm_report(report text, agrees boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if app.my_role() <> 'monitor' then raise exception 'Only community monitors can confirm reports.' using errcode = '42501'; end if;
  if app.is_mine('reports', report) then raise exception 'You cannot confirm your own report.' using errcode = '42501'; end if;
  perform 1 from public.reports where id = report and status = 'published' for update;
  if not found then raise exception 'That report is not published.' using errcode = 'P0001'; end if;
  insert into public.confirmations values (report, auth.uid(), confirm_report.agrees)
    on conflict (report_id, user_id) do update set agrees = excluded.agrees;
  update public.reports r set agree = (select count(*) from public.confirmations c where c.report_id = r.id and c.agrees),
    disagree = (select count(*) from public.confirmations c where c.report_id = r.id and not c.agrees) where r.id = report;
end $$;

create or replace function moderate(item text, item_id text, decision text, reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_editor() then raise exception 'Only editors can review.' using errcode = '42501'; end if;
  if decision not in ('published','rejected') then raise exception 'Choose publish or reject.' using errcode = 'P0001'; end if;
  if decision = 'rejected' and length(coalesce(trim(reason), '')) < 5 then raise exception 'Give a reason. It goes on the public record.' using errcode = 'P0001'; end if;
  if item = 'reports' then
    update public.reports set status = decision, note = coalesce(trim(reason), '') where id = item_id;
  elsif item = 'questions' then
    update public.questions set status = decision, note = coalesce(trim(reason), ''),
      due_date = case when decision = 'published' then coalesce(due_date, current_date + (select question_days from public.settings)) end where id = item_id;
  else raise exception 'Unknown item.' using errcode = 'P0001'; end if;
  if not found then raise exception 'Not found.' using errcode = 'P0001'; end if;
end $$;

create or replace function answer_question(question text, answer text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(trim(coalesce(answer_question.answer, ''))) < 5 then raise exception 'Write an answer first.' using errcode = 'P0001'; end if;
  update public.questions q set answer = trim(answer_question.answer), answered_on = current_date
    where q.id = question and q.status = 'published' and q.answered_on is null and q.position_id = app.my_position();
  if not found then raise exception 'Only the office asked can answer, and only once.' using errcode = '42501'; end if;
end $$;

create or replace function reply_report(report text, reply text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(trim(coalesce(reply_report.reply, ''))) < 5 then raise exception 'Write a reply first.' using errcode = 'P0001'; end if;
  update public.reports r set reply = trim(reply_report.reply), replied_on = current_date
    where r.id = report and r.status = 'published' and r.replied_on is null
      and exists (select 1 from public.projects p where p.id = r.project_id and p.position_id = app.my_position());
  if not found then raise exception 'Only the responsible office can reply, and only once.' using errcode = '42501'; end if;
end $$;

create or replace function set_progress(project text, percent int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.projects p set progress = percent, progress_date = current_date
    where p.id = project and (app.is_editor() or p.position_id = app.my_position());
  if not found then raise exception 'Only the responsible office can update progress.' using errcode = '42501'; end if;
end $$;

create or replace function complete_milestone(milestone text, evidence text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(trim(coalesce(complete_milestone.evidence, ''))) < 5 then raise exception 'Say what proves it was delivered.' using errcode = 'P0001'; end if;
  update public.milestones m set done_date = current_date, evidence = trim(complete_milestone.evidence)
    where m.id = milestone and m.done_date is null and (app.is_editor() or m.position_id = app.my_position());
  if not found then raise exception 'Only the responsible office can mark this delivered.' using errcode = '42501'; end if;
end $$;

create or replace function set_role(email text, new_role text, pos text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  if app.my_role() <> 'admin' then raise exception 'Only an administrator can change roles.' using errcode = '42501'; end if;
  select id into u from auth.users a where lower(a.email) = lower(trim(set_role.email));
  if u is null then raise exception 'No account uses that email yet.' using errcode = 'P0001'; end if;
  if u = auth.uid() then raise exception 'You cannot change your own role.' using errcode = 'P0001'; end if;
  update public.profiles set role = new_role, position_id = case when new_role = 'official' then nullif(pos, '') end where user_id = u;
end $$;

do $$ declare f text; begin
  foreach f in array array['submit_report(text,text,int,boolean,date,text)','ask_question(text,text,text)','confirm_report(text,boolean)','moderate(text,text,text,text)',
    'answer_question(text,text)','reply_report(text,text)','set_progress(text,int)','complete_milestone(text,text)','set_role(text,text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
revoke all on function app.need_user(text), app.write_record(), app.refuse_change(), app.on_signup() from public;

-- ---------- Photos: names are random, so they say nothing about who took them ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('report-photos', 'report-photos', true, 1500000, array['image/jpeg']) on conflict do nothing;
create policy report_photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and name ~ '^[0-9a-f-]{36}\.jpg$');
