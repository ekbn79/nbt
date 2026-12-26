// Turns the tracker's complaint form into an HGRM case. Pure functions, so the tests can use them.
export const KINDS = { corruption: 'GRV_CORRUPTION', conduct: 'GRV_STAFF_CONDUCT', service: 'GRV_SERVICE_DELIVERY', wages: 'GRV_PWP_WAGES', land: 'GRV_LAND_PROPERTY', information: 'GRV_LACK_OF_INFO', general: 'GRV_GENERAL' };
const CODE = /^NBT-[A-Z0-9]{12}$/, REF = /^HGRM-\d{4}-\d{4,8}$/;
const text = v => typeof v === 'string' ? v.trim() : '';

/** What is wrong with a request, in words for the sender, or '' when it is fine. */
export function checkForm(b) {
  if (!b || typeof b !== 'object' || !['file', 'status'].includes(b.action)) return 'Use the form in the tracker.';
  if (!CODE.test(b.code)) return 'That code is not right. It starts with NBT- and has 12 letters or numbers after it.';
  if (b.action === 'status') return REF.test(b.reference) ? '' : 'That case number is not right. It looks like HGRM-2026-000123.';
  if (!Object.hasOwn(KINDS, b.kind)) return 'Choose what the complaint is about.';
  if (text(b.description).length < 20) return 'Say a little more about what happened.';
  if (text(b.description).length > 4000) return 'That is too long. Keep it under 4,000 letters.';
  if (text(b.village).length > 120 || text(b.name).length > 100) return 'The name or village is too long.';
  if (text(b.phone) && !/^\+?[\d ()-]{7,20}$/.test(text(b.phone))) return 'That phone number is not right.';
  return '';
}
const plain = s => s.toLowerCase().replace(/\b(district|city|town|municipal|municipality|council)\b/g, '').replace(/[^a-z]/g, '');
/** HGRM's code for a council's district. City and town councils count as part of their district. "M'mbelwa (Mzimba)" matches either name. */
export function placeCode(districts, name) {
  const names = [name, name.replace(/\(.*\)/, ''), name.match(/\((.*)\)/)?.[1]].filter(Boolean).map(plain);
  return (districts.find(d => plain(d.name) === plain(name)) || districts.find(d => names.includes(plain(d.name))))?.code;
}
export function caseFor(b, { project, area, district }) {
  const about = project ? `Project: ${project.title}${project.place ? `, ${project.place}` : ''}` : '', where = area ? `Council: ${area.name}` : '', name = text(b.name).split(/\s+/).filter(Boolean);
  const complainant = { ...(name.length ? { first_name: name[0], ...(name.length > 1 ? { last_name: name.slice(1).join(' ') } : {}) } : {}), ...(text(b.phone) ? { phone: text(b.phone) } : {}) };
  return { external_ref: b.code, case_type: KINDS[b.kind], description: [text(b.description), about, where].filter(Boolean).join('\n\n'), ...(district ? { district } : {}), ...(text(b.village) ? { village: text(b.village) } : {}), ...(Object.keys(complainant).length ? { complainant } : {}) };
}
/** Only what the sender needs to follow their own complaint. */
export const forSender = c => ({ reference: c.reference, status: c.status, registered_at: c.registered_at, due_at: c.due_at, resolved_at: c.resolved_at, resolution_summary: c.resolution_summary });
