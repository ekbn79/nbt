import { store, ls } from './store.js';
import { config } from './config.js';
import * as V from './views.js';
import { drawCharts } from './charts.js';
import { h, icon } from './html.js';
import { allAlerts, wants, localToday, checkRecord } from './rules.js';

const S = { D: null, me: store.me(), ui: {}, live: store.live, photoUrl: store.photoUrl, grievances: store.live && !!config.grievances, grievance: {}, verdict: '', outbox: 0, draft: ls.get('nbt.draft', {}), push: 'none', canInstall: false };
const main = document.getElementById('main'), toast = document.getElementById('toast');
const NAV = [['home', 'Home'], ['budget', 'Budget'], ['projects', 'Projects'], ['goals', 'Goals'], ['people', 'People'], ['record', 'Record']];
const ROUTES = { home: 'home', budget: 'budget', projects: 'projects', project: 'project', council: 'council', goals: 'goals', goal: 'goal', people: 'people', office: 'office', alerts: 'alerts', report: 'report', grievance: 'grievance', record: 'record', me: 'me', manage: 'manage', more: 'more' };
const LINK = /^#(access_token|error)=/; // how an emailed sign-in link comes back
const TOP = { project: 'projects', council: 'budget', goal: 'goals', office: 'people' };
const route = () => { const s = location.hash.slice(1), i = s.indexOf('-'), k = i < 0 ? s : s.slice(0, i); return Object.hasOwn(ROUTES, k) ? [k, i < 0 ? null : s.slice(i + 1)] : ['home', null]; };

// Updates the page in place, so a focused field, an open detail or a dragged slider survives a refresh.
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || (a.id || '') !== (b.id || '')) { a.replaceWith(b); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(a.nodeName === 'DETAILS' && name === 'open')) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.matches('svg[data-chart]')) return;
  if (a.nodeName === 'SELECT' && a.innerHTML === b.innerHTML) return;
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => x[i] ? morph(x[i], n) : a.append(n)); x.slice(y.length).forEach(n => n.remove());
}
let shown = '';
function render() {
  if (!S.D) return;
  S.today = localToday(); S.me = store.me(); S.alerts = allAlerts(S.D, S.today); S.mineAlerts = S.alerts.filter(a => wants(a, S.me.follows, S.me.prefs)); S.outbox = ls.get('nbt.outbox', []).length;
  const [k, id] = route(), html = V[ROUTES[k]](S, id).s, here = location.hash, t = document.createElement('div'); t.innerHTML = html;
  if (shown === here && main.childNodes.length) { t.id = ''; const y = [...t.childNodes], x = [...main.childNodes]; y.forEach((n, i) => x[i] ? morph(x[i], n) : main.append(n)); x.slice(y.length).forEach(n => n.remove()); } else main.replaceChildren(...t.childNodes);
  const first = !shown && shown !== here; if (shown !== here && !first) { scrollTo(0, 0); main.querySelector('h1')?.focus({ preventScroll: true }); } shown = here || '#home';
  if (!here) shown = '';
  if (k === 'record' && !S.D.record && !render.busy) { render.busy = true; store.loadRecord().then(r => { S.D.record = r; }, e => say(e instanceof TypeError ? 'No connection. The record needs one to load.' : e.message, true)).finally(() => { render.busy = false; if (S.D.record) render(); }); }
  document.getElementById('tip').hidden = true; drawCharts(main);
  const unread = S.mineAlerts.filter(a => !S.me.read.includes(a.key)).length, cur = TOP[k] || k, count = unread ? h`<em>${unread > 99 ? '99+' : unread}<span class="vh"> unread</span></em>` : '';
  document.getElementById('nav').innerHTML = [...NAV, ...(['editor', 'admin'].includes(S.me.role) ? [['manage', 'Manage']] : [])].map(([to, t]) => h`<a href="#${to}" ${cur === to && 'aria-current="page"'.replaceAll('"', '')}>${t}</a>`.s).join('');
  document.getElementById('side').innerHTML = h`<a href="#alerts" class="bell" ${cur === 'alerts' && 'aria-current=page'}>${icon('bell')}<span>Alerts</span>${count}</a><a href="#me" ${cur === 'me' && 'aria-current=page'}>${S.me.signedIn ? 'You' : 'Sign in'}</a>`.s;
  document.getElementById('tabs').innerHTML = [['home', 'Home', 'home'], ['projects', 'Projects', 'projects'], ['report', 'Report', 'add'], ['alerts', 'Alerts', 'bell'], ['more', 'More', 'more']].map(([to, t, i]) => h`<a href="#${to}" class="${to === 'report' ? 'main' : ''}" ${(cur === to || to === 'more' && ['budget', 'goals', 'people', 'record', 'me', 'manage'].includes(cur)) && 'aria-current=page'}>${icon(i)}<span>${t}</span>${to === 'alerts' && count}</a>`.s).join('');
  document.getElementById('banner').hidden = !S.D.areas.some(a => a.sample);
  if (k === 'alerts' && unread) { clearTimeout(render.t); render.t = setTimeout(() => route()[0] === 'alerts' && store.markRead(S.mineAlerts.map(a => a.key)).then(() => { S.me = store.me(); document.querySelectorAll('.bell em, #tabs em').forEach(e => e.remove()); }, () => {}), 2500); }
}
function say(text, bad) { toast.textContent = text; toast.className = bad ? 'bad' : ''; toast.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { toast.hidden = true; }, bad ? 7000 : 4000); }
async function run(fn, done) { try { const r = await fn(); if (store.live) await reload(); render(); if (done) say(done); return r ?? true; } catch (e) { render(); say(e instanceof TypeError ? 'No connection. Try again when you are online.' : e.message, true); return false; } }
const reload = async () => { S.D = await store.load(); };

