// Tagged template that escapes every value unless it is already marked as markup.
export class Markup { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const put = v => v == null || v === false ? '' : Array.isArray(v) ? v.map(put).join('') : v instanceof Markup ? v.s : esc(v);
export const h = (parts, ...v) => new Markup(parts.reduce((o, p, i) => o + put(v[i - 1]) + p));
const P = {
  home: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z', projects: 'M4 20V9l5-3v14m0-10h6v10m0-14 5 3v11M2 20h20', add: 'M12 5v14M5 12h14', bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4', more: 'M5 7h14M5 12h14M5 17h14',
  late: 'M12 7v6m0 3v.5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', check: 'M12 9v5m0 3v.5M12 3 2 20h20z', gap: 'M4 12h3m3 0h4m3 0h3', info: 'M12 11v6m0-9v.5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', good: 'm5 13 4 4L19 7',
};
export const icon = (n, c = '') => new Markup(`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`);
