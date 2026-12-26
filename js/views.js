import { h, icon } from './html.js';
import { chart, bar } from './charts.js';
import * as R from './rules.js';
const { kwacha: K, find, by, fmtDate, fmtNum, toDay } = R;
const link = (to, body, cls = '') => h`<a href="#${to}" class="${cls}">${body}</a>`;
const src = (s, u) => h`<a href="${u}" target="_blank" rel="noopener">${s}</a>`;
const LEVEL = { late: 'Late', check: 'Needs explaining', gap: 'Nothing recorded', info: 'News', good: 'Delivered' };
export const tag = (level, text) => h`<span class="tag ${level}">${icon(level)}${text || LEVEL[level]}</span>`;
const sampleTag = x => x?.sample && h`<span class="tag sample">Sample</span>`;
const where = (D, p) => p.area_id ? find(D.areas, p.area_id)?.name : 'National';
const FUND = { government: 'Government budget', donor: 'Donor funded', mixed: 'Government and donor' };
const KIND = { government: 'Government', elected: 'Elected', community: 'Community leaders' };
const pct = x => Math.round(x * 100) + '%';
const empty = (t, b) => h`<div class="empty"><b>${t}</b><p>${b}</p></div>`;
const head = (title, sub, extra) => h`<header class="page"><h1 tabindex="-1">${title}</h1>${sub && h`<p>${sub}</p>`}${extra}</header>`;
const opts = (list, sel, first) => h`${first != null && h`<option value="">${first}</option>`}${list.map(([v, t]) => h`<option value="${v}" ${v === sel && 'selected'}>${t}</option>`)}`;
const cdfTotal = D => D.council_budgets.filter(b => b.year === D.settings.fiscal_year).reduce((t, b) => t + Number(b.development), 0);
const followBtn = (S, kind, id) => { const on = S.me.follows.some(f => f.kind === kind && f.ref_id === id); return h`<button data-act="follow" data-kind="${kind}" data-id="${id}" aria-pressed="${on}" class="${on ? 'on' : ''}">${icon('bell')}${on ? 'Following' : 'Follow'}</button>`; };

function paceChart(D, f, id) {
  const s = toDay(D.settings.year_start), e = toDay(D.settings.year_end), b = 1e9, months = [];
  for (let d = D.settings.year_start; d <= D.settings.year_end; d = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)).toISOString().slice(0, 10)) months.push([toDay(d), new Date(d).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })]);
  const top = Math.ceil(f.budget / b / 300) * 300, last = [toDay(f.last.on), f.last.amount / b];
  return chart({ id, label: `Constituency fund: ${K(f.last.amount)} released by ${fmtDate(f.last.on)}, heading for ${K(f.atRecent)} by year end against ${K(f.budget)} approved`, xs: [s, e], ys: [0, top], xt: months, yt: [0, 1, 2, 3, 4].map(i => [top / 4 * i, fmtNum(top / 4 * i)]),
    series: [{ name: 'Released', cls: 'a', pts: f.pts.map(p => [toDay(p.on), p.amount / b]) }, { name: 'If the recent pace holds', cls: 'b', dash: true, pts: [last, [e, f.atRecent / b]], end: K(f.atRecent) }],
    goal: { y: f.budget / b, text: `Approved: ${K(f.budget)}` }, fx: d => fmtDate(new Date(d * 864e5).toISOString()), fy: v => K(v * b) }, 300);
}
const alertRow = (a, unread) => h`<li class="alert ${unread ? 'unread' : ''}">${link(a.link, h`<span class="row tags">${tag(a.level)}${sampleTag(a)}</span><b>${a.title}</b><span>${a.body}</span>`)}</li>`;

export function home(S) {
  const { D, today } = S, budget = cdfTotal(D), f = fundOk(D), local = D.projects.filter(p => p.area_id && !p.source_id), cdf = R.fundProjects(D, today), flagged = S.alerts.filter(a => ['late', 'check'].includes(a.level)).sort((a, b) => !!b.national - !!a.national);
  const offices = D.positions.map(p => ({ p, r: R.officeRecord(D, p, today) })), delivered = offices.reduce((t, o) => t + o.r.delivered.n, 0), due = offices.reduce((t, o) => t + o.r.delivered.of, 0), ans = offices.reduce((t, o) => t + o.r.answers.n, 0), asked = offices.reduce((t, o) => t + o.r.answers.of, 0);
  return h`${f && h`<section class="lake"><div class="wrap split"><div><h1 tabindex="-1">${pct(f.share)} of the constituency fund has been released, with ${pct(1 - f.yearGone)} of the year left</h1>
    <p>Parliament approved ${K(budget)} for the ${D.settings.fiscal_year} Constituency Development Fund. ${K(f.last.amount)} had been released by ${fmtDate(f.last.on)}. Releasing the rest by ${fmtDate(D.settings.year_end)} would take ${fmtNum(f.needed / f.recent)} times the recent pace.</p>
    <p class="fine">Government says money moves project by project, once each is ready, so releases may speed up. ${src(f.last.source, f.last.source_url)}</p>
    <div class="row">${link('budget', 'See the budget', 'btn sun')}${link('report', 'Report what you see', 'btn ghost')}</div></div><div>${paceChart(D, f, 'c-home')}</div></div></section>`}
  ${cdf.all.length > 0 && h`<section class="wrap"><h2>${cdf.over ? `${cdf.over} constituency fund projects are past their end date and not finished` : `${cdf.all.length} constituency fund projects are being tracked`}</h2><p class="sub">From the government’s own ${src('fund dashboard', 'https://cdf.local.gov.mw/projects')}, which lists ${cdf.all.length} projects with contractors chosen. Visit one near you and report what you see.</p>${fundStats(cdf)}</section>`}
  <section class="wrap"><h2>What needs an answer</h2><p class="sub">${flagged.length} open points across projects, promises and national goals. These are gaps in the record, not findings of wrongdoing.</p>
    <ul class="alerts two">${[...flagged.filter(a => a.national).slice(0, 2), ...flagged.filter(a => !a.national).slice(0, 4)].map(a => alertRow(a))}</ul>${link('alerts', 'All alerts')}</section>
  ${local.length > 0 && h`<section class="wrap"><h2>How local offices are doing ${local.every(p => p.sample) && h`<span class="tag sample">Sample</span>`}</h2><div class="tri"><div><h3>Work delivered</h3><p class="big">${delivered} of ${due}</p><p>milestones that have come due</p></div><div><h3>Questions answered</h3><p class="big">${ans} of ${asked}</p><p>public questions past their deadline or answered</p></div><div><h3>Community visits</h3><p class="big">${D.reports.filter(r => R.isConfirmed(D, r)).length}</p><p>confirmed by local monitors</p></div></div></section>`}`;
}
const fundStats = (c, area) => h`<div class="tri"><div><h3>Past the end date</h3><p class="big">${c.over} of ${c.all.length}</p>${c.over > 0 && h`<p>${stage('over', 'See them', area)}</p>`}</div><div><h3>Started on paper, 0% done</h3><p class="big">${c.idle} of ${c.all.length}</p>${c.idle > 0 && h`<p>${stage('idle', 'See projects with no work reported', area)}</p>`}</div><div><h3>Contracts published</h3><p class="big">${c.priced.length ? K(c.value) : 'None yet'}</p><p>${c.priced.length} of ${c.all.length} projects show a contract amount</p></div></div>`;
const stage = (k, text, area) => h`<button class="link" data-act="stage" data-v="${k}" data-area="${area || ''}">${text}</button>`;
const fundOk = D => R.fundPace(D, 'CDF', cdfTotal(D));

