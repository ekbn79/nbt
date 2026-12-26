// Runs on a schedule. Works out today's alerts, stores the new ones for each person, and sends them to their devices.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { allAlerts, wants } from '../_shared/rules.js';

const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`${k} is not set`); return v; };
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const TABLES = ['areas', 'positions', 'council_budgets', 'releases', 'indicators', 'readings', 'projects', 'money', 'milestones', 'commitments', 'reports', 'questions'];

async function all(table: string, order: string) {
  const out: any[] = [];
  for (;;) {
    const { data, error } = await db.from(table).select('*').order(order).range(out.length, out.length + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...data); if (data.length < 1000) return out;
  }
}
async function same(a: string, b: string) {
  const d = await Promise.all([a, b].map(async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))));
  return d[0].reduce((t, x, i) => t | (x ^ d[1][i]), 0) === 0;
}

Deno.serve(async (req) => {
  try {
    const config = async () => { const { data, error } = await db.rpc('notify_config'); if (error) throw new Error(`config: ${error.message}`); return data; };
    let c = await config();
    if (!c.cron_secret || !await same(req.headers.get('x-cron-secret') ?? '', c.cron_secret)) return new Response('Not allowed', { status: 401 });
    if (!c.push_public) { // First run: make this tracker's own notification keys.
      const k = webpush.generateVAPIDKeys(), { error } = await db.rpc('save_push_keys', { pub: k.publicKey, priv: k.privateKey });
      if (error) throw new Error(`keys: ${error.message}`); c = await config();
    }
    webpush.setVapidDetails(c.site_url, c.push_public, c.push_private);
    const rows = await Promise.all(TABLES.map((t) => all(t, 'id')));
    const { data: settings, error } = await db.from('settings').select('*').single(); if (error) throw error;
    const D: any = { settings, ...Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])) };
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Blantyre' }).format(new Date());
    const alerts = allAlerts(D, today), [people, follows, subs] = await Promise.all([all('profiles', 'user_id'), all('follows', 'user_id'), all('push_subs', 'endpoint')]);
    let stored = 0, sent = 0, failed = 0;
    for (const p of people) {
      const mine = alerts.filter((a: any) => wants(a, follows.filter((f) => f.user_id === p.user_id), p.prefs));
      if (!mine.length) continue;
      // The unique key on (user_id, key) is what stops an alert being sent twice, even if two runs overlap.
      const { data: fresh, error } = await db.from('notifications').upsert(mine.map((a: any) => ({ user_id: p.user_id, key: a.key, title: a.title, body: a.body, link: a.link, level: a.level })), { onConflict: 'user_id,key', ignoreDuplicates: true }).select();
      if (error) throw new Error(`notifications: ${error.message}`);
      stored += fresh.length; if (!fresh.length) continue;
      const n = fresh.length, first = fresh[0], msg = n <= 3 ? fresh : [{ key: `many:${today}`, title: `${n} new alerts`, body: `${first.title}, and ${n - 1} more.`, link: 'alerts' }];
      for (const s of subs.filter((s) => s.user_id === p.user_id)) for (const m of msg) {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ key: m.key, title: m.title, body: m.body.slice(0, 300), link: m.link }), { TTL: 86400, timeout: 10000 }); sent++; }
        catch (e: any) { failed++; if (e.statusCode === 404 || e.statusCode === 410) { await db.from('push_subs').delete().eq('endpoint', s.endpoint); break; } console.error('push failed', e.statusCode ?? e.message); }
      }
    }
    console.log(JSON.stringify({ alerts: alerts.length, people: people.length, stored, sent, failed }));
    return Response.json({ alerts: alerts.length, stored, sent, failed });
  } catch (e: any) { console.error('notify failed', e.message); return new Response('Failed. See the function log.', { status: 500 }); }
});
