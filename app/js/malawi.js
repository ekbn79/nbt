// Published figures for Malawi. Amounts are in kwacha. Every row names its source.
const bn = 1e9, m = 1e6;
const FIN = { source: 'Approved 2026/27 Financial Statement, Ministry of Finance', source_url: 'https://finance.gov.mw/documents/uploads/2026-06/Doc%203_%202026-27%20Approved%20Financial%20Statement.pdf' };
const UNI = { source: 'National Budget Brief 2026/27, UNICEF Malawi', source_url: 'https://www.unicef.org/malawi/media/13796/file/UNICEF_Malawi_National_BB_2026-27_Web.pdf.pdf' };
const BPS = { ref: '2026-27 Budget Policy Statement, Ministry of Finance', url: 'https://www.finance.gov.mw/documents/uploads/2026-03/Doc%201_2026-27%20Budget%20Policy%20Statement_0.pdf' };
const NYT = { source: 'Local government finance letter of 10 August, reported by Nyasa Times', source_url: 'https://allafrica.com/stories/202608200305.html' };
const M24 = { source: 'Malawi24, 21 December 2026', source_url: 'https://malawi24.com/2026/12/21/k253bn-cdf-payout-leaves-78-outstanding/' };

export const settings = { id: 'main', country: 'Malawi', currency: 'K', fiscal_year: '2026/27', year_start: '2026-04-01', year_end: '2027-03-31', question_days: 21, confirmations_needed: 3 };

const councils = [
  ['balaka', 'Balaka', 'Southern', 'district', 26716648096, 3278873226, 25],
  ['blantyre', 'Blantyre', 'Southern', 'district', 51872538758, 4276620788, 30],
  ['chikwawa', 'Chikwawa', 'Southern', 'district', 27229575656, 4005867575, 35],
  ['chiradzulu', 'Chiradzulu', 'Southern', 'district', 20537977996, 2415447580, 25],
  ['chitipa', 'Chitipa', 'Northern', 'district', 16500282529, 2916115392, 25],
  ['dedza', 'Dedza', 'Central', 'district', 35162702999, 4395198852, 50],
  ['dowa', 'Dowa', 'Central', 'district', 33809019522, 4197940066, 50],
  ['karonga', 'Karonga', 'Northern', 'district', 21026488655, 3030172607, 25],
  ['kasungu', 'Kasungu', 'Central', 'district', 42725151125, 5112519530, 50],
  ['likoma', 'Likoma', 'Northern', 'district', 2326900189, 651125240, 5],
  ['lilongwe', 'Lilongwe', 'Central', 'district', 104387573386, 9156048310, 95],
  ['machinga', 'Machinga', 'Southern', 'district', 29691492860, 3875411340, 40],
  ['mangochi', 'Mangochi', 'Southern', 'district', 43124288960, 5796909253, 60],
  ['mchinji', 'Mchinji', 'Central', 'district', 28672507105, 3763399418, 35],
  ['mzimba', "M'mbelwa (Mzimba)", 'Northern', 'district', 60106012140, 6750924668, 65],
  ['mulanje', 'Mulanje', 'Southern', 'district', 32534304834, 3672500617, 45],
  ['mwanza', 'Mwanza', 'Southern', 'district', 9905828619, 1978132440, 10],
  ['neno', 'Neno', 'Southern', 'district', 12382377715, 1914222801, 15],
  ['nkhatabay', 'Nkhata Bay', 'Northern', 'district', 20344216519, 2993174431, 30],
  ['nkhotakota', 'Nkhotakota', 'Central', 'district', 22170560335, 3340891980, 25],
  ['nsanje', 'Nsanje', 'Southern', 'district', 17690003081, 2573283410, 25],
  ['ntcheu', 'Ntcheu', 'Central', 'district', 30627702776, 3946607143, 40],
  ['ntchisi', 'Ntchisi', 'Central', 'district', 18682539065, 2587128182, 25],
  ['phalombe', 'Phalombe', 'Southern', 'district', 22350121796, 2791497467, 25],
  ['rumphi', 'Rumphi', 'Northern', 'district', 19189892619, 2514212793, 20],
  ['salima', 'Salima', 'Central', 'district', 26909225327, 3200280384, 30],
  ['thyolo', 'Thyolo', 'Southern', 'district', 30012240547, 4130389533, 40],
  ['zomba', 'Zomba', 'Southern', 'district', 42510301160, 4399454635, 45],
  ['blantyrecity', 'Blantyre City', 'Southern', 'city', 41400000, 1608878354, 50],
  ['lilongwecity', 'Lilongwe City', 'Central', 'city', 48600000, 1740602684, 60],
  ['mzuzucity', 'Mzuzu City', 'Northern', 'city', 27000000, 1128671631, 15],
  ['zombacity', 'Zomba City', 'Southern', 'city', 18000000, 761944520, 10],
  ['kasungumunicipal', 'Kasungu Municipal', 'Central', 'municipal', 16200000, 109919462, 5],
  ['luchenza', 'Luchenza Municipal', 'Southern', 'municipal', 14400000, 107651519, 5],
  ['mangochimunicipal', 'Mangochi Municipal', 'Southern', 'municipal', 18000000, 116790240, 5],
  ['karongatown', 'Karonga Town', 'Northern', 'town', 14400000, 121916814, 5],
];
export const areas = councils.map(([id, name, region, kind]) => ({ id, name, region, kind, sample: false }));
export const council_budgets = councils.map(([id, , , , salaries, running, dev]) => ({ id: 'cb' + id, area_id: id, year: '2026/27', salaries, running, development: dev * bn, ...FIN }));