export function budget(S) {
  const { D } = S, Y = D.settings.fiscal_year, u = S.ui, f = fundOk(D), T = 1e12, L = (y, n, k) => R.line(D, y, n, k);
  const years = [...new Set(D.fiscal.map(x => x.year))].sort(), yi = y => years.indexOf(y);
  const done = n => years.filter(y => L(y, n, 'outturn')).map(y => [yi(y), L(y, n, 'outturn') / T]), plan = n => [done(n).at(-1), ...years.filter(y => !L(y, n, 'outturn') && (L(y, n, 'approved') || L(y, n, 'projection'))).map(y => [yi(y), (L(y, n, 'approved') || L(y, n, 'projection')) / T])];
  const maxT = Math.ceil(Math.max(...D.fiscal.filter(x => x.line === 'spending').map(x => x.amount / T)) / 4) * 4;
  const past = years.filter(y => L(y, 'spending', 'approved') && L(y, 'spending', 'outturn')).map(y => ({ y, ...R.drift(D, y) }));
  const rev = u.rev ?? 0, sp = u.spend ?? 0, sc = R.budgetScenario(D, Y, rev / 100, sp / 100), mx = Math.max(sc.gap, sc.approvedGap, 5e12);
  const pillars = D.fiscal.filter(x => x.year === Y && x.line.startsWith('pillar:')).sort((a, b) => b.amount - a.amount);
  const mk = u.measure || 'total', val = b => mk === 'total' ? +b.salaries + +b.running + +b.development : +b[mk];
  let cs = D.council_budgets.filter(b => b.year === Y).map(b => ({ ...b, area: find(D.areas, b.area_id) })).filter(b => b.area && (!u.region || b.area.region === u.region)).sort((a, b) => val(b) - val(a));
  const cmax = Math.max(1, ...cs.map(val)), regions = [...new Set(D.areas.filter(a => !a.sample).map(a => a.region))], shown = u.allCouncils ? cs : cs.slice(0, 12);
  const g = past.map(p => { const a = L(p.y, 'spending', 'approved') - L(p.y, 'revenue', 'approved'), o = L(p.y, 'spending', 'outturn') - L(p.y, 'revenue', 'outturn'); return { y: p.y, a, o }; });
  return h`<div class="wrap">${head(`The ${Y} budget and where it is heading`, h`Approved spending is ${K(L(Y, 'spending', 'approved'))}, against ${K(L(Y, 'revenue', 'approved'))} of revenue and grants.`)}
  <section><h2>Spending is above revenue in every year shown</h2><p class="sub">Trillion kwacha. Solid lines are results, dashed lines are the approved ${Y} budget and the Ministry of Finance’s own projections.</p>
    ${chart({ id: 'c-fiscal', label: 'Spending and revenue by financial year', xs: [0, years.length - 1], ys: [0, maxT], xt: years.map((y, i) => [i, y]), yt: [0, 1, 2, 3, 4].map(i => [maxT / 4 * i, fmtNum(maxT / 4 * i)]), left: 34,
      series: [{ name: 'Spending', cls: 'b', pts: done('spending') }, { name: 'Spending, planned', cls: 'b', dash: true, pts: plan('spending'), end: 'Spending' }, { name: 'Revenue and grants', cls: 'a', pts: done('revenue') }, { name: 'Revenue and grants, planned', cls: 'a', dash: true, pts: plan('revenue'), end: 'Revenue' }], fx: i => years[i], fy: v => K(v * T) })}</section>
  <section class="panel"><h2>What if ${Y} goes like recent years?</h2><p class="sub">In ${g.map(x => `${x.y} the gap was approved at ${K(x.a)} and ended at ${K(x.o)}`).join('. In ')}. Move the sliders to test ${Y}.</p>
    <div class="row">${h`<button data-act="scenario" data-rev="0" data-spend="0">As approved</button>`}${past.map(p => h`<button data-act="scenario" data-rev="${(p.revenue * 100).toFixed(1)}" data-spend="${(p.spending * 100).toFixed(1)}">Like ${p.y}</button>`)}</div>
    <div class="two sliders"><label for="rev">Revenue against plan <output>${rev > 0 ? '+' : ''}${fmtNum(rev)}%</output><input type="range" id="rev" data-ui="rev" min="-20" max="10" step="0.1" value="${rev}"></label><label for="spend">Spending against plan <output>${sp > 0 ? '+' : ''}${fmtNum(sp)}%</output><input type="range" id="spend" data-ui="spend" min="-10" max="20" step="0.1" value="${sp}"></label></div>
    <div id="scenario">${bar('Gap as approved', sc.approvedGap, mx, K(sc.approvedGap))}${bar('Gap in this scenario', sc.gap, mx, K(sc.gap), { cls: 'b' })}<p>${Math.abs(sc.gap - sc.approvedGap) < 1e9 ? 'This is the approved plan.' : `${K(Math.abs(sc.gap - sc.approvedGap))} ${sc.gap > sc.approvedGap ? 'more to borrow than approved' : 'less to borrow than approved'}.`}</p></div></section>
  ${f && h`<section><h2>The constituency fund is heading for ${pct(f.atRecent / f.budget)} by year end</h2><p class="sub">Released so far this year, in billion kwacha. The forecast carries the pace between the last two published figures to ${fmtDate(D.settings.year_end)}. Using the average since April instead gives ${K(f.atAverage)}.</p>${paceChart(D, f, 'c-pace')}
    <p class="fine">Sources: ${f.pts.slice(1).map((p, i) => h`${i ? '; ' : ''}${src(p.source, p.source_url)}`)}. A September press figure of K85.5 billion is left out because it covers a narrower set of payments.</p></section>`}
  <section><h2>Where the ${Y} money goes</h2><p class="sub">By Malawi 2063 pillar, as approved.</p>${pillars.map(p => bar(p.line.slice(7), p.amount, pillars[0].amount, K(p.amount)))}<p class="fine">${src(pillars[0]?.source, pillars[0]?.source_url)}</p></section>
  <section><h2>What each council was given</h2><div class="filters"><label for="measure">Show<select id="measure" data-ui="measure">${opts([['total', 'Everything'], ['development', 'Development (constituency fund)'], ['salaries', 'Salaries'], ['running', 'Running costs']], mk)}</select></label><label for="region">Region<select id="region" data-ui="region">${opts(regions.map(r => [r, r]), u.region, 'All regions')}</select></label></div>
    ${shown.map(b => bar(b.area.name, val(b), cmax, K(val(b)), { href: '#council-' + b.area_id }))}${cs.length > 12 && h`<button data-act="toggle" data-key="allCouncils">${u.allCouncils ? 'Show the largest 12' : `Show all ${cs.length} councils`}</button>`}<p class="fine">${src(cs[0]?.source, cs[0]?.source_url)}</p></section></div>`;
}

