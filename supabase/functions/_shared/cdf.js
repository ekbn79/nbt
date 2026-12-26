// Reads the government's public Constituency Development Fund dashboard (cdf.local.gov.mw).
// Only what the dashboard shows the public is kept. Its page data also holds project budgets it marks as
// not public and people's contact details: those are never copied here.
export const SITE = 'https://cdf.local.gov.mw';
export const listUrl = page => `${SITE}/projects?page=${page}`;
export const detailUrl = id => `${SITE}/projects/${id}/details`;
const CODES = { '&quot;': '"', '&#039;': "'", '&lt;': '<', '&gt;': '>', '&amp;': '&' };

/** The data inside one dashboard page. */
export function pageData(html) {
  const m = html.match(/data-page="([^"]*)"/);
  if (!m) throw new Error('The dashboard page has changed and could not be read.');
  return JSON.parse(m[1].replace(/&(quot|#039|lt|gt|amp);/g, c => CODES[c])).props;
}
/** The projects on one list page, and how many there are in all. */
export function listPage(props) {
  const rows = Object.values(props.projects || {}), { last_page: last, total } = props.projectsPagination || {};
  if (!rows.length || !(last > 0) || !(total > 0)) throw new Error('The project list has changed and could not be read.');
  return { rows, last, total };
}
const tidy = s => (s || '').replace(/\s+/g, ' ').trim().replace(/^"\s*(.*?)\s*"$/, '$1').replace(/[“”]/g, '"').trim();
/** The dashboard stores midnight in Malawi as 22:00 the day before in UTC. */
const localDate = s => s ? new Date(Date.parse(s) + 2 * 36e5).toISOString().slice(0, 10) : null;
const plain = s => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z ]/g, '').replace(/\b(district|city|town|municipal|municipality|council)\b/g, '').replace(/ /g, '');
/** The tracker's council for a dashboard council name, or undefined when there is no single match. */
export function areaFor(areas, name) {
  const urban = /city|municipal|town/i.test(name), same = areas.filter(a => !a.sample && (a.kind !== 'district') === urban && plain(a.name) === plain(name));
  return same.length === 1 ? same[0] : undefined;
}

/** One project from the list, as a row of the tracker's projects table. */
export function toProject(x, areas) {
  const area = areaFor(areas, x.district?.name || ''); if (!area) throw new Error(`No council in the tracker matches “${x.district?.name}”.`);
  const status = /completed|completion|defects|operational/.test(x.status) || Number(x.progress_percentage) >= 100 ? 'completed' : /stalled|abandoned/.test(x.status) ? 'stopped' : 'active';
  const start = localDate(x.start_date), end = localDate(x.end_date), pct = Number(x.progress_percentage);
  return {
    source_id: x.slug, title: tidy(x.title), description: tidy(x.description), sector: x.sector?.name || 'Other', area_id: area.id,
    place: [tidy(x.location), x.constituency?.name && `${x.constituency.name} constituency`].filter(Boolean).join(', '),
    funding: 'government', approved_amount: null, approval_ref: `Constituency Development Fund ${x.financial_year}, government dashboard`, approval_url: detailUrl(x.slug),
    start_date: start, end_date: start && end && end < start ? null : end, status,
    progress: Number.isInteger(pct) && pct >= 0 && pct <= 100 ? pct : null,
  };
}
/** The contract the dashboard publishes on a project's own page, or null when it shows none. */
export function toContract(props) {
  const c = props.approvedContract, n = Number(c?.amount);
  return c && n > 0 ? { contract_amount: n, contractor: tidy(c.contractor_name) || null } : null;
}
