// One interface over two back ends: built-in data kept in this browser, or a live Supabase project.
import { config } from './config.js';
import * as real from './malawi.js';
import { sampleData } from './sample.js';
import { localToday, addDays, sha256, find } from './rules.js';

export const TABLES = ['settings', 'areas', 'institutions', 'positions', 'fiscal', 'council_budgets', 'releases', 'indicators', 'readings', 'projects', 'money', 'milestones', 'commitments', 'reports', 'questions'];
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { /* storage is off */ } } };
export { ls };
const newId = () => crypto.randomUUID().replaceAll('-', '');
const fail = m => { throw new Error(m); };

// ---------- Built-in data ----------
function demoStore() {
  let D, me = ls.get('nbt.me', { role: 'citizen', follows: [{ kind: 'area', ref_id: 'chitsanzo' }], prefs: {}, read: [], mine: [], confirmed: [] });
  const today = localToday, saveMe = () => ls.set('nbt.me', me), pos = () => me.role === 'official' ? me.position_id : null, editor = () => me.role === 'editor';
  const edits = ls.get('nbt.edits', []); // [table, row]
  const put = (t, row) => { const rows = D[t], i = rows.findIndex(r => r.id === row.id); if (i < 0) rows.push(row); else rows[i] = row; };
  let chain = Promise.resolve();
  const log = (t, row, did, who) => chain = chain.then(async () => {
    const r = { ...row };
    if (t === 'reports' || t === 'questions') { r.text_sha256 = await sha256(r.body); delete r.body; delete r.photo; }
    const prev = D.record.at(-1)?.hash || '', body = JSON.stringify({ at: new Date().toISOString().slice(0, 19) + 'Z', by: who || me.role, did, table: t, row: r });
    D.record.push({ seq: D.record.length + 1, body, prev, hash: await sha256(prev + '\n' + body) });
  });
  const save = async (t, row, did = 'update') => { put(t, row); const i = edits.findIndex(e => e[0] === t && e[1].id === row.id); if (i >= 0) edits.splice(i, 1); edits.push([t, row]); const ok = ls.set('nbt.edits', edits); await log(t, row, did); if (!ok) fail('This browser is not keeping changes, so this will be gone when you close the page.'); };
  const change = (t, id, patch) => save(t, { ...find(D[t], id), ...patch });
  return {
    live: false,
    async load() {
      const s = sampleData(today()); D = { record: [] };
      for (const t of TABLES) D[t] = t === 'settings' ? { ...real.settings } : [...(s[t] || []), ...(real[t] || [])].map(r => ({ ...r }));
      for (const [t, row] of edits) if (t === 'settings') D.settings = row; else put(t, row);
      for (const t of ['projects', 'money', 'milestones', 'questions']) for (const r of D[t]) log(t, r, 'insert', 'system');
      await chain; return D;
    },
    me: () => ({ ...me, signedIn: true, email: null, position_id: pos() }),
    async become(role, position_id) { me = { ...me, role, position_id }; saveMe(); },
    async reset() { ls.del('nbt.edits'); ls.del('nbt.me'); },
    async toggleFollow(kind, ref_id) { const i = me.follows.findIndex(f => f.kind === kind && f.ref_id === ref_id); if (i < 0) me.follows.push({ kind, ref_id }); else me.follows.splice(i, 1); saveMe(); },
    async setPrefs(prefs) { me.prefs = prefs; saveMe(); },
    async markRead(keys) { me.read = [...new Set([...me.read, ...keys])].slice(-1000); saveMe(); },
    async submitReport(r, photo) { const id = newId(); me.mine.push(id); saveMe(); await save('reports', { id, ...r, photo: photo || null, status: 'pending', note: '', agree: 0, disagree: 0, reply: '', replied_on: null, created_at: new Date().toISOString() }, 'insert'); },
    async confirmReport(id, agrees) { if (me.role !== 'monitor') fail('Only community monitors can confirm reports.'); if (me.mine.includes(id)) fail('You cannot confirm your own report.'); if (me.confirmed.includes(id)) fail('You have already checked this report.'); me.confirmed.push(id); saveMe(); const r = find(D.reports, id); await change('reports', id, agrees ? { agree: r.agree + 1 } : { disagree: r.disagree + 1 }); },
    async ask(position_id, project_id, body) { const id = newId(); me.mine.push(id); saveMe(); await save('questions', { id, position_id, project_id: project_id || null, body, asked_on: today(), due_date: null, status: 'pending', note: '', answer: '', answered_on: null }, 'insert'); },
    async answer(id, answer) { const q = find(D.questions, id); if (q.position_id !== pos()) fail('Only the office asked can answer.'); await change('questions', id, { answer, answered_on: today() }); },
    async reply(id, reply) { const r = find(D.reports, id); if (find(D.projects, r.project_id).position_id !== pos()) fail('Only the responsible office can reply.'); await change('reports', id, { reply, replied_on: today() }); },
    async setProgress(id, progress) { if (!editor() && find(D.projects, id).position_id !== pos()) fail('Only the responsible office can update progress.'); await change('projects', id, { progress, progress_date: today() }); },
    async completeMilestone(id, evidence) { const m = find(D.milestones, id); if (!editor() && m.position_id !== pos()) fail('Only the responsible office can mark this delivered.'); await change('milestones', id, { done_date: today(), evidence }); },
    async moderate(t, id, status, note) { if (!editor()) fail('Only editors can review.'); if (status === 'rejected' && note.trim().length < 5) fail('Give a reason. It goes on the public record.'); await change(t, id, { status, note, ...(t === 'questions' && status === 'published' ? { due_date: addDays(today(), D.settings.question_days) } : {}) }); },
    async insert(t, rows) { if (!editor()) fail('Only editors can add records.'); for (const r of rows) await save(t, { id: newId(), ...r }, 'insert'); },
    photoUrl: p => /^data:image\/jpeg;base64,/.test(p) ? p : null,
  };
}