export function council(S, id) {
  const { D } = S, a = find(D.areas, id); if (!a) return missing();
  const b = D.council_budgets.find(b => b.area_id === id && b.year === D.settings.fiscal_year), ps = by(D.projects, 'area_id', id), cdf = R.fundProjects(D, S.today, id), off = by(D.positions, 'area_id', id), max = b && Math.max(+b.salaries, +b.running, +b.development);
  return h`<div class="wrap">${head(a.name, a.sample ? 'An invented district that shows how local tracking works.' : `${a.region} region, ${a.kind} council`, h`<div class="row">${sampleTag(a)}${followBtn(S, 'area', id)}</div>`)}
   ${b && h`<section><h2>${K(+b.salaries + +b.running + +b.development)} approved for ${b.year}</h2>${bar('Development (constituency fund)', +b.development, max, K(+b.development))}${bar('Salaries', +b.salaries, max, K(+b.salaries))}${bar('Running costs', +b.running, max, K(+b.running))}<p class="fine">${src(b.source, b.source_url)}</p>
   <p>${tag('gap')} No release figures for this council are recorded here.</p></section>`}
   <section><h2>Projects</h2>${cdf.all.length > 0 && fundStats(cdf, id)}${ps.length ? h`<div class="cards">${ps.map(p => card(S, p))}</div>` : empty('No projects recorded yet', 'Editors can add this council’s approved projects one at a time or from a spreadsheet.')}</section>
   ${off.length > 0 && h`<section><h2>Who is responsible</h2><ul class="list">${off.map(p => officeRow(S, p))}</ul></section>`}</div>`;
}

function trail(m, p) {
  const mx = Math.max(m.approved, m.released, m.spent, 1);
  return h`<div class="trail">${bar(m.basis === 'approved' ? 'Approved' : 'Contract', m.approved, mx, m.basis ? K(m.approved) : 'Not published', { cls: 's1' })}${p.source_id && !m.entries.length ? h`<p class="meta">Releases and spending are not published.</p>` : h`${bar('Released', m.released, mx, m.released ? K(m.released) : 'Nothing recorded', { cls: 's2' })}${bar('Spent', m.spent, mx, m.spent ? K(m.spent) : 'Nothing recorded', { cls: 's3' })}`}</div>`;
}
const worst = (S, p) => S.alerts.find(a => a.project_id === p.id && ['late', 'check', 'gap'].includes(a.level));
function card(S, p) {
  const a = worst(S, p), m = R.projectMoney(S.D, p);
  return h`<a class="card" href="#project-${p.id}"><span class="meta">${where(S.D, p)} · ${p.sector} ${sampleTag(p)}</span><b>${p.title}</b>${trail(m, p)}<span class="foot">${p.progress != null ? `${p.progress}% done, says ${p.source_id ? 'the dashboard' : 'the office'}` : 'No progress reported'}${a ? tag(a.level) : p.status === 'completed' ? tag('good', 'Completed') : ''}</span></a>`;
}
const WORK = { idle: ['No work reported yet', p => !p.progress && p.status !== 'completed'], under: ['Under way', p => p.progress > 0 && p.status === 'active'], over: ['Past its end date', (p, t) => p.status === 'active' && p.end_date && p.end_date < t], done: ['Completed', p => p.status === 'completed'] };
export function projects(S) {
  const { D, ui: u } = S, q = (u.q || '').toLowerCase();
  const list = D.projects.filter(p => (!q || `${p.title} ${p.description} ${p.sector} ${where(D, p)} ${p.place || ''} ${p.contractor || ''}`.toLowerCase().includes(q)) && (!u.sector || p.sector === u.sector) && (!u.fund || p.funding === u.fund) && (!u.area || (u.area === 'national' ? !p.area_id : p.area_id === u.area)) && (!u.work || WORK[u.work][1](p, S.today)) && (!u.flag || ['late', 'check'].includes(worst(S, p)?.level)));
  return h`<div class="wrap">${head('Projects and programmes', 'What was approved, what was released, what was spent, and what people see on the ground.')}
   <div class="filters"><label for="q">Search<input type="search" id="q" data-ui="q" value="${u.q || ''}" placeholder="Name, sector or place"></label>
   <label for="area">Place<select id="area" data-ui="area">${opts([['national', 'National'], ...D.areas.filter(a => D.projects.some(p => p.area_id === a.id)).map(a => [a.id, a.name])], u.area, 'Everywhere')}</select></label>
   <label for="sector">Sector<select id="sector" data-ui="sector">${opts([...new Set(D.projects.map(p => p.sector))].sort().map(s => [s, s]), u.sector, 'All sectors')}</select></label>
   <label for="fund">Paid for by<select id="fund" data-ui="fund">${opts(Object.entries(FUND), u.fund, 'Any source')}</select></label>
   <label for="work">Work<select id="work" data-ui="work">${opts(Object.entries(WORK).map(([k, [t]]) => [k, t]), u.work, 'Any stage')}</select></label>
   <label class="tick" for="flag"><input type="checkbox" id="flag" data-ui="flag" ${u.flag && 'checked'}>Only late or unexplained</label></div>
   <div id="results">${results(S, list)}</div></div>`;
}
const amounts = (D, list) => { const t = { approved: 0, contract: 0 }; let none = 0; for (const p of list) { const m = R.projectMoney(D, p); if (m.basis) t[m.basis] += m.approved; else none++; } return [t.approved && `${K(t.approved)} approved`, t.contract && `${K(t.contract)} in contracts`, none && `${none} with no amount published`].filter(Boolean).join(', '); };
const results = (S, list) => h`<p class="sub">${list.length} ${list.length === 1 ? 'project' : 'projects'}, ${amounts(S.D, list)}</p>${list.length ? h`<div class="cards">${list.slice(0, S.ui.more || 60).map(p => card(S, p))}</div>${list.length > (S.ui.more || 60) && h`<button data-act="more">Show more</button>`}` : empty('Nothing matches', 'Try fewer filters.')}`;

