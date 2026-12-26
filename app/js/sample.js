// Invented records that show how the community side works. "Chitsanzo" means "example": there is no such district.
import { addDays } from './rules.js';
export function sampleData(today) {
  const d = n => addDays(today, n), S = { sample: true }, A = 'chitsanzo', M = 1e6;
  const areas = [{ id: A, name: 'Chitsanzo (sample district)', region: 'Sample', kind: 'district', ...S }];
  const institutions = [['scouncil', 'Chitsanzo District Council', 'council'], ['sdonor', 'Sample Development Partner', 'donor'], ['sbuild', 'Sample Builders Ltd', 'contractor'], ['svdc', 'Chitsanzo Village Development Committee', 'community']].map(([id, name, kind]) => ({ id, name, kind, ...S }));
  const positions = [['sdc', 'District Commissioner', 'government', 'scouncil', 'A. Mwachitsanzo', -420], ['sworks', 'Director of Public Works', 'government', 'scouncil', 'B. Mwachitsanzo', -610], ['shealth', 'Director of Health Services', 'government', 'scouncil', 'C. Mwachitsanzo', -300], ['smp', 'Member of Parliament', 'elected', null, 'D. Mwachitsanzo', -460], ['scllr', 'Ward Councillor, Lakeside', 'elected', 'scouncil', 'E. Mwachitsanzo', -460], ['sta', 'Traditional Authority', 'community', null, 'F. Mwachitsanzo', -2100], ['svdcchair', 'Village Development Committee chair', 'community', 'svdc', 'G. Mwachitsanzo', -380]]
    .map(([id, title, kind, institution_id, holder, since]) => ({ id, title, kind, institution_id, area_id: A, holder, holder_since: d(since), ...S }));
  const P = (id, title, sector, description, funding, donor_id, position_id, amt, start, end, status, progress, ago) => ({ id, title, sector, description, funding, donor_id, position_id, area_id: A, implementer_id: 'sbuild', approved_amount: amt * M, approval_ref: 'Sample council minute', approval_url: null, approval_date: d(start - 30), start_date: d(start), end_date: d(end), status, progress, progress_date: ago == null ? null : d(-ago), ...S });
  const projects = [
    P('slakeside', 'Lakeside health centre maternity wing', 'Health', 'A 20-bed maternity wing with staff housing.', 'mixed', 'sdonor', 'shealth', 1850, -210, 90, 'active', 70, 12),
    P('sschool', 'Six classrooms at Mango Tree primary', 'Education', 'Two blocks of three classrooms, with latrines and desks.', 'government', null, 'sworks', 420, -240, 25, 'active', 45, 20),
    P('swater', 'Twelve boreholes, upper villages', 'Water', 'Drilling, pumps and trained water committees.', 'donor', 'sdonor', 'sdc', 310, -300, -20, 'completed', 100, 24),
    P('sroad', 'Market road and two bridges', 'Transport', 'Grading 14 km and replacing two bridges.', 'government', null, 'sworks', 1240, -190, 110, 'active', 20, 104),
    P('ssolar', 'Solar power for four clinics', 'Energy', 'Panels, batteries and vaccine fridges.', 'donor', 'sdonor', 'shealth', 265, -120, 60, 'active', 60, 8),
    P('syouth', 'Youth and women enterprise loans', 'Livelihoods', 'Small loans through village savings groups.', 'government', null, 'smp', 180, -130, 95, 'active', 30, 40),
  ];
  let n = 0; const money = [
    ['slakeside', 'release', 700, -200, 'Release warrant 011'], ['slakeside', 'release', 600, -95, 'Release warrant 029'], ['slakeside', 'spend', 520, -150, 'Certificate 1'], ['slakeside', 'spend', 560, -40, 'Certificate 2'], ['slakeside', 'budget_change', 150, -60, 'Council minute 44'],
    ['sschool', 'release', 380, -210, 'Release warrant 012'], ['sschool', 'spend', 190, -170, 'Certificate 1'], ['sschool', 'spend', 130, -65, ''],
    ['swater', 'release', 310, -290, 'Grant transfer 3'], ['swater', 'spend', 302, -30, 'Final account'],
    ['sroad', 'release', 250, -150, 'Release warrant 018'], ['sroad', 'spend', 240, -110, 'Certificate 1'],
    ['ssolar', 'release', 265, -110, 'Grant transfer 5'], ['ssolar', 'spend', 150, -30, 'Delivery note 7'], ['syouth', 'release', 60, -9, 'Release warrant 041'], ['syouth', 'spend', 0.001, -8, 'Bank charge'],
  ].map(([project_id, kind, a, on, ref]) => ({ id: 'sm' + ++n, project_id, kind, amount: a * M, on_date: d(on), ref, url: null, created_at: d(on) }));
  n = 0; const milestones = [
    ['slakeside', 'Foundations and walls', -120, -126, 'shealth', 'Engineer’s certificate 1'], ['slakeside', 'Roof on', -45, -38, 'shealth', 'Engineer’s certificate 2'], ['slakeside', 'Water and power connected', 5, null, 'shealth', ''], ['slakeside', 'Opened to patients', 88, null, 'shealth', ''],
    ['sschool', 'First block finished', -100, -92, 'sworks', 'Handover note'], ['sschool', 'Second block roofed', -34, null, 'sworks', ''], ['sschool', 'Desks delivered', 20, null, 'sworks', ''],
    ['swater', 'Eight boreholes working', -140, -145, 'sdc', 'Pump test sheets'], ['swater', 'Twelve boreholes working', -20, -24, 'sdc', 'Final account and pump tests'],
    ['sroad', 'First bridge replaced', -58, null, 'sworks', ''], ['ssolar', 'Panels delivered', -35, -36, 'shealth', 'Delivery note 7'], ['ssolar', 'Two clinics switched on', 14, null, 'shealth', ''], ['syouth', 'First loans paid', -12, -9, 'smp', 'Bank schedule'],
  ].map(([project_id, title, due, done, position_id, evidence]) => ({ id: 'ss' + ++n, project_id, title, due_date: d(due), done_date: done == null ? null : d(done), position_id, evidence }));
  n = 0; const reports = [
    ['slakeside', 'The roof is on but there is no plaster, no doors and nobody was on site this week.', 45, true, -6, 5, 1, '', null],
    ['sschool', 'One block is in use. The second has walls and no roof. Timber is lying in the rain.', 50, true, -15, 4, 0, '', null],
    ['swater', 'All twelve pumps gave clean water when we visited each village.', 100, false, -18, 6, 0, 'Thank you. The committees now hold the spare parts.', -14],
    ['ssolar', 'Panels are up at two clinics. The fridges are still in boxes.', 55, false, -4, 2, 0, '', null],
    ['sroad', 'The old bridge is still the only way across. There are pegs in the ground, no machines.', 15, true, -10, 1, 0, '', null],
  ].map(([project_id, body, percent, concern, v, agree, disagree, reply, ro]) => ({ id: 'sr' + ++n, project_id, body, percent, concern, visited_on: d(v), photo: null, status: 'published', note: '', agree, disagree, reply, replied_on: ro == null ? null : d(ro), created_at: d(v) }));
  reports.push({ id: 'sr9', project_id: 'syouth', body: 'Our savings group applied in the first week and has not heard back.', percent: null, concern: true, visited_on: d(-1), photo: null, status: 'pending', note: '', agree: 0, disagree: 0, reply: '', replied_on: null, created_at: d(-1) });
  n = 0; const questions = [
    ['sworks', 'sroad', 'When will the first bridge be replaced, and why has work stopped?', -44, -23, '', null], ['sworks', 'sschool', 'What was the K130 million paid in the second payment used for?', -30, -9, '', null],
    ['shealth', 'slakeside', 'Why was the budget raised by K150 million?', -40, -19, 'The septic system was missing from the first drawings. The council approved the change in minute 44.', -25], ['sdc', 'swater', 'Who repairs a pump when it breaks?', -28, -7, 'The village water committee, using parts held at the council store.', -20], ['smp', 'syouth', 'How were the first savings groups chosen?', -8, 13, '', null],
  ].map(([position_id, project_id, body, a, due, answer, ans]) => ({ id: 'sq' + ++n, position_id, project_id, body, asked_on: d(a), due_date: d(due), status: 'published', note: '', answer, answered_on: ans == null ? null : d(ans) }));
  const commitments = [['smp', 'syouth', 'Every ward will have loans paid before the rains.', -120, -30, null, ''], ['sta', null, 'Land for the health centre staff houses will be set aside.', -190, -120, -131, 'Signed land letter'], ['sworks', 'sroad', 'The market road will be passable all year.', -150, 60, null, ''], ['svdcchair', 'swater', 'Each village will elect a water committee.', -260, -160, -170, 'Meeting minutes']]
    .map(([position_id, project_id, body, a, due, kept, evidence], i) => ({ id: 'sc' + (i + 1), position_id, project_id, body, made_on: d(a), due_date: d(due), source: 'Sample public meeting', kept_on: kept == null ? null : d(kept), evidence }));
  return { areas, institutions, positions, projects, money: money.filter(m => m.amount > 5000), milestones, reports, questions, commitments };
}
