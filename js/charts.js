import { h, Markup } from './html.js';
// A line chart with a crosshair, an optional goal line, and a table of the same numbers.
// spec: {id, label, xs:[min,max], ys:[0,max], xt:[[x,text]], yt:[[y,text]], series:[{name,cls,dash,pts:[[x,y]],end}], goal:{y,text}, fx, fy}
const specs = new Map();
export function chart(spec, height = 280) {
  specs.set(spec.id, { ...spec, height });
  const xs = [...new Set(spec.series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b);
  return h`<figure class="chart"><svg id="${spec.id}" data-chart height="${height}" tabindex="0" role="img" aria-label="${spec.label}"></svg>
    ${spec.series.length > 1 && h`<ul class="legend">${spec.series.map(s => h`<li><svg width="26" height="10" aria-hidden="true"><line class="ln ${s.cls} ${s.dash ? 'dash' : ''}" x1="1" x2="25" y1="5" y2="5"/></svg>${s.name}</li>`)}</ul>`}
    <details><summary>Show the numbers</summary><div class="scroll"><table><thead><tr><th></th>${spec.series.map(s => h`<th class="n">${s.name}</th>`)}</tr></thead>
    <tbody>${xs.map(x => h`<tr><th>${spec.fx(x)}</th>${spec.series.map(s => { const p = s.pts.find(p => p[0] === x); return h`<td class="n">${p ? spec.fy(p[1]) : ''}</td>`; })}</tr>`)}</tbody></table></div></details></figure>`;
}
export function drawCharts(root) { for (const s of root.querySelectorAll('svg[data-chart]')) { draw(s); ro.observe(s); } }
const ro = new ResizeObserver(es => es.forEach(e => { if (e.target.isConnected) draw(e.target); else ro.unobserve(e.target); }));
function draw(svg) {
  const c = specs.get(svg.id), W = svg.clientWidth, H = c.height; if (!W || svg.dataset.w === W + '') return; svg.dataset.w = W;
  const L = c.left || 48, R = 14, T = 16, B = 26, X = v => L + (v - c.xs[0]) / (c.xs[1] - c.xs[0]) * (W - L - R), Y = v => H - B - (v - c.ys[0]) / (c.ys[1] - c.ys[0]) * (H - T - B);
  const t = (x, y, s, a = 'middle', k = '') => h`<text x="${x}" y="${y}" text-anchor="${a}" class="${k}">${s}</text>`;
  const step = Math.ceil(c.xt.length * 58 / (W - L - R));
  const ends = c.series.flatMap(s => s.end ? [{ s, p: s.pts.at(-1), y: Y(s.pts.at(-1)[1]) }] : []).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { e.ty = i && e.y - ends[i - 1].ty < 17 ? ends[i - 1].ty + 17 : e.y; });
  svg.innerHTML = h`<g class="grid">${c.yt.map(([y, s]) => h`<line x1="${L}" x2="${W - R}" y1="${Y(y)}" y2="${Y(y)}"/>${t(L - 8, Y(y) + 4, s, 'end')}`)}${c.xt.map(([x, s], i) => (c.xt.length - 1 - i) % step === 0 && t(X(x), H - 6, s, x === c.xs[1] ? 'end' : x === c.xs[0] ? 'start' : 'middle'))}</g>
    ${c.goal && h`<line class="goal" x1="${L}" x2="${W - R}" y1="${Y(c.goal.y)}" y2="${Y(c.goal.y)}"/>${t(L + 6, Y(c.goal.y) + (Y(c.goal.y) < T + 22 ? 16 : -7), c.goal.text, 'start', 'lbl')}`}
    ${c.series.map(s => h`<polyline class="ln ${s.cls} ${s.dash ? 'dash' : ''}" points="${s.pts.map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}"/>${s.pts.map(p => !s.dash && h`<circle class="dot ${s.cls}" r="4" cx="${X(p[0])}" cy="${Y(p[1])}"/>`)}${s.dash && h`<circle class="dot ${s.cls}" r="4" cx="${X(s.pts.at(-1)[0])}" cy="${Y(s.pts.at(-1)[1])}"/>`}`)}
    ${ends.map(e => { const right = X(e.p[0]) > W * 0.6; return t(X(e.p[0]) + (right ? -9 : 9), e.ty - 9, e.s.end, right ? 'end' : 'start', 'lbl'); })}
    <line class="cross" y1="${T}" y2="${H - B}" visibility="hidden"/>`.s;
  const xs = [...new Set(c.series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b), tip = document.getElementById('tip'), cross = svg.querySelector('.cross');
  const show = i => { svg.at = i; const x = xs[i], b = svg.getBoundingClientRect(); cross.setAttribute('x1', X(x)); cross.setAttribute('x2', X(x)); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = h`<b>${c.fx(x)}</b>${c.series.map(s => { const p = s.pts.find(p => p[0] === x); return p && h`<div><svg width="16" height="8"><line class="ln ${s.cls} ${s.dash ? 'dash' : ''}" x2="16" y1="4" y2="4"/></svg><strong>${c.fy(p[1])}</strong> ${s.name}</div>`; })}${c.goal && h`<div>${c.goal.text}</div>`}`.s;
    tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + X(x) - w / 2)) + 'px'; tip.style.top = Math.max(8, b.top + scrollY - tip.offsetHeight - 4 > scrollY + 8 ? b.top - tip.offsetHeight - 4 : b.bottom + 4) + 'px'; };
  const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
  svg.onpointermove = svg.onpointerdown = e => { const x = e.clientX - svg.getBoundingClientRect().left; show(xs.reduce((a, v, i) => Math.abs(X(v) - x) < Math.abs(X(xs[a]) - x) ? i : a, 0)); };
  svg.onpointerleave = svg.onblur = hide; svg.onfocus = () => show(xs.length - 1);
  svg.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(Math.max(0, Math.min(xs.length - 1, (svg.at ?? 0) + d))); } if (e.key === 'Escape') hide(); };
}
export const bar = (label, value, max, text, extra = {}) => h`<${new Markup(extra.href ? 'a' : 'div')} class="hbar" ${extra.href && h`href="${extra.href}"`}><span class="hl">${label}</span><span class="ht"><i class="${extra.cls || ''}" style="width:${Math.max(0, Math.min(100, value / max * 100))}%"></i></span><span class="hv">${text}</span></${new Markup(extra.href ? 'a' : 'div')}>`;
