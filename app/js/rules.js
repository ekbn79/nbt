// The checks, totals and forecasts. Pure functions, shared by the app, the tests and the notification service.
const DAY = 864e5;
export const toDay = s => Date.parse(s + 'T00:00:00Z') / DAY;
export const addDays = (s, n) => new Date((toDay(s) + n) * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round(toDay(b) - toDay(a));
export const localToday = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fmtDate = s => s ? new Date(s.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
export function kwacha(n) {
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  const f = (x, d) => x.toLocaleString('en-GB', { maximumFractionDigits: d });
  if (a >= 1e12) return `${s}K${f(a / 1e12, 2)} trillion`;
  if (a >= 1e9) return `${s}K${f(a / 1e9, a < 1e11 ? 1 : 0)} billion`;
  if (a >= 1e6) return `${s}K${f(a / 1e6, a < 1e8 ? 1 : 0)} million`;
  return `${s}K${f(a, 0)}`;
}
const sum = (rows, f) => rows.reduce((t, r) => t + Number(f(r)), 0);
export const by = (rows, k, v) => rows.filter(r => r[k] === v);
export const find = (rows, id) => rows.find(r => r.id === id);

export function projectMoney(D, p) {
  const m = by(D.money, 'project_id', p.id), of = k => sum(by(m, 'kind', k), r => r.amount);
  // Some projects only have a published contract, not an approved budget. That is said wherever the amount is shown.
  const basis = p.approved_amount != null ? 'approved' : p.contract_amount != null ? 'contract' : null, start = Number(p.approved_amount ?? p.contract_amount ?? 0);
  return { basis, original: start, approved: start + of('budget_change'), released: of('release'), spent: of('spend'), entries: m };
}
export const isConfirmed = (D, r) => r.status === 'published' && r.agree - r.disagree >= D.settings.confirmations_needed;
export function communityProgress(D, p) {
  const r = by(D.reports, 'project_id', p.id).filter(r => r.percent != null && isConfirmed(D, r)).sort((a, b) => b.visited_on.localeCompare(a.visited_on));
  return r[0] ? { percent: r[0].percent, on: r[0].visited_on } : null;
}

/** Things worth asking about on one project. Each is a gap in the record, not a finding of wrongdoing. */
export function projectChecks(D, p, today) {
  const out = [], m = projectMoney(D, p), c = communityProgress(D, p);
  const add = (type, level, id, title, body, date) => out.push({ type, level, key: `${type}:${id}`, title, body, date, project_id: p.id, area_id: p.area_id, position_id: p.position_id });
  if (p.status === 'stopped') add('late', 'late', p.id + ':stopped', 'Work has stopped', `${p.title} is recorded as stopped.`, p.progress_date || p.start_date);
  for (const s of by(D.milestones, 'project_id', p.id)) if (!s.done_date && s.due_date < today) {
    const n = daysBetween(s.due_date, today);
    add('late', 'late', s.id, `${n} ${n === 1 ? 'day' : 'days'} late: ${s.title}`, `${p.title}. Due ${fmtDate(s.due_date)}.`, s.due_date);
    out.at(-1).position_id = s.position_id || p.position_id;
  }
  if (p.status !== 'active') return out;
  if (p.source_id) { // From the government dashboard, which publishes dates and progress but no releases.
    const over = p.end_date && p.progress != null && p.progress < 100 ? daysBetween(p.end_date, today) : 0, since = p.start_date ? daysBetween(p.start_date, today) : 0;
    if (over > 0) add('late', 'late', p.id + ':end', 'Past its end date and not finished', `${p.title} was due by ${fmtDate(p.end_date)}. The government dashboard shows it ${p.progress}% done.`, p.end_date);
    else if (p.progress === 0 && since > 90) add('late', 'gap', p.id + ':start', 'No progress shown since it was due to start', `${p.title} was due to start on ${fmtDate(p.start_date)}. The government dashboard still shows 0%.`, addDays(p.start_date, 90));
  } else if (p.start_date && daysBetween(p.start_date, today) > 90 && !m.released) add('money', 'gap', p.id + ':none', 'No release recorded', `${p.title} was approved ${kwacha(m.approved)}. No release of money has been recorded here.`, addDays(p.start_date, 90));
  if (p.progress != null && m.approved && m.spent / m.approved * 100 - p.progress > 20) add('money', 'check', p.id + ':ahead', 'Spending is ahead of the work', `${Math.round(m.spent / m.approved * 100)}% of the budget is spent and the work is reported ${p.progress}% done.`, p.progress_date);
  if (m.spent > m.released && m.released) add('money', 'check', p.id + ':over', 'More spent than released', `${kwacha(m.spent)} spent against ${kwacha(m.released)} released.`, today);
  const undocumented = m.entries.filter(e => e.kind === 'spend' && !e.ref && !e.url);
  if (undocumented.length) add('money', 'check', p.id + ':papers' + undocumented.length, 'Spending without a document', `${kwacha(sum(undocumented, e => e.amount))} was spent with no voucher or contract recorded.`, undocumented.at(-1).on_date);
  if (c && p.progress != null && p.progress - c.percent >= 20) add('reports', 'check', p.id + ':gap' + c.on, 'The community sees less work done', `The office reports ${p.progress}%. Confirmed community visits put it at ${c.percent}%.`, c.on);
  if (p.progress_date && daysBetween(p.progress_date, today) > 90) add('late', 'gap', p.id + ':silent', 'No progress update for three months', `The last update was ${fmtDate(p.progress_date)}.`, addDays(p.progress_date, 90));
  return out;
}

/** The constituency fund projects on the government dashboard, counted. */
export function fundProjects(D, today, area_id) {
  const all = D.projects.filter(p => p.source_id && (!area_id || p.area_id === area_id)), priced = all.filter(p => p.contract_amount != null);
  return { all, priced, value: sum(priced, p => p.contract_amount), idle: all.filter(p => p.status === 'active' && p.progress === 0 && p.start_date && p.start_date <= today).length,
    over: all.filter(p => p.status === 'active' && p.end_date && p.end_date < today && p.progress != null && p.progress < 100).length, done: all.filter(p => p.status === 'completed').length };
}

/** Fund release pace: what the current pace leads to by year end and what full release would take. */
export function fundPace(D, fund, budget) {
  const pts = by(D.releases, 'fund', fund).map(r => ({ on: r.on_date, amount: Number(r.amount), source: r.source, source_url: r.source_url })).sort((a, b) => a.on.localeCompare(b.on));
  if (pts.length < 2) return null;
  const { year_start, year_end } = D.settings, last = pts.at(-1), prev = pts.at(-2), left = Math.max(1, daysBetween(last.on, year_end));
  const average = (last.amount - pts[0].amount) / Math.max(1, daysBetween(pts[0].on, last.on)), recent = (last.amount - prev.amount) / Math.max(1, daysBetween(prev.on, last.on));
  const cap = x => Math.min(budget, x);
  return { pts, last, left, budget, average, recent, share: last.amount / budget, atAverage: cap(last.amount + average * left), atRecent: cap(last.amount + recent * left), needed: (budget - last.amount) / left,
    yearGone: daysBetween(year_start, last.on) / daysBetween(year_start, year_end) };
}

/** Ten-year pace carried forward to the target year. `speed` multiplies the pace for what-if questions. */
export function indicatorForecast(i, readings, speed = 1) {
  const r = by(readings, 'indicator_id', i.id).map(x => ({ year: x.year, value: Number(x.value), source: x.source })).sort((a, b) => a.year - b.year);
  if (r.length < 2) return null;
  const last = r.at(-1), from = r.slice(0, -1).reduce((a, b) => Math.abs(last.year - 10 - b.year) <= Math.abs(last.year - 10 - a.year) ? b : a);
  const pace = (last.value - from.value) / (last.year - from.year), year = i.target_year || last.year + 6;
  const lim = v => Math.max(0, i.unit === '%' ? Math.min(100, v) : v), at = y => lim(last.value + pace * speed * (y - last.year));
  const good = (i.better === 'up' ? 1 : -1) * pace > 0, out = { r, last, from, pace, year, good, at, projected: at(year), target: i.target == null ? null : Number(i.target) };
  if (out.target != null) {
    const met = v => i.better === 'up' ? v >= out.target - 0.5 && v >= out.target * 0.995 : v <= out.target;
    out.metNow = met(last.value); out.onTrack = met(out.projected);
    out.needed = (out.target - last.value) / Math.max(1, year - last.year);
    out.times = good ? out.needed / pace : null;
    out.reach = good ? Math.ceil(last.year + (out.target - last.value) / pace) : null;
  }
  return out;
}

export const line = (D, year, name, kind) => { const r = D.fiscal.find(f => f.year === year && f.line === name && f.kind === kind); return r ? Number(r.amount) : null; };
/** How far a past year's result drifted from its approved budget, as fractions. */
export function drift(D, year) {
  const g = n => { const a = line(D, year, n, 'approved'), o = line(D, year, n, 'outturn'); return a && o ? o / a - 1 : null; };
  return { revenue: g('revenue'), spending: g('spending') };
}
export function budgetScenario(D, year, rev, spend) {
  const revenue = line(D, year, 'revenue', 'approved') * (1 + rev), spending = line(D, year, 'spending', 'approved') * (1 + spend);
  return { revenue, spending, gap: spending - revenue, approvedGap: line(D, year, 'spending', 'approved') - line(D, year, 'revenue', 'approved') };
}

export function officeRecord(D, pos, today) {
  const ms = D.milestones.filter(m => (m.position_id || find(D.projects, m.project_id)?.position_id) === pos.id && (m.done_date || m.due_date < today));
  const qs = by(D.questions, 'position_id', pos.id).filter(q => q.status === 'published'), cs = by(D.commitments, 'position_id', pos.id).filter(c => c.kept_on || c.due_date < today);
  const answered = qs.filter(q => q.answered_on);
  return {
    projects: by(D.projects, 'position_id', pos.id),
    delivered: { of: ms.length, n: ms.filter(m => m.done_date).length, onTime: ms.filter(m => m.done_date && m.done_date <= m.due_date).length },
    answers: { of: qs.filter(q => q.answered_on || q.due_date < today).length, n: answered.length, waiting: qs.filter(q => !q.answered_on && q.due_date >= today).length },
    promises: { of: cs.length, n: cs.filter(c => c.kept_on).length },
  };
}

/** Every alert that is true today. Keys are stable, so each is sent once. */
export function allAlerts(D, today) {
  const out = D.projects.flatMap(p => projectChecks(D, p, today)), name = id => find(D.positions, id)?.title || 'The office';
  const recent = d => d && daysBetween(d, today) <= 21 && d <= addDays(today, 1);
  for (const m of D.milestones) { const p = find(D.projects, m.project_id), n = daysBetween(today, m.due_date);
    if (p && !m.done_date && n >= 0 && n <= 7) out.push({ type: 'late', level: 'info', key: 'soon:' + m.id, title: n ? `Due in ${n} ${n === 1 ? 'day' : 'days'}: ${m.title}` : `Due today: ${m.title}`, body: p.title, date: today, project_id: p.id, area_id: p.area_id, position_id: m.position_id || p.position_id });
    if (p && recent(m.done_date)) out.push({ type: 'late', level: 'good', key: 'done:' + m.id, title: `Delivered: ${m.title}`, body: p.title, date: m.done_date, project_id: p.id, area_id: p.area_id, position_id: m.position_id || p.position_id }); }
  for (const q of D.questions) if (q.status === 'published') { const p = find(D.projects, q.project_id), pos = find(D.positions, q.position_id), at = { project_id: q.project_id, area_id: p?.area_id || pos?.area_id, position_id: q.position_id, question_id: q.id };
    if (!q.answered_on && q.due_date < today) out.push({ ...at, type: 'answers', level: 'late', key: 'overdue:' + q.id, title: `Unanswered for ${daysBetween(q.due_date, today)} days past the deadline`, body: `${name(q.position_id)}: “${q.body}”`, date: q.due_date });
    if (recent(q.answered_on)) out.push({ ...at, type: 'answers', level: 'good', key: 'answer:' + q.id, title: `${name(q.position_id)} answered`, body: `“${q.body}”`, date: q.answered_on }); }
  for (const c of D.commitments) if (!c.kept_on && c.due_date < today) out.push({ type: 'answers', level: 'late', key: 'promise:' + c.id, title: 'A promise is past its date', body: `${name(c.position_id)}: “${c.body}”`, date: c.due_date, project_id: c.project_id, position_id: c.position_id, area_id: find(D.positions, c.position_id)?.area_id });
  for (const r of D.reports) if (isConfirmed(D, r)) { const p = find(D.projects, r.project_id); if (p && recent(r.visited_on)) out.push({ type: 'reports', level: r.concern ? 'check' : 'info', key: 'report:' + r.id, title: r.concern ? 'Confirmed community concern' : 'Confirmed community visit', body: `${p.title}: ${r.body}`, date: r.visited_on, project_id: p.id, area_id: p.area_id, position_id: p.position_id }); }
  for (const e of D.money) if (recent(e.on_date) && e.kind !== 'spend') { const p = find(D.projects, e.project_id); if (p) out.push({ type: 'money', level: 'info', key: 'money:' + e.id, title: e.kind === 'release' ? `${kwacha(e.amount)} released` : `Budget changed by ${kwacha(e.amount)}`, body: p.title, date: e.on_date, project_id: p.id, area_id: p.area_id, position_id: p.position_id }); }
  const cdf = sum(D.council_budgets.filter(b => b.year === D.settings.fiscal_year), b => b.development), f = cdf && fundPace(D, 'CDF', cdf);
  if (f && f.atRecent < cdf * 0.95) out.push({ type: 'money', level: 'check', national: true, key: 'cdf:' + f.last.on, title: `${Math.round(f.share * 100)}% of the constituency fund released`, body: `${Math.round(f.yearGone * 100)}% of the year had gone. At the recent pace it ends the year at ${kwacha(f.atRecent)} of ${kwacha(cdf)}.`, date: f.last.on, link: 'budget' });
  for (const i of D.indicators) { const x = indicatorForecast(i, D.readings); if (x && x.onTrack === false && !x.metNow) out.push({ type: 'goals', level: 'check', national: true, key: `goal:${i.id}:${x.last.year}`, title: `Off track: ${i.name.toLowerCase()}`, body: x.good ? `At the current pace it reaches ${fmtNum(x.projected)} by ${x.year}. The goal is ${withUnit(x.target, i.unit)}.` : `It is moving the wrong way. The goal is ${withUnit(x.target, i.unit)} by ${x.year}.`, date: `${x.last.year}-12-31`, indicator_id: i.id, position_id: i.position_id }); }
  const rank = { late: 0, check: 1, gap: 2, info: 3, good: 4 };
  return out.map(a => ({ ...a, sample: !!(find(D.projects, a.project_id)?.sample || find(D.positions, a.position_id)?.sample), link: a.link || (a.indicator_id ? 'goal-' + a.indicator_id : a.project_id ? 'project-' + a.project_id : 'office-' + a.position_id) }))
    .sort((a, b) => rank[a.level] - rank[b.level] || (b.date || '').localeCompare(a.date || ''));
}
export const fmtNum = n => Number(n).toLocaleString('en-GB', { maximumFractionDigits: 1 });
export const withUnit = (n, u) => u === '%' ? `${fmtNum(n)}%` : `${fmtNum(n)} ${u}`;
export const ALERT_TYPES = { late: 'Late, stopped or delivered work', money: 'Money released, changed or unexplained', answers: 'Questions and promises', reports: 'Confirmed community visits', goals: 'National goals off track' };
/** Does this person want this alert? Followed items always count; national ones go to everyone who left the type on. */
export function wants(a, follows, prefs = {}) {
  if (prefs[a.type] === false) return false;
  return !!a.national || follows.some(f => a[f.kind + '_id'] === f.ref_id);
}

// ---------- The tamper-evident record ----------
export async function sha256(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
/** Recomputes every fingerprint. Returns the first entry that does not fit, or null when the chain is whole. */
export async function checkRecord(rows) {
  let prev = '', n = 0;
  for (const r of rows) { n++; if (Number(r.seq) !== n || r.prev !== prev || await sha256(r.prev + '\n' + r.body) !== r.hash) return { seq: n }; prev = r.hash; }
  return null;
}