function reportItem(S, r, p) {
  const { D, me } = S, img = r.photo && S.photoUrl(r.photo), ok = R.isConfirmed(D, r), mineOffice = me.role === 'official' && me.position_id === p.position_id;
  return h`<li><p class="meta">Visited ${fmtDate(r.visited_on)}${r.percent != null ? ` · saw ${r.percent}% done` : ''}</p><p>${r.body}</p>${img && h`<img src="${img}" alt="Photo sent with this report" loading="lazy">`}
   <div class="row">${r.status === 'pending' ? tag('gap', 'Waiting for review') : r.status === 'rejected' ? tag('late', 'Not published') : ok ? tag('good', 'Confirmed') : tag('info', `${Math.max(0, D.settings.confirmations_needed - r.agree + r.disagree)} more needed to confirm`)}<span class="meta">${r.agree} agree, ${r.disagree} disagree</span>
   ${me.role === 'monitor' && r.status === 'published' && !me.confirmed?.includes(r.id) && h`<button data-act="confirm" data-id="${r.id}" data-yes="1">I saw the same</button><button data-act="confirm" data-id="${r.id}">I saw something else</button>`}</div>
   ${r.status === 'rejected' && h`<p class="meta">Reason: ${r.note}</p>`}${r.reply && h`<blockquote><b>The office replied</b> ${r.reply}</blockquote>`}
   ${mineOffice && r.status === 'published' && !r.replied_on && h`<form data-form="reply" data-id="${r.id}"><label for="reply-${r.id}">Reply for your office<textarea id="reply-${r.id}" name="text" required minlength="5"></textarea></label><button>Publish reply</button></form>`}</li>`;
}
function questionItem(S, q) {
  const { D, today, me } = S, pos = find(D.positions, q.position_id), late = q.status === 'published' && !q.answered_on && q.due_date < today;
  return h`<li><p class="meta">Asked ${fmtDate(q.asked_on)} to the ${link('office-' + q.position_id, pos?.title)}</p><p>${q.body}</p>${q.answered_on ? h`<blockquote><b>Answered ${fmtDate(q.answered_on)}</b> ${q.answer}</blockquote>` : q.status === 'pending' ? tag('gap', 'Waiting for review') : q.status === 'rejected' ? h`${tag('late', 'Not published')} <span class="meta">Reason: ${q.note}</span>` : late ? tag('late', `No answer, ${R.daysBetween(q.due_date, today)} days past the deadline`) : tag('info', `Answer due ${fmtDate(q.due_date)}`)}
   ${me.role === 'official' && me.position_id === q.position_id && q.status === 'published' && !q.answered_on && h`<form data-form="answer" data-id="${q.id}"><label for="ans-${q.id}">Answer for your office<textarea id="ans-${q.id}" name="text" required minlength="5"></textarea></label><button>Publish answer</button></form>`}</li>`;
}
const askForm = (S, position_id, project_id) => h`<form data-form="ask" data-pos="${position_id}" data-project="${project_id || ''}"><label for="ask-body">Ask a public question<textarea id="ask-body" name="text" required minlength="10" maxlength="1000"></textarea></label><p class="meta">Your name is not shown. Once an editor publishes it, the office has ${S.D.settings.question_days} days to answer.</p><button class="btn">Send question</button></form>`;

export function project(S, id) {
  const { D, today, me } = S, p = find(D.projects, id); if (!p) return missing();
  const m = R.projectMoney(D, p), c = R.communityProgress(D, p), pos = find(D.positions, p.position_id), checks = R.projectChecks(D, p, today), ms = by(D.milestones, 'project_id', id).sort((a, b) => a.due_date.localeCompare(b.due_date)), rs = by(D.reports, 'project_id', id).sort((a, b) => b.visited_on.localeCompare(a.visited_on)), qs = by(D.questions, 'project_id', id), can = me.role === 'editor' || me.role === 'admin', office = me.role === 'official' && me.position_id === p.position_id;
  const kinds = { release: 'Released', spend: 'Spent', budget_change: 'Budget changed' };
  return h`<div class="wrap">${head(p.title, p.description, h`<p class="meta">${p.place && `${p.place}, `}${where(D, p)} · ${p.sector} · ${FUND[p.funding]}${p.donor_id ? `, ${find(D.institutions, p.donor_id)?.name}` : ''}</p><div class="row">${sampleTag(p)}${followBtn(S, 'project', id)}${link('report-' + id, 'Report what you see', 'btn')}${S.grievances && link('grievance-' + id, 'Make a private complaint')}</div>`)}
   ${checks.length > 0 && h`<ul class="alerts">${checks.map(a => h`<li class="alert"><div>${tag(a.level)}<b>${a.title}</b><span>${a.body}</span></div></li>`)}</ul>`}
   <div class="two"><section><h2>The money</h2>${trail(m, p)}${p.contractor && h`<p>Contractor: ${p.contractor}</p>`}${m.approved !== m.original && h`<p>First approved at ${K(m.original)}, changed since by ${K(m.approved - m.original)}.</p>`}<p class="fine">${p.source_id ? 'Source' : 'Approval'}: ${p.approval_url ? src(p.approval_ref, p.approval_url) : p.approval_ref}</p>
     ${m.entries.length > 0 && h`<details><summary>Every payment on record</summary><div class="scroll"><table><thead><tr><th>Date</th><th>What</th><th class="n">Amount</th><th>Document</th></tr></thead><tbody>${[...m.entries].sort((a, b) => b.on_date.localeCompare(a.on_date)).map(e => h`<tr><td>${fmtDate(e.on_date)}</td><td>${kinds[e.kind]}</td><td class="n">${K(+e.amount)}</td><td>${e.url ? src(e.ref || 'Document', e.url) : e.ref || 'None recorded'}</td></tr>`)}</tbody></table></div></details>`}</section>
   <section><h2>The work</h2>${p.progress == null && !c ? empty('No progress reported', 'Nobody has said how far this has got.') : h`${p.progress != null && bar(p.source_id ? 'The government dashboard says' : 'The office says', p.progress, 100, p.progress + '%')}${c ? bar('The community saw', c.percent, 100, c.percent + '%', { cls: 'b' }) : h`<p class="meta">No confirmed community visit with an estimate yet.</p>`}`}
     ${p.source_id && h`<p class="fine">Planned ${fmtDate(p.start_date) || 'start not given'} to ${fmtDate(p.end_date) || 'no end date given'}</p>`}${p.progress_date && h`<p class="fine">${p.source_id ? 'Dashboard' : 'Office'} update ${fmtDate(p.progress_date)}${c ? `, community visit ${fmtDate(c.on)}` : ''}</p>`}${pos && h`<p>Responsible: ${link('office-' + pos.id, pos.title)}${pos.holder ? `, ${pos.holder}` : ''}</p>`}
     ${(office || can) && h`<form data-form="progress" data-id="${id}" class="inline"><label for="prog">Percent done now<input id="prog" name="n" type="number" min="0" max="100" required value="${p.progress ?? ''}"></label><button>Update</button></form>`}</section></div>
   ${ms.length > 0 && h`<section><h2>Milestones</h2><ol class="steps">${ms.map(s => { const late = !s.done_date && s.due_date < today; return h`<li>${s.done_date ? tag('good', `Delivered ${fmtDate(s.done_date)}`) : late ? tag('late', `Due ${fmtDate(s.due_date)}`) : tag('info', `Due ${fmtDate(s.due_date)}`)}<b>${s.title}</b><span class="meta">${s.done_date ? s.evidence || 'No evidence recorded' : find(D.positions, s.position_id)?.title}</span>
     ${!s.done_date && (can || me.role === 'official' && me.position_id === s.position_id) && h`<form data-form="milestone" data-id="${s.id}" class="inline"><label for="ev-${s.id}">Proof it was delivered<input id="ev-${s.id}" name="text" required minlength="5"></label><button>Mark delivered</button></form>`}</li>`; })}</ol></section>`}
   <div class="two"><section><h2>What people saw</h2>${rs.length ? h`<ul class="list">${rs.map(r => reportItem(S, r, p))}</ul>` : empty('No visits yet', 'Be the first to report what you see.')}</section>
   ${(pos || qs.length > 0) && h`<section><h2>Questions</h2>${qs.length > 0 && h`<ul class="list">${qs.map(q => questionItem(S, q))}</ul>`}${pos && (me.signedIn ? askForm(S, pos.id, id) : signInNote('ask a question'))}</section>`}</div></div>`;
}
const signInNote = what => h`<p>${link('me', 'Sign in')} to ${what}.</p>`;