// ---------- Reports sent without a connection wait here ----------
async function flush() {
  const box = ls.get('nbt.outbox', []); if (!box.length || !store.me().signedIn) return; let sent = 0;
  while (box.length) { try { await store.submitReport(box[0].r, box[0].photo); } catch (e) { if (e instanceof TypeError) break; say(`A saved report was not accepted: ${e.message}`, true); } box.shift(); sent++; ls.set('nbt.outbox', box); }
  if (sent) { await reload().catch(() => {}); render(); say(`${sent} saved ${sent === 1 ? 'report' : 'reports'} sent.`); }
}
// Drawing the photo again drops its location and camera details.
async function cleanPhoto(file, size) {
  const b = await createImageBitmap(file).catch(() => { throw new Error('That photo could not be read. Try a JPEG or PNG.'); }), s = Math.min(1, size / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.75);
}

// ---------- Notifications ----------
let sw = null, installer = null;
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pushState() {
  if (!sw || !('Notification' in window)) S.push = 'none'; else if (Notification.permission === 'denied') S.push = 'denied';
  else if (Notification.permission === 'granted' && ls.get('nbt.push', false) && (!store.live || await sw.pushManager?.getSubscription())) S.push = 'on'; else S.push = 'off';
}
async function subscribe() { if (!store.live || !config.vapid) return; const sub = await sw.pushManager.getSubscription() || await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(config.vapid) }); await store.dropPush(sub.endpoint); await store.savePush(sub); }
async function unsubscribe() { ls.set('nbt.push', false); const sub = store.live && await sw?.pushManager.getSubscription(); if (sub) { await store.dropPush(sub.endpoint).catch(() => {}); await sub.unsubscribe(); } }
/** While the app is open it raises new alerts itself, so notifications work before a server is connected too. */
function notifyNew() {
  if (S.push !== 'on' || store.live) return; const seen = ls.get('nbt.notified', null), keys = S.mineAlerts.map(a => a.key);
  if (seen) S.mineAlerts.filter(a => !seen.includes(a.key)).slice(0, 3).forEach(a => sw.showNotification((a.sample ? 'Sample: ' : '') + a.title, { body: a.body, tag: a.key, data: { link: a.link }, icon: 'icon-192.png' }));
  ls.set('nbt.notified', [...new Set([...(seen || []), ...keys])].slice(-1000));
}