const table = [ // line, 24/25 approved, outturn, 25/26 approved, outturn, 26/27 approved, 27/28, 28/29 projections (K million)
  ['revenue', 4552220, 4354520, 5578445, 5519485, 8126029, 8952905, 9724501],
  ['domestic_revenue', 3383808, 3114131, 4435706, 4536483, 6453957, 7142312, 7858772],
  ['grants', 1168412, 1240389, 1142739, 983002, 1672072, 1810593, 1865730],
  ['spending', 5998833, 6499497, 8076668, 8431538, 10978491, 11559931, 12401863],
  ['wages', 1075232, 1288179, 1532258, 1636517, 1922845, 2085030, 2355033],
  ['interest', 1455690, 1424678, 2171506, 2332197, 2792674, 3208352, 3621892],
  ['development', 1771658, 1756255, 2016152, 1776191, 3392812, 3385763, 3406026],
  ['development_foreign', 1387058, 1310239, 1437639, 1256026, 2033900, 2190150, 2243658],
  ['development_domestic', 384600, 446016, 578513, 520165, 1358912, 1195613, 1162368],
];
const cols = [['2024/25', 'approved'], ['2024/25', 'outturn'], ['2025/26', 'approved'], ['2025/26', 'outturn'], ['2026/27', 'approved'], ['2027/28', 'projection'], ['2028/29', 'projection']];
export const fiscal = table.flatMap(([line, ...v]) => v.map((x, i) => ({ id: `f${i}${line.replace('_', '')}`, year: cols[i][0], line, kind: cols[i][1], amount: x * m, ...FIN })));
for (const [year, line, x] of [['2022/23', 'revenue', 2310], ['2023/24', 'revenue', 2830], ['2022/23', 'spending', 3317], ['2023/24', 'spending', 3788], ['2022/23', 'development', 962], ['2023/24', 'development', 831], ['2022/23', 'wages', 772], ['2023/24', 'wages', 927]])
  fiscal.push({ id: 'u' + year.slice(2, 4) + line, year, line, kind: 'outturn', amount: x * bn, ...UNI });
for (const [line, x] of [['Governance systems, including debt payments', 4527453257388], ['Human capital: education and health', 2744897164382], ['Urbanisation', 1127926055416], ['Agricultural productivity', 924119843258], ['Economic infrastructure', 662357565827], ['Public sector performance', 560052765522], ['Industrialisation', 384798629210]])
  fiscal.push({ id: 'p' + x, year: '2026/27', line: 'pillar:' + line, kind: 'approved', amount: x, ...FIN });

export const releases = [
  { id: 'cdf1', fund: 'CDF', year: '2026/27', on_date: '2026-04-01', amount: 0, source: 'Start of the financial year', source_url: FIN.source_url },
  { id: 'cdf2', fund: 'CDF', year: '2026/27', on_date: '2026-08-10', amount: 45.8 * bn, ...NYT },
  { id: 'cdf3', fund: 'CDF', year: '2026/27', on_date: '2026-12-21', amount: 253.4 * bn, ...M24 },
];

const ministry = [['agriculture', 'Ministry of Agriculture, Irrigation and Water Development'], ['education', 'Ministry of Education, Science and Technology'], ['health', 'Ministry of Health and Sanitation'], ['localgov', 'Ministry of Local Government and Rural Development'], ['energy', 'Ministry responsible for energy'], ['social', 'Ministry responsible for social welfare'], ['finance', 'Ministry of Finance']];
export const institutions = ministry.map(([id, name]) => ({ id, name, kind: 'ministry', sample: false }));
export const positions = ministry.map(([id, name]) => ({ id: 'min' + id, title: 'Minister, ' + name.replace('Ministry of ', '').replace('Ministry responsible for ', ''), kind: 'government', institution_id: id, area_id: null, holder: null, holder_since: null, sample: false }));

