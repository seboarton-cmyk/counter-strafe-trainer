// Test history and the charts on the results and progress screens.
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (t != null) e.textContent = t; return e; };
const mean = l => { const a = l.filter(v => v != null); return a.length ? a.reduce((x, y) => x + y) / a.length : null; };
export { mean };

// What one finished test was like, small enough to keep hundreds of.
export function summary(shots, scene, map) {
  const why = {}; for (const s of shots) if (!s.ok) why[s.kind] = (why[s.kind] || 0) + 1; const r = v => v == null ? null : Math.round(v);
  return { t: Date.now(), scene, map, ok: shots.filter(s => s.ok).length, hit: shots.filter(s => s.hit).length, delay: r(mean(shots.filter(s => s.ok).map(s => s.delay))), gap: r(mean(shots.map(s => s.gap == null ? null : Math.abs(s.gap)))), saw: r(mean(shots.filter(s => s.hit).map(s => s.saw))), why };
}
export const WHY = { early: 'Clicked too early', running: 'Still moving', overheld: 'Held the second key too long', nocounter: 'No counter strafe', gone: 'Enemy got away' };

// One chart: points = [{y, ok?, tip}]. ok === false draws a cross instead of a dot, so colour is never the only sign.
export function plot(host, points, { max, min = 0, ticks, unit = '', line = true, label, xName = 'Test' }) {
  const W = Math.max(240, host.clientWidth || 600), H = Math.max(120, host.clientHeight || 200), L = 46, R = 14, T = 12, B = 26;
  const x = i => points.length < 2 ? (L + W - R) / 2 : L + 8 + i * (W - L - R - 16) / (points.length - 1), y = v => T + (1 - (Math.min(max, v) - min) / (max - min)) * (H - T - B);
  const s = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': label });
  for (const v of ticks) s.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }), el('text', { x: L - 8, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }, `${v}`));
  if (points.length) s.append(el('text', { x: x(0), y: H - 6, class: 'axis', 'text-anchor': 'middle' }, '1')); if (points.length > 1) s.append(el('text', { x: x(points.length - 1), y: H - 6, class: 'axis', 'text-anchor': 'middle' }, `${points.length}`));
  const run = points.map((p, i) => [i, p]).filter(([, p]) => p.y != null);
  if (line && run.length > 1) s.append(el('path', { d: run.map(([i, p], n) => `${n ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.y).toFixed(1)}`).join(''), class: 'series' }));
  for (const [i, p] of run) s.append(p.ok === false ? el('path', { d: `M${x(i) - 5} ${y(p.y) - 5}l10 10m0-10l-10 10`, class: 'miss' }) : el('circle', { cx: x(i), cy: y(p.y), r: 5, class: 'dot' }));
  const cross = el('line', { y1: T, y2: H - B, class: 'cursor', visibility: 'hidden' }), tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; s.append(cross);
  s.addEventListener('pointermove', e => {
    if (!points.length) return; const b = s.getBoundingClientRect(), k = (e.clientX - b.left) * W / b.width, i = points.length < 2 ? 0 : Math.max(0, Math.min(points.length - 1, Math.round((k - L - 8) / ((W - L - R - 16) / (points.length - 1))))), p = points[i];
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible'); tip.textContent = p.tip || `${xName} ${i + 1}: ${p.y ?? 'none'}${unit}`; tip.hidden = false; const px = x(i) * b.width / W; tip.style.left = `${Math.min(b.width - tip.offsetWidth, Math.max(0, px - tip.offsetWidth / 2))}px`;
  });
  s.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  host.replaceChildren(s, tip);
}
export function tiles(host, list) { host.replaceChildren(...list.map(([a, b, c]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); if (c) { const s = document.createElement('small'); s.textContent = c; d.append(s); } return d; })); }
