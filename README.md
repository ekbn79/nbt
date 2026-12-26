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

## Live copy

https://ekbn79.github.io/nbt/ is served from the `gh-pages` branch: the `app` folder plus a filled-in `js/config.js`. To update it, copy the changed `app` files onto that branch and keep its `config.js`.

## Links to other systems

- **Constituency fund projects.** `sync-cdf` reads the government's public [fund dashboard](https://cdf.local.gov.mw/projects): the list once a day, then up to 60 project pages every half hour until each has been read, and again every two weeks. It keeps the title, place, dates, progress, contractor and contract amount. It never keeps the budgets the dashboard marks as not public, or anyone's contact details. Changes go on the public record. A run that finds less than half the known projects changes nothing.
- **Private complaints.** `grievance` passes the complaint form to [HGRM](https://github.com/ekbn79/hgrm) and lets the sender follow it with their case number and secret code. The tracker keeps no copy. To turn it on:
  1. In HGRM, open Administration, API clients. Create a client with system `NBT` and the scopes `cases:read` and `cases:write`.
  2. Run `supabase secrets set HGRM_URL=https://<your HGRM> HGRM_KEY=<the key>`.
  3. Set `grievances: true` in `app/js/config.js`.
- **CDF-MIS** holds invented test data, so nothing is read from it.

## Set up another copy

1. Create a Supabase project of its own. Link it with `supabase link`, then run `supabase db push` and load `supabase/seed.sql`.
2. Tell it its own addresses:
   ```sql
   select vault.create_secret('https://<project>.supabase.co', 'project_url');
   select vault.create_secret('https://<where the app is hosted>/', 'site_url');
   ```
3. Run `supabase functions deploy notify sync-cdf grievance --no-verify-jwt`. `notify` and `sync-cdf` check their own secret. `notify` runs every 15 minutes and makes its notification keys on the first run.
4. Read the public key with `select decrypted_secret from vault.decrypted_secrets where name = 'push_public';`.
5. Put the project address, publishable key and that public key in `app/js/config.js`. Host the `app` folder on any https site.
6. Create your account in the app, then make it the first administrator:
   ```sql
   update profiles set role = 'admin' where user_id = (select id from auth.users where email = '<your email>');
   ```

After changing `app/js/rules.js`, copy it to `supabase/functions/_shared/rules.js`. A test checks that they match.