// ---------- Live ----------
function liveStore() {
  let D, me = { signedIn: false, role: 'visitor', follows: [], prefs: {}, read: [] }, session = ls.get('nbt.session', null);
  const errorText = async r => { let b = {}; try { b = await r.json(); } catch { /* not JSON */ } return b.message || b.msg || b.error_description || `The server answered ${r.status}.`; };
  async function auth(path, body, token, method = 'POST') {
    const r = await fetch(`${config.url}/auth/v1/${path}`, { method, headers: { apikey: config.key, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
    if (!r.ok) throw Object.assign(new Error(await errorText(r)), { status: r.status }); return r.status === 204 ? null : r.json();
  }
  const keep = s => { session = s && { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, user: { id: s.user.id, email: s.user.email } }; if (session) ls.set('nbt.session', session); else ls.del('nbt.session'); };
  let refreshing;
  async function token() {
    if (!session) return null;
    if (session.expires_at * 1000 < Date.now() + 60000) {
      refreshing ||= auth('token?grant_type=refresh_token', { refresh_token: session.refresh_token }).then(keep, e => { if (e.status >= 400 && e.status < 500) keep(null); throw e; }).finally(() => { refreshing = null; });
      try { await refreshing; } catch (e) { if (session) throw e; }
    }
    return session?.access_token;
  }
  async function call(path, opt = {}) {
    const t = await token(), r = await fetch(config.url + path, { ...opt, headers: { apikey: config.key, ...(t ? { authorization: `Bearer ${t}` } : {}), ...(opt.body && !opt.raw ? { 'content-type': 'application/json' } : {}), ...opt.headers } });
    if (!r.ok) fail(await errorText(r)); const text = await r.text(); return text ? JSON.parse(text) : null;
  }
  async function all(t, order = 'id', q = '') { const out = []; for (;;) { const page = await call(`/rest/v1/${t}?select=*&order=${order}&limit=1000&offset=${out.length}${q}`); out.push(...page); if (page.length < 1000) return out; } }
  const rpc = (f, a) => call(`/rest/v1/rpc/${f}`, { method: 'POST', body: JSON.stringify(a) });
  const post = (t, rows, q = '', prefer = 'return=minimal') => call(`/rest/v1/${t}${q}`, { method: 'POST', body: JSON.stringify(rows), headers: { prefer } });
  async function loadMe() {
    if (!await token()) { me = { signedIn: false, role: 'visitor', follows: [], prefs: {}, read: [] }; return; }
    const uid = session.user.id;
    const [[p], follows, notes] = await Promise.all([call(`/rest/v1/profiles?user_id=eq.${uid}`), call('/rest/v1/follows?select=kind,ref_id'), call('/rest/v1/notifications?select=key&read_at=not.is.null&order=created_at.desc&limit=1000')]);
    me = { signedIn: true, email: session.user.email, role: p?.role || 'citizen', position_id: p?.position_id, prefs: p?.prefs || {}, follows, read: [...new Set([...notes.map(n => n.key), ...ls.get('nbt.read', [])])] };
  }
  return {
    live: true,
    async load() {
      const got = await Promise.all([...TABLES.map(t => all(t)), loadMe()]);
      D = Object.fromEntries(TABLES.map((t, i) => [t, got[i]])); D.settings = D.settings[0] || fail('The tracker has no settings yet. Run the seed file.');
      ls.set('nbt.cache', D); return D;
    },
    /** Long and seldom read, so it is fetched only when someone opens it. */
    loadRecord: () => all('record', 'seq'),
    grievance: body => call('/functions/v1/grievance', { method: 'POST', body: JSON.stringify(body) }),
    cached: () => ls.get('nbt.cache', null),
    me: () => me,
    async signIn(email, password) { keep(await auth('token?grant_type=password', { email, password })); },
    async signUp(email, password) { const s = await auth('signup', { email, password }); if (s.access_token) { keep(s); return true; } return false; },
    async forgot(email) { await auth(`recover?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { email }); },
    async setPassword(password) { await auth('user', { password }, await token(), 'PUT'); },
    /** Finishes a confirmation or password link from an email. The address carries the sign-in, so it is cleared at once. */
    async openLink(hash) {
      const q = new URLSearchParams(hash.replace(/^#/, ''));
      if (q.get('error_description')) fail(q.get('error_code') === 'otp_expired' ? 'That email link has expired or was already used. Ask for a new one.' : q.get('error_description'));
      const access_token = q.get('access_token'), r = await fetch(`${config.url}/auth/v1/user`, { headers: { apikey: config.key, authorization: `Bearer ${access_token}` } });
      if (!r.ok) fail('That email link has expired. Ask for a new one.');
      keep({ access_token, refresh_token: q.get('refresh_token'), expires_at: Number(q.get('expires_at')) || 0, user: await r.json() }); return q.get('type');
    },
    async signOut() { try { await auth('logout', {}, await token()); } finally { keep(null); ls.del('nbt.read'); } },
    async toggleFollow(kind, ref_id) { if (me.follows.some(f => f.kind === kind && f.ref_id === ref_id)) await call(`/rest/v1/follows?kind=eq.${kind}&ref_id=eq.${encodeURIComponent(ref_id)}`, { method: 'DELETE' }); else await post('follows', { kind, ref_id }); },
    async setPrefs(prefs) { await call(`/rest/v1/profiles?user_id=eq.${session.user.id}`, { method: 'PATCH', body: JSON.stringify({ prefs }) }); },
    async markRead(keys) { ls.set('nbt.read', [...new Set([...ls.get('nbt.read', []), ...keys])].slice(-1000)); me.read = [...new Set([...me.read, ...keys])]; if (me.signedIn) await call('/rest/v1/notifications?read_at=is.null', { method: 'PATCH', body: JSON.stringify({ read_at: new Date().toISOString() }) }); },
    async submitReport(r, photo) {
      let name = null;
      if (photo) { name = crypto.randomUUID() + '.jpg'; await call(`/storage/v1/object/report-photos/${name}`, { method: 'POST', raw: true, body: await (await fetch(photo)).blob(), headers: { 'content-type': 'image/jpeg' } }); }
      await rpc('submit_report', { project: r.project_id, body: r.body, percent: r.percent, concern: r.concern, visited_on: r.visited_on, photo: name });
    },
    confirmReport: (report, agrees) => rpc('confirm_report', { report, agrees }),
    ask: (pos, project, body) => rpc('ask_question', { pos, project: project || null, body }),
    answer: (question, answer) => rpc('answer_question', { question, answer }),
    reply: (report, reply) => rpc('reply_report', { report, reply }),
    setProgress: (project, percent) => rpc('set_progress', { project, percent }),
    completeMilestone: (milestone, evidence) => rpc('complete_milestone', { milestone, evidence }),
    moderate: (item, item_id, decision, reason) => rpc('moderate', { item, item_id, decision, reason }),
    insert: (t, rows) => post(t, rows),
    setRole: (email, new_role, pos) => rpc('set_role', { email, new_role, pos }),
    async savePush(sub) { const j = sub.toJSON(); await post('push_subs', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }); },
    dropPush: endpoint => call(`/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE' }),
    photoUrl: p => /^[0-9a-f-]{36}\.jpg$/.test(p) ? `${config.url}/storage/v1/object/public/report-photos/${p}` : null,
  };
}
export const store = config.url ? liveStore() : demoStore();