const goalCard = (S, i) => { const x = R.indicatorForecast(i, S.D.readings); return h`<a class="card" href="#goal-${i.id}"><span class="meta">${i.pillar} ${sampleTag(i)}</span><b>${i.name}</b><span class="big">${x ? fmtNum(x.last.value) : 'No data'}<small> ${i.unit}, ${x?.last.year}</small></span><span>${x?.target != null ? `Goal ${fmtNum(x.target)} by ${x.year}. At this pace: ${fmtNum(x.projected)}.` : 'No goal recorded.'}</span>${x?.target != null && (x.onTrack || x.metNow ? tag('good', 'On track') : x.good ? tag('check', 'Too slow') : tag('late', 'Wrong direction'))}</a>`; };
export function goals(S) {
  const xs = S.D.indicators.map(i => R.indicatorForecast(i, S.D.readings)).filter(x => x?.target != null), on = xs.filter(x => x.onTrack || x.metNow).length;
  return h`<div class="wrap">${head(`${on} of ${xs.length} tracked goals will be met by 2030 at today’s pace`, 'Each forecast carries the pace of about the last ten years forward to the goal year.')}<div class="cards">${S.D.indicators.map(i => goalCard(S, i))}</div></div>`;
}
export function goal(S, id) {
  const { D, ui: u } = S, i = find(D.indicators, id); if (!i) return missing(); const speed = u.speed ?? 1, x = R.indicatorForecast(i, D.readings, speed), base = R.indicatorForecast(i, D.readings);
  if (!x) return h`<div class="wrap">${head(i.name, 'At least two readings are needed for a forecast.')}</div>`;
  const vals = [...x.r.map(r => r.value), x.projected, x.target ?? 0], raw = Math.max(...vals), st = [1, 2, 2.5, 5, 10, 20, 25, 50, 100].find(s => s * 4 >= raw) || Math.ceil(raw / 400) * 100, top = st * 4, x0 = x.r[0].year;
  const pos = find(D.positions, i.position_id), step = x.year - x0 > 24 ? 10 : 5, xt = []; for (let y = Math.ceil(x0 / step) * step; y <= x.year; y += step) xt.push([y, y]);
  const verdict = x.target == null ? '' : base.onTrack ? `On track to reach ${fmtNum(x.target)} by ${x.year}` : !base.good ? 'Moving the wrong way' : `On this pace the goal is reached in ${base.reach > 2100 ? 'more than 70 years' : base.reach}, not ${x.year}`;
  return h`<div class="wrap">${head(i.name, h`${verdict}. ${x.target != null && !base.onTrack && base.times ? `Meeting it would take ${fmtNum(base.times)} times the current pace.` : ''}`, h`<div class="row">${followBtn(S, 'indicator', id)}</div>`)}
   <section>${chart({ id: 'c-goal', label: `${i.name}, readings and forecast`, xs: [x0, x.year], ys: [0, top], xt, yt: [0, 1, 2, 3, 4].map(k => [st * k, fmtNum(st * k)]), left: 40,
     series: [{ name: 'Survey reading', cls: 'a', pts: x.r.map(r => [r.year, r.value]) }, { name: speed === 1 ? 'At the current pace' : `At ${fmtNum(speed)} times the current pace`, cls: 'b', dash: true, pts: [[x.last.year, x.last.value], [x.year, x.projected]], end: fmtNum(x.projected) }], goal: x.target != null && { y: x.target, text: `Goal: ${fmtNum(x.target)}` }, fx: y => String(y), fy: v => R.withUnit(v, i.unit) })}
   ${base.good && h`<div class="panel"><label for="speed">What if progress were faster? <output>${fmtNum(speed)} times today’s pace</output><input type="range" id="speed" data-ui="speed" min="0" max="${Math.max(5, Math.min(60, Math.ceil((base.times || 1) * 1.2)))}" step="0.1" value="${speed}"></label><p>${i.name} would be at <b>${R.withUnit(x.projected, i.unit)}</b> in ${x.year}.</p></div>`}
   <p class="fine">Readings: ${x.last.source}. Goal: ${i.target_source}. Pace: ${fmtNum(x.from.value)} in ${x.from.year} to ${fmtNum(x.last.value)} in ${x.last.year}.</p>${pos && h`<p>Responsible: ${link('office-' + pos.id, pos.title)}</p>`}</section></div>`;
}

const ratio = (label, n, of, none) => of ? bar(label, n, of, `${n} of ${of}`) : h`<p class="meta">${none}</p>`;
function officeRow(S, p) { const r = R.officeRecord(S.D, p, S.today), late = r.answers.of - r.answers.n; return h`<li><a href="#office-${p.id}"><b>${p.title}</b> ${sampleTag(p)}<span class="meta">${p.holder || 'Holder not recorded'}${p.area_id ? ` · ${find(S.D.areas, p.area_id)?.name}` : ''}</span></a>${late > 0 && tag('late', `${late} unanswered`)}</li>`; }
export function people(S) {
  const u = S.ui, q = (u.pq || '').toLowerCase(), list = S.D.positions.filter(p => !q || `${p.title} ${p.holder || ''} ${find(S.D.areas, p.area_id)?.name || ''}`.toLowerCase().includes(q));
  return h`<div class="wrap">${head('Who is responsible', 'Each office carries its own record: work due, questions put to it, and promises made. The record stays with the office when the holder changes.')}<div class="filters"><label for="pq">Search<input type="search" id="pq" data-ui="pq" value="${u.pq || ''}" placeholder="Office, name or place"></label></div>
   <div id="results">${Object.entries(KIND).map(([k, t]) => { const l = list.filter(p => p.kind === k); return l.length > 0 && h`<section><h2>${t}</h2><ul class="list">${l.map(p => officeRow(S, p))}</ul></section>`; })}${!list.length && empty('Nobody matches', 'Try another name or place.')}</div></div>`;
}
export function office(S, id) {
  const { D, me } = S, p = find(D.positions, id); if (!p) return missing(); const r = R.officeRecord(D, p, S.today), qs = by(D.questions, 'position_id', id), cs = by(D.commitments, 'position_id', id), gs = by(D.indicators, 'position_id', id);
  return h`<div class="wrap">${head(p.title, `${p.holder ? `${p.holder}, since ${fmtDate(p.holder_since)}` : 'The current holder is not recorded.'}`, h`<p class="meta">${find(D.institutions, p.institution_id)?.name || KIND[p.kind]}${p.area_id ? ` · ${find(D.areas, p.area_id)?.name}` : ''}</p><div class="row">${sampleTag(p)}${followBtn(S, 'position', id)}</div>`)}
   <section><h2>The record</h2>${ratio('Milestones delivered', r.delivered.n, r.delivered.of, 'No milestones have come due.')}${r.delivered.n > 0 && ratio('Delivered on time', r.delivered.onTime, r.delivered.n)}${ratio('Questions answered', r.answers.n, r.answers.of, 'No questions have passed their deadline.')}${ratio('Promises kept', r.promises.n, r.promises.of, 'No promises have come due.')}</section>
   ${cs.length > 0 && h`<section><h2>Promises</h2><ul class="list">${cs.map(c => h`<li><p>${c.body}</p><p class="meta">Made ${fmtDate(c.made_on)}, ${c.source}</p>${c.kept_on ? tag('good', `Kept ${fmtDate(c.kept_on)}: ${c.evidence}`) : c.due_date < S.today ? tag('late', `Due ${fmtDate(c.due_date)}`) : tag('info', `Due ${fmtDate(c.due_date)}`)}</li>`)}</ul></section>`}
   ${gs.length > 0 && h`<section><h2>National goals</h2><div class="cards">${gs.map(i => goalCard(S, i))}</div></section>`}
   ${r.projects.length > 0 && h`<section><h2>Projects</h2><div class="cards">${r.projects.map(x => card(S, x))}</div></section>`}
   <section><h2>Questions</h2>${qs.length > 0 && h`<ul class="list">${qs.map(q => questionItem(S, q))}</ul>`}${me.signedIn ? askForm(S, id) : signInNote('ask a question')}</section></div>`;
}

