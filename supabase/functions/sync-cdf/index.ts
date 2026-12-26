// Runs on a schedule. Copies public project information from the government's constituency fund dashboard.
// A run reads either the whole list (once a day) or a few project pages, slowly, so it stays a light visitor.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { detailUrl, listPage, listUrl, pageData, toContract, toProject } from '../_shared/cdf.js';

const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`${k} is not set`); return v; };
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const PAUSE = 500, PAGES = 60, BUDGET = 100_000;
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ok = ({ data, error }: any) => { if (error) throw new Error(error.message); return data; };
const get = (url: string) => fetch(url, { headers: { accept: 'text/html' }, signal: AbortSignal.timeout(20_000) });
const read = async (url: string) => { // The dashboard's address often fails to look up for a few seconds.
  const r = await get(url).catch(() => nap(4000).then(() => get(url))).catch(() => nap(12000).then(() => get(url)));
  if (!r.ok) { await r.body?.cancel(); throw Object.assign(new Error(`${url} answered ${r.status}`), { status: r.status }); }
  return pageData(await r.text());
};
async function same(a: string, b: string) {
  const d = await Promise.all([a, b].map(async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))));
  return d[0].reduce((t, x, i) => t | (x ^ d[1][i]), 0) === 0;
}
async function known() {
  const out: any[] = [];
  for (;;) { const page = ok(await db.from('projects').select('*').not('source_id', 'is', null).order('id').range(out.length, out.length + 999)); out.push(...page); if (page.length < 1000) return out; }
}

async function syncList() {
  const rows = new Map<string, any>(), areas = ok(await db.from('areas').select('*')); let last = 1, total = 0, skipped = 0;
  for (let n = 1; n <= last && n <= 400; n++) {
    const p = listPage(await read(listUrl(n))); ({ last, total } = p);
    for (const x of p.rows) try { rows.set(x.slug, toProject(x, areas)); } catch (e: any) { skipped++; console.error('skipped', x.slug, e.message); }
    await nap(PAUSE);
  }
  const have = new Map((await known()).map((p) => [p.source_id, p]));
  if (rows.size < have.size / 2) throw new Error(`The list held ${rows.size} projects but the tracker has ${have.size}. Nothing was changed.`);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Blantyre' }).format(new Date()), add: any[] = []; let changed = 0;
  for (const [id, row] of rows) {
    const old = have.get(id); if (!old) { add.push(row); continue; }
    const diff = Object.fromEntries(Object.entries(row).filter(([k, v]) => k !== 'approved_amount' && old[k] !== v)); // An editor may have added the approved amount.
    if (!Object.keys(diff).length) continue;
    if ('progress' in diff) diff.progress_date = today;
    ok(await db.from('projects').update(diff).eq('source_id', id)); changed++;
  }
  if (add.length) ok(await db.from('projects').upsert(add, { onConflict: 'source_id', ignoreDuplicates: true }));
  ok(await db.rpc('cdf_seen', { ids: ['list'] }));
  return { list: rows.size, total, added: add.length, changed, skipped, gone: [...have.keys()].filter((id) => !rows.has(id)).length };
}
async function syncPages(ids: string[], until: number) {
  let checked = 0, contracts = 0; const have = new Map((await known()).map((p) => [p.source_id, p]));
  for (const id of ids) {
    if (Date.now() > until) break;
    let c = null; try { c = toContract(await read(detailUrl(id))); } catch (e: any) { if (e.status !== 404) throw e; }
    const old = have.get(id);
    if (c && old && (Number(old.contract_amount) !== c.contract_amount || old.contractor !== c.contractor)) { ok(await db.from('projects').update(c).eq('source_id', id)); contracts++; }
    ok(await db.rpc('cdf_seen', { ids: [id] })); checked++; await nap(PAUSE);
  }
  return { checked, contracts };
}

Deno.serve(async (req) => {
  try {
    const c = ok(await db.rpc('notify_config'));
    if (!c.cron_secret || !await same(req.headers.get('x-cron-secret') ?? '', c.cron_secret)) return new Response('Not allowed', { status: 401 });
    const due = ok(await db.rpc('cdf_due', { n: PAGES })), done = due.list ? await syncList() : await syncPages(due.pages, Date.now() + BUDGET);
    console.log(JSON.stringify(done)); return Response.json(done);
  } catch (e: any) { console.error('sync-cdf failed', e.message); return new Response('Failed. See the function log.', { status: 500 }); }
});
