# National Budget Tracker, Malawi

A community-led tracker of approved projects, budgets, donor funding and national goals. It shows what was approved, released, spent and seen on the ground, and which office is responsible. One app serves computers and phones. On a phone it installs to the home screen, works without a connection and shows notifications.

## What is in it

- **Dashboards and forecasts:** national budget since 2022/23, constituency fund release pace, 36 council budgets, six national goals to 2030, and what-if sliders.
- **Projects:** approved, released and spent money, milestones, the office's progress figure beside confirmed community visits.
- **Responsibility:** each office's milestones, answers to public questions and promises kept.
- **Alerts:** late work, unexplained money, unanswered questions, confirmed community reports and goals off track.
- **Public record:** every change is chained to the one before it, so altering history shows.

## Data

`app/js/malawi.js` holds published figures with their sources. `app/js/sample.js` holds an invented district, Chitsanzo, which shows the community side. The live database gets the published figures only.

## Roles

| Role | Can do |
|---|---|
| Visitor | Read everything published |
| Citizen | Follow, report, ask questions |
| Community monitor | Confirm or dispute other people's reports |
| Office holder | Answer questions, reply to reports, update their own projects |
| Editor | Review reports and questions, add projects, payments and readings |
| Administrator | All an editor can, plus give people roles |

Reporters' names are never shown to editors, office holders or the public in the app. Whoever runs the database can still look them up.

## Run it

```
cd app && python3 -m http.server 8080     # open http://localhost:8080
npm test                                  # checks, totals and forecasts
```

With `app/js/config.js` empty, it uses the built-in data and keeps changes in that browser.

## Go live

1. Create a Supabase project of its own. Link it with `supabase link`, then run `supabase db push` and load `supabase/seed.sql`.
2. Make notification keys with `npx web-push generate-vapid-keys`.
3. Set the function secrets `CRON_SECRET`, `VAPID_SUBJECT` (an https or mailto address), `VAPID_PUBLIC` and `VAPID_PRIVATE`. Then run `supabase functions deploy notify --no-verify-jwt`.
4. Turn on the `pg_cron` and `pg_net` extensions and schedule it every 15 minutes:
   ```sql
   select vault.create_secret('<CRON_SECRET>', 'cron_secret');
   select cron.schedule('notify', '*/15 * * * *', $$ select net.http_post(
     url := 'https://<project>.supabase.co/functions/v1/notify', timeout_milliseconds := 60000,
     headers := jsonb_build_object('x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))) $$);
   ```
5. Put the project address, publishable key and `VAPID_PUBLIC` in `app/js/config.js`. Host the `app` folder on any https site.
6. Create your account in the app, then make it the first administrator:
   ```sql
   update profiles set role = 'admin' where user_id = (select id from auth.users where email = '<your email>');
   ```

After changing `app/js/rules.js`, copy it to `supabase/functions/_shared/rules.js`. A test checks that they match.