export function alerts(S) {
  const mine = S.mineAlerts, all = S.ui.scope === 'all', list = all ? S.alerts : mine;
  return h`<div class="wrap">${head('Alerts', all ? 'Everything the checks find today.' : 'About the places, projects and offices you follow, plus national news.')}
   <div class="row seg"><button data-act="scope" data-v="mine" aria-pressed="${!all}">Yours (${mine.length})</button><button data-act="scope" data-v="all" aria-pressed="${all}">Everything (${S.alerts.length})</button>${link('me', 'Choose what you hear about')}</div>
   ${list.length ? h`<ul class="alerts">${list.slice(0, 100).map(a => alertRow(a, !S.me.read.includes(a.key)))}</ul>` : empty('Nothing new', 'Follow a district, project or office to hear when something changes.')}</div>`;
}
export function report(S, id) {
  const { D, me, draft = {} } = S, sel = id || draft.project_id;
  if (!me.signedIn) return h`<div class="wrap narrow">${head('Report what you see')}${signInNote('send a report')}</div>`;
  return h`<div class="wrap narrow">${head('Report what you see', 'Say what is there, not who is to blame. Your name is never shown, and photos are stripped of location before they are sent.')}
   <form data-form="report" id="report-form"><label for="r-project">Project<select id="r-project" name="project_id" required>${opts(D.projects.filter(p => p.status !== 'planned').map(p => [p.id, `${where(D, p)}: ${p.title}`]).sort((a, b) => a[1].localeCompare(b[1])), sel, 'Choose a project')}</select></label>
   <label for="r-date">When were you there?<input type="date" id="r-date" name="visited_on" required max="${S.today}" value="${draft.visited_on || ''}"></label>
   <label for="r-body">What did you see?<textarea id="r-body" name="body" required minlength="10" maxlength="2000" rows="5">${draft.body || ''}</textarea></label>
   <label for="r-pct">How much of the work looks done? Leave blank if you can’t tell.<input type="number" id="r-pct" name="percent" min="0" max="100" inputmode="numeric" placeholder="Percent" value="${draft.percent || ''}"></label>
   <label for="r-photo">Photo<input type="file" id="r-photo" name="photo" accept="image/*"></label>
   <label class="tick" for="r-concern"><input type="checkbox" id="r-concern" name="concern" ${draft.concern && 'checked'}>Something is wrong and needs attention</label><button class="btn">Send report</button></form>
   <p class="meta">An editor reviews each report. If one is turned down, the reason goes on the public record.</p>${S.outbox > 0 && h`<p>${tag('gap', `${S.outbox} waiting for a connection`)}</p>`}</div>`;
}

const STAGE = { registered: 'Received', classified: 'Received', referred: 'Sent to the officer who will handle it', under_investigation: 'Being looked into', resolved: 'Resolved', feedback_given: 'Resolved', closed: 'Closed' };
export function grievance(S, id) {
  const { D, ui: u } = S, g = S.grievance, p = id && find(D.projects, id);
  return h`<div class="wrap narrow">${head('Make a private complaint', 'For problems you do not want to report in public, such as bribery, unfair treatment, unpaid wages or lost land.')}
   <section class="panel"><h2>If someone is in danger or has been abused</h2><p>Do not use this form. Go to the nearest police Victim Support Unit or One-Stop Centre, or call the helpline on <a href="tel:116">116</a>.</p></section>
   ${g?.filed ? h`<section class="panel"><h2>Your complaint was received</h2><p>Keep both of these. They are the only way to follow it here, and we can’t find them again for you.</p><p>Case number <b>${g.filed.reference}</b></p><p>Secret code <b>${g.filed.code}</b></p><div class="row"><button data-act="copy" data-text="${g.filed.reference} ${g.filed.code}">Copy both</button><button data-act="again">Make another complaint</button></div>${g.filed.due_at && h`<p>An answer is due by ${fmtDate(g.filed.due_at)}.</p>`}</section>`
    : S.grievances ? h`<form data-form="grievance"><input type="hidden" name="project_id" value="${p ? p.id : ''}">${p ? h`<p>About: ${link('project-' + p.id, p.title)}</p>` : h`<label for="g-area">Council<select id="g-area" name="area_id">${opts(D.areas.filter(a => !a.sample).map(a => [a.id, a.name]), '', 'Not sure, or national')}</select></label>`}
     <label for="g-kind">What is it about?<select id="g-kind" name="kind" required>${opts([['corruption', 'Bribery, corruption or fraud'], ['conduct', 'Unfair treatment by staff or leaders'], ['service', 'Poor work or service'], ['wages', 'Wages or working conditions'], ['land', 'Land, property or access'], ['information', 'Information was refused'], ['general', 'Something else']], '', 'Choose')}</select></label>
     <label for="g-body">What happened?<textarea id="g-body" name="description" required minlength="20" maxlength="4000" rows="6"></textarea></label>
     <label for="g-village">Village or area<input id="g-village" name="village" maxlength="120"></label>
     <label for="g-name">Your name. You can leave this blank.<input id="g-name" name="name" maxlength="100" autocomplete="off"></label>
     <label for="g-phone">Phone number, if you want a call. You can leave this blank.<input id="g-phone" name="phone" type="tel" maxlength="20" autocomplete="off"></label>
     <button class="btn">Send complaint</button></form><p class="meta">It goes to the grievance system (HGRM) that officers use. This tracker does not keep a copy and nothing appears in public.</p>`
    : h`<section>${empty('Online complaints are not open yet', 'They will open once the grievance system is connected. Until then, take a complaint to your village, area or district grievance committee.')}</section>`}
   ${S.grievances && h`<section><h2>Follow a complaint</h2><form data-form="follow" class="grid"><label for="f-ref">Case number<input id="f-ref" name="reference" required placeholder="HGRM-2026-000123" autocomplete="off"></label><label for="f-code">Secret code<input id="f-code" name="code" required placeholder="NBT-…" autocomplete="off"></label><button>Check</button></form>
    ${g?.found && h`<div role="status"><p>${tag(['resolved', 'closed', 'feedback_given'].includes(g.found.status) ? 'good' : 'info', STAGE[g.found.status] || 'In progress')}</p><p>Received ${fmtDate(g.found.registered_at)}.${g.found.due_at && !g.found.resolved_at ? ` An answer is due by ${fmtDate(g.found.due_at)}.` : ''}</p>${g.found.resolution_summary && h`<blockquote><b>Outcome</b> ${g.found.resolution_summary}</blockquote>`}</div>`}</section>`}</div>`;
}

