// Passes a private complaint to HGRM, the grievance system, and lets its sender follow it. Nothing about the complaint is stored or logged here.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { caseFor, checkForm, forSender, placeCode } from '../_shared/grievance.js';

const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`${k} is not set`); return v; };
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const ok = ({ data, error }: any) => { if (error) throw new Error(error.message); return data; };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST' };
const say = (status: number, body: unknown) => Response.json(body, { status, headers: cors });
const no = (status: number, message: string) => say(status, { message });

async function hgrm(path: string, body?: unknown) {
  const r = await fetch(`${env('HGRM_URL').replace(/\/+$/, '')}/api/interop/v1/${path}`, { method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(20_000),
    headers: { authorization: `Bearer ${env('HGRM_KEY')}`, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 404) { await r.body?.cancel(); return null; }
  if (!r.ok) { await r.body?.cancel(); throw new Error(`HGRM answered ${r.status}`); }
  return await r.json();
}
/** Counts tries per sender for one day. The address is scrambled with a secret and dropped the next day. */
async function allowed(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim(), salt = ok(await db.rpc('notify_config')).cron_secret ?? '';
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${ip}`)));
  return ok(await db.rpc('grievance_try', { who: [...d].map((x) => x.toString(16).padStart(2, '0')).join(''), most: 40 })); // Many phones here share one address.
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return no(405, 'Use the form in the tracker.');
  try {
    if (!Deno.env.get('HGRM_URL') || !Deno.env.get('HGRM_KEY')) return no(503, 'The grievance system is not connected yet.');
    if (Number(req.headers.get('content-length') ?? 0) > 30_000) return no(413, 'That is too long.');
    const b = await req.json().catch(() => null), wrong = checkForm(b); if (wrong) return no(400, wrong);
    if (!await allowed(req)) return no(429, 'Too many tries from this connection today. Try again tomorrow, or visit your local grievance committee.');
    if (b.action === 'status') {
      const c = (await hgrm(`cases/${b.reference}`))?.data;
      return c && c.external_ref === b.code ? say(200, forSender(c)) : no(404, 'No complaint matches that case number and code.');
    }
    const project = b.project_id ? ok(await db.from('projects').select('id,title,area_id,place').eq('id', b.project_id).maybeSingle()) : null;
    const areaId = project?.area_id ?? b.area_id, area = areaId ? ok(await db.from('areas').select('name').eq('id', areaId).maybeSingle()) : null;
    const district = area ? placeCode((await hgrm('reference'))?.districts ?? [], area.name) : undefined;
    const c = (await hgrm('cases', caseFor(b, { project, area, district })))?.data; if (!c?.reference) throw new Error('HGRM did not return a case number');
    return say(200, forSender(c));
  } catch (e: any) { console.error('grievance failed', e.message); return no(502, 'The grievance system did not answer. Your complaint was not confirmed. Try again in a few minutes.'); }
});