const ACTS = {
  follow: d => run(() => store.toggleFollow(d.kind, d.id)),
  confirm: d => run(() => store.confirmReport(d.id, !!d.yes), 'Thank you. Your check is counted.'),
  scenario: d => { S.ui.rev = +d.rev; S.ui.spend = +d.spend; render(); for (const k of ['rev', 'spend']) document.getElementById(k).value = S.ui[k]; },
  toggle: d => { S.ui[d.key] = !S.ui[d.key]; render(); }, more: () => { S.ui.more = (S.ui.more || 60) + 60; render(); }, moreRecord: () => { S.ui.recordN = (S.ui.recordN || 40) + 100; render(); },
  stage: d => { S.ui.work = d.v; S.ui.area = d.area; S.ui.flag = false; S.ui.q = S.ui.sector = S.ui.fund = ''; location.hash = '#projects'; render(); },
  again: () => { S.grievance = {}; render(); },
  scope: d => { S.ui.scope = d.v; render(); }, form: d => { S.ui.form = d.v; render(); },
  verify: async () => { S.verdict = 'Checking…'; render(); const bad = await checkRecord(S.D.record); S.verdict = bad ? `Entry ${bad.seq} does not match. The record has been altered from there on.` : `All ${S.D.record.length} entries match. Nothing has been altered.`; render(); },
  copy: d => navigator.clipboard.writeText(d.text).then(() => say('Copied.'), () => say('Copying is blocked here. Select the text instead.', true)),
  reset: async () => { await store.reset(); location.hash = '#home'; location.reload(); },
  signout: () => run(async () => { await unsubscribe(); await store.signOut(); await pushState(); }, 'Signed out.'),
  pushon: () => run(async () => { if (await Notification.requestPermission() !== 'granted') { await pushState(); throw new Error('Notifications were not allowed.'); } if (store.live && !store.me().signedIn) throw new Error('Sign in first.'); await subscribe(); ls.set('nbt.push', true); await pushState(); render(); notifyNew(); }, 'Notifications are on.'),
  pushoff: () => run(async () => { await unsubscribe(); await pushState(); }, 'Notifications are off.'),
  testpush: () => { const a = S.mineAlerts[0]; return sw.showNotification(a ? (a.sample ? 'Sample: ' : '') + a.title : 'Alerts are working', { body: a?.body || 'You will hear from the places you follow.', data: { link: a?.link || 'alerts' }, icon: 'icon-192.png' }); },
  install: async () => { await installer?.prompt(); installer = null; S.canInstall = false; render(); },
};
const CHANGES = {
  role: v => run(() => store.become(v, v === 'official' ? 'sworks' : null), 'Switched.'), office: v => run(() => store.become('official', v)),
  pref: (v, el) => run(() => store.setPrefs({ ...S.me.prefs, [el.dataset.k]: el.checked })),
  followArea: (v, el) => v && run(() => store.toggleFollow('area', v)).then(() => { el.value = ''; }),
};
const FORMS = {
  async report(f, v) {
    const pct = v.percent === '' ? null : +v.percent, file = f.photo.files[0], r = { project_id: v.project_id, body: v.body.trim(), percent: pct, concern: !!v.concern, visited_on: v.visited_on };
    if (r.body.length < 10) return say('Write a little more about what you saw.', true);
    let photo; try { photo = file ? await cleanPhoto(file, store.live ? 1280 : 640) : null; } catch (e) { return say(e.message, true); }
    const clear = () => { S.draft = {}; ls.del('nbt.draft'); f.reset(); };
    try { await store.submitReport(r, photo); clear(); if (store.live) await reload().catch(() => {}); location.hash = '#project-' + r.project_id; render(); say('Sent. An editor will review it.'); }
    catch (e) { if (store.live && e instanceof TypeError) { if (ls.set('nbt.outbox', [...ls.get('nbt.outbox', []), { r, photo }])) { clear(); render(); say('No connection. Your report is saved on this device and will be sent later.'); } else say('No connection, and this device has no room to save the report.', true); } else say(e.message, true); }
  },
  ask: (f, v) => run(() => store.ask(f.dataset.pos, f.dataset.project, v.text.trim()), 'Sent. An editor will review it.').then(ok => ok && f.reset()),
  answer: (f, v) => run(() => store.answer(f.dataset.id, v.text.trim()), 'Your answer is public.'), reply: (f, v) => run(() => store.reply(f.dataset.id, v.text.trim()), 'Your reply is public.'),
  progress: (f, v) => run(() => store.setProgress(f.dataset.id, +v.n), 'Progress updated.'), milestone: (f, v) => run(() => store.completeMilestone(f.dataset.id, v.text.trim()), 'Marked as delivered.'),
  moderate: (f, v, how) => run(() => store.moderate(f.dataset.t, f.dataset.id, how, v.note || ''), how === 'published' ? 'Published.' : 'Turned down. The reason is on the record.'),
  async add(f, v) {
    const t = f.dataset.t, row = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : ['amount', 'approved_amount', 'year', 'value'].includes(k) ? +x : x]));
    if (t === 'projects') Object.assign(row, { status: 'active', description: row.description || '' }); if (t === 'releases') Object.assign(row, { fund: 'CDF', year: S.D.settings.fiscal_year });
    if (t === 'projects' && row.funding !== 'government' && !row.donor_id) return say('Choose the donor.', true);
    if (Object.entries(row).some(([k, x]) => k.includes('url') && x && !x.startsWith('https://'))) return say('Links must start with https://', true);
    if (t === 'money' && !row.amount) return say('The amount can’t be zero.', true);
    if (!store.live) { if (t === 'milestones') Object.assign(row, { done_date: null, evidence: '' }); if (t === 'commitments') Object.assign(row, { kept_on: null, evidence: '' }); if (t === 'projects') Object.assign(row, { progress: null, progress_date: null }); }
    if (await run(() => store.insert(t, [row]), 'Added to the record.')) f.reset();
  },
  async grievance(f, v) {
    // The code is made here, so sending twice after a lost connection still files one complaint.
    const code = f.dataset.code ||= 'NBT-' + [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'ABCDEFGHJKMNPQRSTVWXYZ23456789'[b % 30]).join('');
    await run(async () => { S.grievance = { filed: { ...await store.grievance({ action: 'file', code, ...v }), code } }; }, 'Your complaint was received.'); if (S.grievance.filed) scrollTo(0, 0);
  },
  follow: (f, v) => run(async () => { S.grievance = { ...S.grievance, found: null }; S.grievance.found = await store.grievance({ action: 'status', reference: v.reference.trim().toUpperCase(), code: v.code.trim().toUpperCase() }); }),
  role: (f, v) => run(() => store.setRole(v.email, v.role, v.position_id), 'Role saved.'),
  link: (f, v) => { const at = v.link.indexOf('#'); if (at < 0 || !LINK.test(v.link.slice(at))) return say('That address is not from an email link. Copy all of it, including the part after #.', true); location.hash = v.link.slice(at); },
  password: (f, v) => run(async () => { await store.setPassword(v.password); S.newPw = false; }, 'Your new password is saved.').then(ok => ok && f.reset()),
  signin: (f, v, how) => how === 'forgot' ? (f.email.reportValidity() && run(() => store.forgot(v.email), 'If that email has an account, a reset link is on its way. It works once.')) : run(async () => { if (how === 'up') { if (!await store.signUp(v.email, v.password)) throw new Error('Check your email and open the link to finish, then sign in. If you already had an account, its password has not changed.'); } else await store.signIn(v.email, v.password); }, 'Signed in.').then(ok => ok && pushState().then(render)),
  async import(f, v) {
    const file = document.getElementById('csv-file').files[0], text = file ? await file.text() : v.csv, out = document.getElementById('import-result'), { rows, errors } = readProjects(text, S.D);
    if (errors.length || !rows.length) { out.replaceChildren(); const t = document.createElement('div'); t.innerHTML = h`<p><b>Nothing was imported.</b> ${rows.length ? 'Fix these rows and try again:' : errors.length ? '' : 'No rows were found.'}</p><ul>${errors.slice(0, 20).map(e => h`<li>${e}</li>`)}</ul>`.s; out.append(...t.childNodes); return; }
    if (await run(() => store.insert('projects', rows), `${rows.length} ${rows.length === 1 ? 'project' : 'projects'} imported.`)) f.reset();
  },
};
export function parseCsv(t) {
  const rows = [[]]; let c = '', q = false; t = t.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c) q = true; else if (x === ',') { rows.at(-1).push(c); c = ''; } else if (x === '\n') { rows.at(-1).push(c.replace(/\r$/, '')); c = ''; rows.push([]); } else c += x; }
  rows.at(-1).push(c.replace(/\r$/, '')); return rows.filter(r => r.some(x => x.trim()));
}
export function readProjects(text, D) {
  const [head = [], ...body] = parseCsv(text || ''), cols = head.map(x => x.trim().toLowerCase()), missing = ['title', 'sector', 'funding', 'responsible_office', 'approved_amount', 'approval_ref'].filter(c => !cols.includes(c));
  if (!body.length) return { rows: [], errors: [] }; if (missing.length) return { rows: [], errors: [`Missing columns: ${missing.join(', ')}`] };
  const errors = [], same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
  const rows = body.map((r, n) => {
    const v = Object.fromEntries(cols.map((c, i) => [c, (r[i] || '').trim()])), bad = m => errors.push(`Row ${n + 2}: ${m}`), area = v.council && !same(v.council, 'national') ? D.areas.find(a => same(a.name, v.council)) : null, donor = v.donor ? D.institutions.find(i => i.kind === 'donor' && same(i.name, v.donor)) : null;
    const pos = D.positions.filter(p => same(p.title, v.responsible_office) && (p.area_id || null) === (area?.id || null))[0] || D.positions.find(p => same(p.title, v.responsible_office) && !p.area_id), amt = Number(v.approved_amount.replace(/[,\sK]/g, ''));
    if (!v.title) bad('title is empty'); if (!v.sector) bad('sector is empty'); if (v.council && !same(v.council, 'national') && !area) bad(`council “${v.council}” is not in the tracker`); if (!['government', 'donor', 'mixed'].includes(v.funding)) bad('funding must be government, donor or mixed');
    if (v.donor && !donor) bad(`donor “${v.donor}” is not in the tracker`); if (['donor', 'mixed'].includes(v.funding) && !v.donor) bad('donor is empty'); if (!pos) bad(`office “${v.responsible_office}” is not in the tracker`); if (!v.approved_amount || !(amt >= 0)) bad('approved_amount is not a number'); if (!v.approval_ref) bad('approval_ref is empty');
    if (v.approval_url && !v.approval_url.startsWith('https://')) bad('approval_url must start with https://'); for (const k of ['start_date', 'end_date']) if (v[k] && (!/^\d{4}-\d\d-\d\d$/.test(v[k]) || isNaN(Date.parse(v[k])))) bad(`${k} must look like 2026-04-01`);
    if (v.start_date && v.end_date && v.end_date < v.start_date) bad('end_date is before start_date');
    return { title: v.title, description: v.description || '', sector: v.sector, area_id: area?.id || null, funding: v.funding, donor_id: donor?.id || null, position_id: pos?.id, approved_amount: amt, approval_ref: v.approval_ref, approval_url: v.approval_url || null, start_date: v.start_date || null, end_date: v.end_date || null, status: 'active', ...(store.live ? {} : { progress: null, progress_date: null }) };
  });
  return { rows, errors };
}

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) Promise.resolve(ACTS[b.dataset.act](b.dataset)).catch(x => say(x.message, true)); });
document.addEventListener('change', e => { const k = e.target.dataset.actChange; if (k) CHANGES[k](e.target.value, e.target); });
document.addEventListener('input', e => {
  const k = e.target.dataset.ui; if (k) { S.ui[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value; render(); return; }
  const f = e.target.closest('#report-form'); if (f && e.target.type !== 'file') { S.draft = Object.fromEntries([...new FormData(f)].filter(([n]) => n !== 'photo')); ls.set('nbt.draft', S.draft); }
});
document.addEventListener('submit', async e => { const f = e.target; e.preventDefault(); if (f.dataset.busy) return; f.dataset.busy = 1; const b = [...f.querySelectorAll('button')]; b.forEach(x => { x.disabled = true; }); try { await FORMS[f.dataset.form](f, Object.fromEntries(new FormData(f)), e.submitter?.value); } finally { delete f.dataset.busy; b.forEach(x => { x.disabled = false; }); } });
const isLink = () => store.live && LINK.test(location.hash);
addEventListener('hashchange', () => { if (isLink()) { location.reload(); return; } S.verdict = ''; S.grievance = {}; S.ui.speed = 1; render(); });
addEventListener('online', flush);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; S.canInstall = true; render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && store.live && Date.now() - (S.at || 0) > 6e4) { S.at = Date.now(); reload().then(render, () => {}); } });

(async () => {
  let linkSays = '', linkBad = false;
  if (isLink()) { const hash = location.hash; history.replaceState(null, '', '#me'); try { S.newPw = await store.openLink(hash) === 'recovery'; linkSays = S.newPw ? 'Signed in. Choose a new password.' : 'Your account is confirmed and you are signed in.'; } catch (e) { linkSays = e instanceof TypeError ? 'No connection. Open the email link again when you are online.' : e.message; linkBad = true; } }
  try { await reload(); S.at = Date.now(); } catch (e) { const c = store.cached?.(); if (!c) { main.innerHTML = h`<div class="wrap"><h1>The tracker could not load</h1><p>${e instanceof TypeError ? 'There is no connection.' : e.message}</p><button onclick="location.reload()">Try again</button></div>`.s; return; } S.D = c; say('No connection. Showing the last copy on this device.', true); }
  render(); if (linkSays) say(linkSays, linkBad);
  try { if ('serviceWorker' in navigator && location.protocol.startsWith('http') && self === top) { await navigator.serviceWorker.register('sw.js'); sw = await navigator.serviceWorker.ready; } } catch { sw = null; }
  await pushState(); render(); notifyNew(); flush();
})();