const DHS = 'Demographic and Health Survey programme (DHS or malaria survey)';
const ind = [
  ['maternal', 'Mothers dying in childbirth', 'per 100,000 births', 'down', 'Health', 70, 'Government SDG review 2026', 'minhealth', [[2015, 439], [2024, 224]]],
  ['underfive', 'Children dying before age five', 'per 1,000 births', 'down', 'Health', 25, 'Global SDG goal 3.2', 'minhealth', [[1992, 234], [2000, 189], [2004, 133], [2010, 112], [2015, 64], [2024, 48]]],
  ['stunting', 'Young children who are stunted', '%', 'down', 'Nutrition', 25, 'Government SDG review 2026', 'minhealth', [[1992, 55.2], [2000, 54.6], [2004, 52.5], [2010, 47.1], [2015, 37.1], [2024, 37.8]]],
  ['delivery', 'Births in a health facility', '%', 'up', 'Health', 100, 'Universal coverage', 'minhealth', [[1992, 53.6], [2000, 53.3], [2004, 68.7], [2010, 77.7], [2015, 92.8], [2024, 96.9]]],
  ['electricity', 'Homes with electricity', '%', 'up', 'Energy', 100, 'Global SDG goal 7.1', 'minenergy', [[1992, 3.2], [2000, 4.8], [2004, 6.9], [2010, 8.7], [2012, 7.4], [2014, 11.9], [2015, 10.8], [2017, 12.6], [2024, 15.8]]],
  ['water', 'Homes with an improved water source', '%', 'up', 'Water', 100, 'Universal coverage', 'minagriculture', [[1992, 47.2], [2000, 65.2], [2004, 63.6], [2010, 79.8], [2012, 80.7], [2014, 83.1], [2015, 87.2], [2017, 86.3], [2024, 88.5]]],
];
export const indicators = ind.map(([id, name, unit, better, pillar, target, target_source, position_id]) => ({ id, name, unit, better, pillar, target, target_year: 2030, target_source, position_id, sample: false }));
export const readings = ind.flatMap(([id, , , , , , , , r]) => r.map(([year, value]) => ({ id: `r${id}${year}`, indicator_id: id, year, value, source: DHS })));

const nat = [
  ['shirevalley', 'Shire Valley Transformation Project', 'Agriculture', 'agriculture', 241.1, 'Irrigation and farm development in the lower Shire.'],
  ['universities', 'Public universities', 'Education', 'education', 234.3, 'Funding for the public universities.'],
  ['fisp', 'Farm Input Subsidy Programme', 'Agriculture', 'agriculture', 111.45, 'Subsidised farm inputs for the season.'],
  ['medicines', 'Medicines and medical supplies', 'Health', 'health', 108.3, 'Buying medicines and supplies for public facilities.'],
  ['centralhospitals', 'Central hospital operations', 'Health', 'health', 65.7, 'Running costs of the central hospitals.'],
  ['maize', 'Maize purchases', 'Agriculture', 'agriculture', 60, 'Buying maize for food security.'],
  ['studentloans', 'Student loans', 'Education', 'education', 42, 'Loans for students in higher education.'],
  ['irrigation', 'National Irrigation Development Programme', 'Agriculture', 'agriculture', 40, 'New and restored irrigation schemes.'],
  ['freesecondary', 'Free secondary education', 'Education', 'education', 31.7, 'Replacing secondary school fees.'],
  ['districthospitals', 'District hospital operations', 'Health', 'health', 25.3, 'Running costs of the district hospitals.'],
  ['freeprimary', 'Free primary education', 'Education', 'education', 15.9, 'Support to free primary schooling.'],
  ['cashtransfer', 'Social Cash Transfer', 'Social protection', 'social', 7, 'Cash support for the poorest households.'],
];
export const projects = nat.map(([id, title, sector, min, amt, description]) => ({ id, title, description, sector, area_id: null, funding: 'government', donor_id: null, implementer_id: min, position_id: 'min' + min, approved_amount: Math.round(amt * bn), approval_ref: BPS.ref, approval_url: BPS.url, approval_date: null, start_date: '2026-04-01', end_date: '2027-03-31', status: 'active', progress: null, progress_date: null, sample: false }));