export function record(S) {
  if (!S.D.record) return h`<div class="wrap">${head('The public record')}<p>Loading the record…</p></div>`;
  const rows = S.D.record.slice(-(S.ui.recordN || 40)).reverse(), last = S.D.record.at(-1), T = { settings: 'Settings', areas: 'Council', institutions: 'Institution', positions: 'Office', fiscal: 'Budget line', council_budgets: 'Council budget', releases: 'Fund release', indicators: 'Goal', readings: 'Survey reading', projects: 'Project', money: 'Payment', milestones: 'Milestone', commitments: 'Promise', reports: 'Community report', questions: 'Question' }, W = { insert: 'added', update: 'changed', delete: 'removed' };
  return h`<div class="wrap">${head('The public record', 'Every addition and change is written here with a fingerprint built from the entry before it. Altering an old entry breaks every fingerprint after it.')}
   <section class="panel"><p><b>Latest fingerprint, entry ${last?.seq || 0}</b></p><p class="hash">${last?.hash || 'None yet'}</p><p>Write it down, print it or read it out at a public meeting. If history is ever rewritten, it will no longer match.</p><div class="row"><button class="btn" data-act="verify">Check the whole record</button><button data-act="copy" data-text="${last?.hash || ''}">Copy fingerprint</button></div><p id="verdict" role="status">${S.verdict}</p></section>
   <ul class="list">${rows.map(r => { let b; try { b = JSON.parse(r.body); } catch { b = { row: {} }; } return h`<li><details><summary><b>${T[b.table] || b.table} ${W[b.did] || b.did}</b> <span class="meta">${fmtDate(b.at || '')} by ${b.by}, entry ${r.seq}</span></summary><pre>${JSON.stringify(b.row, null, 1)}</pre><p class="hash">${r.hash}</p></details></li>`; })}</ul>${S.D.record.length > rows.length && h`<button data-act="moreRecord">Show earlier entries</button>`}</div>`;
}

const showPw = S => h`<label class="tick" for="show-pw"><input type="checkbox" id="show-pw" data-ui="showPw" ${S.ui.showPw && 'checked'}>Show password</label>`;
const passwordForm = S => h`<section ${S.newPw && 'class=panel'}><h2>${S.newPw ? 'Choose a new password' : 'Change your password'}</h2><form data-form="password"><label for="new-pw">New password, at least 8 characters<input id="new-pw" name="password" type="${S.ui.showPw ? 'text' : 'password'}" required minlength="8" autocomplete="new-password"></label>${showPw(S)}<button class="${S.newPw ? 'btn' : ''}">Save password</button></form></section>`;

export function me(S) {
  const { me, D } = S, f = me.follows, nm = x => ({ project: () => find(D.projects, x.ref_id)?.title, area: () => find(D.areas, x.ref_id)?.name, position: () => find(D.positions, x.ref_id)?.title, indicator: () => find(D.indicators, x.ref_id)?.name })[x.kind]() || 'Removed item';
  const ROLES = [['citizen', 'Citizen'], ['monitor', 'Community monitor'], ['official', 'Office holder'], ['editor', 'Editor']];
  return h`<div class="wrap narrow">${head(me.signedIn ? 'You and your alerts' : 'Sign in', !me.signedIn && 'You can read everything without an account. An account lets you follow, report and ask.')}
   ${!me.signedIn ? h`<form data-form="signin"><label for="email">Email<input id="email" name="email" type="email" required autocomplete="email"></label><label for="pw">Password<input id="pw" name="password" type="${S.ui.showPw ? 'text' : 'password'}" required minlength="8" autocomplete="current-password"></label>${showPw(S)}<div class="row"><button class="btn" name="how" value="in">Sign in</button><button name="how" value="up">Create account</button><button name="how" value="forgot" formnovalidate>Forgot password?</button></div></form><details><summary>The email link opened a broken page</summary><form data-form="link"><p>Copy the whole address from the top of that page and paste it here.</p><label for="link">Address of the broken page<input id="link" name="link" required autocomplete="off"></label><button>Continue</button></form></details>` : h`
   ${S.live ? h`<p>${me.email}, ${me.role}. <button data-act="signout">Sign out</button></p>${S.newPw && passwordForm(S)}` : h`<section class="panel"><h2>Try each side</h2><p>This preview keeps your changes in this browser only.</p><label for="role">Use the tracker as<select id="role" data-act-change="role">${opts(ROLES, me.role)}</select></label>${me.role === 'official' && h`<label for="as-pos">Office<select id="as-pos" data-act-change="office">${opts(D.positions.filter(p => p.sample).map(p => [p.id, p.title]), me.position_id)}</select></label>`}<button data-act="reset">Clear my changes</button></section>`}
   <section><h2>Phone notifications</h2>${S.push === 'on' ? h`<p>${tag('good', 'On for this device')}</p><div class="row"><button data-act="testpush">Send a test</button><button data-act="pushoff">Turn off</button></div>` : S.push === 'denied' ? h`<p>Notifications are blocked for this site in your browser settings.</p>` : S.push === 'none' ? h`<p>They work once the tracker is installed on a phone from its own web address. Alerts still show inside the app here.</p>` : h`<p>Get alerts even when the tracker is closed.</p><button class="btn" data-act="pushon">Turn on notifications</button>`}${S.canInstall && h`<p><button data-act="install">Install on this device</button></p>`}</section>
   <section><h2>What to tell you about</h2>${Object.entries(R.ALERT_TYPES).map(([k, t]) => h`<label class="tick" for="pref-${k}"><input type="checkbox" id="pref-${k}" data-act-change="pref" data-k="${k}" ${me.prefs[k] !== false && 'checked'}>${t}</label>`)}</section>
   <section><h2>What you follow</h2><label for="follow-area">Add a council<select id="follow-area" data-act-change="followArea">${opts(D.areas.filter(a => !f.some(x => x.kind === 'area' && x.ref_id === a.id)).map(a => [a.id, a.name]), '', 'Choose')}</select></label>${f.length ? h`<ul class="list">${f.map(x => h`<li class="between"><span>${nm(x)}</span><button data-act="follow" data-kind="${x.kind}" data-id="${x.ref_id}">Stop</button></li>`)}</ul>` : h`<p>Nothing yet. Use Follow on any project, council, office or goal.</p>`}</section>${S.live && !S.newPw && passwordForm(S)}`}</div>`;
}

