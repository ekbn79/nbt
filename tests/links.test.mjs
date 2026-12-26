import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../supabase/functions/_shared/cdf.js';
import * as G from '../supabase/functions/_shared/grievance.js';
import * as R from '../app/js/rules.js';
import * as real from '../app/js/malawi.js';

const COUNCILS = ['Balaka District Council', 'Blantyre City Council', 'Blantyre District Council', 'Karonga Town Council', 'Karonga District Council', 'Kasungu Town Council', 'Kasungu District Council', 'Luchenza Municipality', 'Mangochi Municipal Council', 'M’mbelwa District Council', 'Nkhatabay District Council'];
const row = { slug: 'abc', title: '"Road  to Singo "', description: 'x', status: 'contractor_awarded', budget: '200000000.00', progress_percentage: 40, financial_year: '2026/2027', start_date: '2026-07-31T22:00:00.000000Z', end_date: '2026-11-29T22:00:00.000000Z', location: 'TA Mulalo', sector: { name: 'Transport' }, constituency: { name: 'Dowa Ngala' }, district: { name: 'Dowa District Council' } };

test('dashboard councils match one council each', () => assert.deepEqual(COUNCILS.map(n => C.areaFor(real.areas, n)?.id), ['balaka', 'blantyrecity', 'blantyre', 'karongatown', 'karonga', 'kasungumunicipal', 'kasungu', 'luchenza', 'mangochimunicipal', 'mzimba', 'nkhatabay']));
test('a dashboard project keeps Malawi dates and leaves out the budget it does not publish', () => {
  const p = C.toProject(row, real.areas); assert.equal(p.title, 'Road to Singo'); assert.equal(p.start_date, '2026-08-01'); assert.equal(p.end_date, '2026-11-30'); assert.equal(p.approved_amount, null); assert.ok(!JSON.stringify(p).includes('200000000'));
  assert.throws(() => C.toProject({ ...row, district: { name: 'Nowhere' } }, real.areas), /Nowhere/);
});
test('page data is read with its codes undone once', () => assert.equal(C.pageData('<div data-page="{&quot;props&quot;:{&quot;t&quot;:&quot;a &amp;amp; b&quot;}}">').t, 'a &amp; b'));
test('contract', () => { assert.deepEqual(C.toContract({ approvedContract: { amount: '407320171.05', contractor_name: ' A  B ' } }), { contract_amount: 407320171.05, contractor: 'A B' }); assert.equal(C.toContract({ approvedContract: null }), null); });
test('a dashboard project past its end date is late, and never blamed for unpublished releases', () => {
  const D = { ...real, projects: [{ id: 'p', ...C.toProject(row, real.areas), contract_amount: 5e6 }], money: [], milestones: [], reports: [], settings: { confirmations_needed: 3 } }, a = R.projectChecks(D, D.projects[0], '2026-12-26');
  assert.deepEqual(a.map(x => x.key), ['late:p:end']); const m = R.projectMoney(D, D.projects[0]); assert.equal(m.basis, 'contract'); assert.equal(m.approved, 5e6); assert.equal(R.fundProjects(D, '2026-12-26').over, 1);
});
const form = { action: 'file', code: 'NBT-ABCDEFGH2345', kind: 'corruption', description: 'They asked for money to be hired.', name: 'Ada Banda Phiri', phone: '+265 991 234 567', village: '' };
test('complaint form checks', () => {
  assert.equal(G.checkForm(form), ''); for (const bad of [null, {}, { ...form, code: 'x' }, { ...form, kind: 'constructor' }, { ...form, description: 'short' }, { ...form, phone: 'call me' }, { action: 'status', code: form.code, reference: '../users' }]) assert.notEqual(G.checkForm(bad), '');
});
test('complaint becomes an HGRM case, anonymous when no name is given', () => {
  const c = G.caseFor(form, { project: { title: 'Road', place: 'TA X' }, area: { name: 'Dowa' }, district: 'DA' }); assert.equal(c.case_type, 'GRV_CORRUPTION'); assert.deepEqual(c.complainant, { first_name: 'Ada', last_name: 'Banda Phiri', phone: '+265 991 234 567' }); assert.match(c.description, /Project: Road, TA X/);
  assert.ok(!('complainant' in G.caseFor({ ...form, name: '', phone: '' }, {})));
});
test('council to HGRM district', () => { const d = [{ code: 'MZ', name: 'Mzimba' }, { code: 'LL', name: 'Lilongwe' }, { code: 'NB', name: 'Nkhata Bay' }]; assert.equal(G.placeCode(d, "M'mbelwa (Mzimba)"), 'MZ'); assert.equal(G.placeCode(d, 'Lilongwe City'), 'LL'); assert.equal(G.placeCode(d, 'Nkhata Bay'), 'NB'); assert.equal(G.placeCode(d, 'Dowa'), undefined); });
