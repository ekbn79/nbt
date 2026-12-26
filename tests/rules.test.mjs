import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as M from '../app/js/malawi.js'; import { sampleData } from '../app/js/sample.js'; import * as R from '../app/js/rules.js';
const today = '2026-12-26', s = sampleData(today), D = { settings: M.settings };
for (const k of ['areas', 'institutions', 'positions', 'fiscal', 'council_budgets', 'releases', 'indicators', 'readings', 'projects', 'money', 'milestones', 'commitments', 'reports', 'questions']) D[k] = [...(s[k] || []), ...(M[k] || [])];
const near = (a, b, e = 0.5) => assert.ok(Math.abs(a - b) <= e, `${a} is not near ${b}`);

test('council figures add up to the printed national totals', () => {
  const t = k => D.council_budgets.reduce((x, b) => x + b[k], 0) / 1e6;
  near(t('salaries'), 849396); near(t('running'), 109361); near(t('development'), 1145000);
});
test('fund forecast', () => {
  const f = R.fundPace(D, 'CDF', 1145e9);
  assert.equal(f.left, 100); near(f.share * 100, 22.13, 0.01);
  near(f.recent / 1e9, (253.4 - 45.8) / 133, 1e-9); near(f.atRecent / 1e9, 253.4 + 100 * 207.6 / 133, 1e-6); near(f.needed / 1e9, 8.916, 1e-9);
});
test('budget scenario and drift', () => {
  const x = R.drift(D, '2024/25'); near(x.spending * 100, 8.35, 0.01); near(x.revenue * 100, -4.34, 0.01);
  near(R.budgetScenario(D, '2026/27', 0, 0).gap / 1e9, 2852.462, 0.001);
});
test('goal forecasts', () => {
  const g = id => R.indicatorForecast(R.find(D.indicators, id), D.readings);
  const u = g('underfive'); near(u.projected, 48 - 6 * 16 / 9, 1e-9); assert.equal(u.onTrack, false); assert.equal(u.good, true);
  assert.equal(g('stunting').good, false); assert.equal(g('stunting').reach, null); assert.equal(g('electricity').from.year, 2014);
  assert.ok(g('delivery').projected <= 100); assert.equal(g('maternal').onTrack, false);
  near(R.indicatorForecast(R.find(D.indicators, 'electricity'), D.readings, 2).projected, 15.8 + 2 * .39 * 6, 1e-9);
});
test('project checks', () => {
  const c = id => R.projectChecks(D, R.find(D.projects, id), today).map(a => a.title).join('|');
  assert.match(c('sschool'), /days late: Second block roofed/); assert.match(c('sschool'), /without a document/); assert.match(c('sschool'), /Spending is ahead/);
  assert.match(c('slakeside'), /community sees less/); assert.equal(c('swater'), ''); assert.match(c('sroad'), /No progress update/); assert.match(c('fisp'), /No release recorded/);
});
test('money includes later budget changes', () => { const m = R.projectMoney(D, R.find(D.projects, 'slakeside')); assert.equal(m.approved, 2000e6); assert.equal(m.original, 1850e6); });
test('alert keys are unique and stable from one day to the next', () => {
  const a = R.allAlerts(D, today), k = a.map(x => x.key); assert.equal(new Set(k).size, k.length);
  const tomorrow = new Set(R.allAlerts(D, '2026-12-27').map(x => x.key)); for (const x of a.filter(x => x.level === 'late')) assert.ok(tomorrow.has(x.key), x.key);
  assert.ok(a.every(x => /^[\w-]+$/.test(x.link)));
});
test('alerts reach followers only, unless national or switched off', () => {
  const a = R.allAlerts(D, today).find(x => x.type === 'late' && x.area_id === 'chitsanzo');
  assert.equal(R.wants(a, [], {}), false); assert.equal(R.wants(a, [{ kind: 'area', ref_id: 'chitsanzo' }], {}), true); assert.equal(R.wants(a, [{ kind: 'area', ref_id: 'chitsanzo' }], { late: false }), false); assert.equal(R.wants({ type: 'money', national: true }, []), true);
});
test('a changed record entry is found', async () => {
  const rows = []; let prev = ''; for (let i = 1; i <= 4; i++) { const body = `{"n":${i}}`, hash = await R.sha256(prev + '\n' + body); rows.push({ seq: i, body, prev, hash }); prev = hash; }
  assert.equal(await R.checkRecord(rows), null); rows[2].body = '{"n":9}'; assert.deepEqual(await R.checkRecord(rows), { seq: 3 }); assert.deepEqual(await R.checkRecord([rows[0], rows[3]]), { seq: 2 });
});
test('the notification service uses the same rules as the app', () => assert.equal(readFileSync('supabase/functions/_shared/rules.js', 'utf8'), readFileSync('app/js/rules.js', 'utf8')));