export const CSV = ['title', 'sector', 'council', 'funding', 'donor', 'responsible_office', 'approved_amount', 'approval_ref', 'approval_url', 'start_date', 'end_date', 'description'];
export function manage(S) {
  const { D, me, ui: u } = S; if (!['editor', 'admin'].includes(me.role)) return h`<div class="wrap">${head('Manage', 'Only editors can use this page.')}${!S.live && h`<p>${link('me', 'Switch to editor')} to try it.</p>`}</div>`;
  const wait = [...D.reports.filter(r => r.status === 'pending').map(r => ({ t: 'reports', x: r, on: find(D.projects, r.project_id)?.title, img: r.photo && S.photoUrl(r.photo) })), ...D.questions.filter(q => q.status === 'pending').map(q => ({ t: 'questions', x: q, on: find(D.positions, q.position_id)?.title }))];
  const pj = D.projects.map(p => [p.id, `${p.title} (${where(D, p)})`]), ps = D.positions.map(p => [p.id, `${p.title}${p.area_id ? ', ' + find(D.areas, p.area_id)?.name : ''}`]), ar = D.areas.map(a => [a.id, a.name]);
  const F = (name, label, type = 'text', o = {}) => h`<label for="m-${name}">${label}${o.list ? h`<select id="m-${name}" name="${name}" ${!o.opt && 'required'}>${opts(o.list, '', o.opt ? 'None' : 'Choose')}</select>` : h`<input id="m-${name}" name="${name}" type="${type}" ${!o.opt && 'required'} ${type === 'number' && h`step="any"`}>`}</label>`;
  const forms = {
    money: ['Payment', [F('project_id', 'Project', '', { list: pj }), F('kind', 'What happened', '', { list: [['release', 'Money released'], ['spend', 'Money spent'], ['budget_change', 'Budget changed']] }), F('amount', 'Amount in kwacha', 'number'), F('on_date', 'Date', 'date'), F('ref', 'Document number'), F('url', 'Link to document', 'url', { opt: 1 })], 'Payments can’t be edited later. To fix a mistake, add a correcting entry with a minus amount.'],
    projects: ['Project', [F('title', 'Title'), F('sector', 'Sector'), F('area_id', 'Council', '', { list: ar, opt: 1 }), F('funding', 'Paid for by', '', { list: Object.entries(FUND) }), F('donor_id', 'Donor', '', { list: D.institutions.filter(i => i.kind === 'donor').map(i => [i.id, i.name]), opt: 1 }), F('position_id', 'Responsible office', '', { list: ps }), F('approved_amount', 'Approved amount in kwacha', 'number'), F('approval_ref', 'Approved in (document)'), F('approval_url', 'Link to approval', 'url', { opt: 1 }), F('start_date', 'Start', 'date'), F('end_date', 'End', 'date'), F('description', 'Description', 'text', { opt: 1 })]],
    milestones: ['Milestone', [F('project_id', 'Project', '', { list: pj }), F('title', 'What will be delivered'), F('due_date', 'Due', 'date'), F('position_id', 'Responsible office', '', { list: ps })]],
    commitments: ['Promise', [F('position_id', 'Who promised', '', { list: ps }), F('project_id', 'Project', '', { list: pj, opt: 1 }), F('body', 'What was promised'), F('made_on', 'Made on', 'date'), F('due_date', 'Due', 'date'), F('source', 'Where it was said')]],
    positions: ['Office', [F('title', 'Office title'), F('kind', 'Type', '', { list: Object.entries(KIND) }), F('area_id', 'Council', '', { list: ar, opt: 1 }), F('holder', 'Current holder', 'text', { opt: 1 }), F('holder_since', 'Since', 'date', { opt: 1 })]],
    institutions: ['Donor or institution', [F('name', 'Name'), F('kind', 'Type', '', { list: ['donor', 'ministry', 'council', 'agency', 'contractor', 'community'].map(x => [x, x[0].toUpperCase() + x.slice(1)]) })]],
    releases: ['Fund release', [F('amount', 'Total released so far this year, in kwacha', 'number'), F('on_date', 'As of', 'date'), F('source', 'Source'), F('source_url', 'Link to source', 'url')], 'Updates the Constituency Development Fund forecast.'],
    readings: ['Goal reading', [F('indicator_id', 'Goal', '', { list: D.indicators.map(i => [i.id, i.name]) }), F('year', 'Year', 'number'), F('value', 'Value', 'number'), F('source', 'Source')]],
  }, k = u.form && forms[u.form] ? u.form : 'money', [, fields, note] = forms[k];
  return h`<div class="wrap">${head('Manage', `Every change here goes on the public record.`)}
   <section><h2>Waiting for review (${wait.length})</h2>${wait.length ? h`<ul class="list">${wait.map(w => h`<li><p class="meta">${w.t === 'reports' ? 'Report' : 'Question'} · ${w.on}</p><p>${w.x.body}</p>${w.img && h`<img src="${w.img}" alt="Photo sent with this report">`}<form data-form="moderate" data-t="${w.t}" data-id="${w.x.id}" class="inline"><label for="why-${w.x.id}">Reason, if turned down<input id="why-${w.x.id}" name="note"></label><button class="btn" name="how" value="published">Publish</button><button name="how" value="rejected">Turn down</button></form></li>`)}</ul>` : h`<p>Nothing is waiting.</p>`}</section>
   <section><h2>Add to the tracker</h2><div class="row seg">${Object.entries(forms).map(([x, [t]]) => h`<button data-act="form" data-v="${x}" aria-pressed="${x === k}">${t}</button>`)}</div><form data-form="add" data-t="${k}" class="grid">${fields}<button class="btn">Add</button></form>${note && h`<p class="meta">${note}</p>`}</section>
   <section><h2>Import projects from a spreadsheet</h2><p>Save the sheet as CSV with these columns: ${CSV.join(', ')}. Council, donor and office must match names already here.</p><form data-form="import"><label for="csv-file">CSV file<input type="file" id="csv-file" accept=".csv,text/csv"></label><label for="csv">Or paste rows<textarea id="csv" name="csv" rows="4"></textarea></label><button>Check and import</button></form><div id="import-result" role="status"></div></section>
   ${me.role === 'admin' && h`<section><h2>Give someone a role</h2><form data-form="role" class="grid">${F('email', 'Their account email', 'email')}${F('role', 'Role', '', { list: ['citizen', 'monitor', 'official', 'editor', 'admin'].map(x => [x, x]) })}${F('position_id', 'Office, for office holders', '', { list: ps, opt: 1 })}<button>Save role</button></form></section>`}</div>`;
}
export function more(S) { return h`<div class="wrap narrow">${head('More')}<ul class="list nav">${[['budget', 'Budget and forecasts'], ['goals', 'National goals'], ['people', 'Who is responsible'], ['record', 'The public record'], ...(S.grievances ? [['grievance', 'Make a private complaint']] : []), ['me', S.me.signedIn ? 'You and your alerts' : 'Sign in'], ...(['editor', 'admin'].includes(S.me.role) ? [['manage', 'Manage']] : [])].map(([to, t]) => h`<li>${link(to, h`<b>${t}</b>`)}</li>`)}</ul></div>`; }
const missing = () => h`<div class="wrap">${head('Not found', 'This item is not in the tracker.')}${link('home', 'Go to the start')}</div>`;
