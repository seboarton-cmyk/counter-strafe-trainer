// Original map looks. Each one changes surfaces, sky, light and scenery. Walls and enemy spots stay the same, so
// practice is equally hard on all of them. Scenery sits on or outside the outer walls and never blocks a shot.
import * as T from './lib/three.module.js';
export const TILE = 2;   // one texture covers 2 x 2 metres
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = (a, b) => a + rnd() * (b - a);
const shade = (c, k) => { const q = new T.Color(c); q.offsetHSL(0, 0, k); return `#${q.getHexString()}`; };
function canvas(draw) { const c = document.createElement('canvas'); c.width = c.height = 512; draw(c.getContext('2d', { willReadFrequently: true })); return c; }
function asTex(src, srgb) { const t = src.isTexture ? src : new T.CanvasTexture(src); t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
// Physically based surface: the drawn colours also give height (dark joints sit lower), and from that a normal map and a roughness map.
function tex(draw) {
  const c = canvas(draw), n = 512, src = c.getContext('2d').getImageData(0, 0, n, n).data, hgt = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) hgt[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11) / 255;
  const data = new Uint8Array(n * n * 4), rough = new Uint8Array(n * n * 4), at = (x, y) => hgt[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 5 + (at(x + 3, y) - at(x - 3, y)) * 2, dy = (at(x, y + 1) - at(x, y - 1)) * 5 + (at(x, y + 3) - at(x, y - 3)) * 2, l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    data[i] = 127.5 - dx * l * 127.5; data[i + 1] = 127.5 + dy * l * 127.5; data[i + 2] = 127.5 + l * 127.5; data[i + 3] = 255;
    const local = at(x, y) - (at(x - 9, y) + at(x + 9, y) + at(x, y - 9) + at(x, y + 9)) / 4, r = Math.max(0, Math.min(255, 215 - local * 420)); rough[i] = 255; rough[i + 1] = r; rough[i + 2] = 255; rough[i + 3] = 255;
  }
  const flip = d => { const o = new Uint8Array(d.length); for (let y = 0; y < n; y++) o.set(d.subarray(y * n * 4, (y + 1) * n * 4), (n - 1 - y) * n * 4); return o; };
  const dt = d => { const t = new T.DataTexture(flip(d), n, n); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return asTex(t); };
  return { map: asTex(c, true), normalMap: dt(data), roughnessMap: dt(rough) };
}
const speck = (x, n, k = 0.06) => { for (let i = 0; i < n; i++) { x.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${k})` : `rgba(255,255,255,${k})`; const s = R(2, 9); x.fillRect(R(0, 512), R(0, 512), s, s * R(0.4, 1)); } };
const blocks = (c, rows, cols, joint, moss) => tex(x => {
  x.fillStyle = joint; x.fillRect(0, 0, 512, 512); const h = 512 / rows, w = 512 / cols;
  for (let r = 0; r < rows; r++) for (let q = -1; q < cols; q++) { const X = q * w + (r % 2) * w / 2, col = shade(c, R(-0.035, 0.035)); for (const o of [0, 512]) { x.fillStyle = col; x.fillRect(X + o + 2, r * h + 2, w - 4, h - 4); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(X + o + 2, r * h + 2, w - 4, 3); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(X + o + 2, r * h + h - 6, w - 4, 4); } }
  speck(x, 260, 0.05);
  if (moss) for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${R(50, 90) | 0},${R(105, 140) | 0},${R(40, 60) | 0},.38)`; x.beginPath(); x.ellipse(R(30, 480), Math.floor(R(0, rows)) * h + R(-3, 10) + 12, R(12, 44), R(4, 13), 0, 0, 7); x.fill(); }
});
const paving = (c, n, joint, k = 0.03) => tex(x => { x.fillStyle = joint; x.fillRect(0, 0, 512, 512); const s = 512 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = shade(c, R(-k, k)); x.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); } speck(x, 300, 0.045); });
const plaster = (c, brick) => tex(x => {
  x.fillStyle = c; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 50; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(70,30,10,.045)'; x.beginPath(); x.ellipse(R(60, 450), R(60, 450), R(20, 60), R(20, 60), 0, 0, 7); x.fill(); }
  if (brick) for (const [X, Y, w, h] of [[60, 330, 150, 76], [330, 90, 110, 56]]) for (let r = 0; r * 19 < h; r++) for (let q = 0; q * 38 < w; q++) { if ((r === 0 || (r + 1) * 19 >= h) && rnd() < 0.4) continue; x.fillStyle = shade(brick, R(-0.05, 0.05)); x.fillRect(X + q * 38 + (r % 2) * 17, Y + r * 19, 35, 16); }
  speck(x, 160, 0.035);
});
const ribs = (c, n = 8) => tex(x => { const w = 512 / n; for (let i = 0; i < n; i++) { const g = x.createLinearGradient(i * w, 0, (i + 1) * w, 0); g.addColorStop(0, shade(c, -0.09)); g.addColorStop(0.25, shade(c, 0.05)); g.addColorStop(0.6, c); g.addColorStop(1, shade(c, -0.12)); x.fillStyle = g; x.fillRect(i * w, 0, w + 1, 512); } speck(x, 150, 0.05); });
const panels = (c, line) => tex(x => { x.fillStyle = line; x.fillRect(0, 0, 512, 512); for (const [X, Y, w, h] of [[0, 0, 256, 256], [256, 0, 256, 256], [0, 256, 512, 256]]) { x.fillStyle = shade(c, R(-0.025, 0.025)); x.fillRect(X + 3, Y + 3, w - 6, h - 6); x.fillStyle = 'rgba(255,255,255,.18)'; for (const a of [16, w - 22]) for (const b of [16, h - 22]) x.fillRect(X + a, Y + b, 6, 6); } speck(x, 140, 0.04); });
const planks = c => tex(x => { for (let i = 0; i < 6; i++) { x.fillStyle = shade(c, R(-0.05, 0.04)); x.fillRect(0, i * 85.4, 512, 86); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, i * 85.4, 512, 4); for (let j = 0; j < 5; j++) { x.fillStyle = 'rgba(0,0,0,.09)'; x.fillRect(R(0, 300), i * 85.4 + R(12, 74), R(60, 210), 2); } } });
const rooftiles = c => tex(x => { for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) { x.fillStyle = shade(c, R(-0.05, 0.04)); x.fillRect(q * 64, r * 64, 64, 64); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(q * 64, r * 64 + 56, 64, 8); x.fillRect(q * 64, r * 64, 5, 64); } });
const windows = (c, lit) => asTex(canvas(x => { x.fillStyle = c; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = rnd() < 0.42 ? lit[Math.floor(rnd() * lit.length)] : shade(c, 0.05); x.fillRect(i * 64 + 14, j * 64 + 12, 36, 38); } }), true);

export const MAPS = {
  yard: { name: 'Practice yard', swatch: ['#a9d3dc', '#e8c99c', '#b5573f'], air: '#dfe6df', density: 0.0066, exposure: 1.05, lift: '#0a0d12', gain: [1.02, 1, 0.98], sat: 1.12, contrast: 1.06, mirror: [0.2, 1.6, 0, 1], cloud: 0.7, metal: 0, prop: 'crate',
    sky: ['#8fc6d6', '#dcebe4'], fog: ['#e9d8bd', 22, 75], sun: ['#fff0d2', 2.6, -9, 14, 5], hemi: ['#dff3ff', '#b98a5e', 1.7],
    make: () => ({ floor: paving('#d8b88a', 2, '#c5a271', 0.012), wall: plaster('#e8c99c'), side: plaster('#dcb98b'), post: plaster('#d9b27f'), trim: plaster('#b5573f'), cover: plaster('#b5573f'), base: plaster('#7f3a30'), crate: planks('#3f7f80') }), decor() {} },
  market: { name: 'Sandstone market', swatch: ['#6fb7dd', '#e2b878', '#1f7f8c'], air: '#f0cf9c', density: 0.011, exposure: 1.0, lift: '#160a04', gain: [1.05, 1, 0.94], sat: 1.14, contrast: 1.08, mirror: [0.22, 1.8, 0, 0.5], cloud: 0.35, metal: 0, prop: 'pot',
    sky: ['#4aa3d6', '#f6dcae'], fog: ['#f0d2a0', 26, 95], sun: ['#ffe3b0', 3.1, -10, 13, 6], hemi: ['#d9efff', '#c08a4e', 1.55],
    make: () => ({ floor: paving('#d9b27c', 4, '#b98f5b'), wall: blocks('#dcb072', 5, 3, '#b0824a'), side: blocks('#d5a869', 5, 3, '#a97c46'), post: blocks('#c99a5c', 5, 3, '#a0733f'), trim: blocks('#e9cb95', 4, 2, '#b98f5b'), cover: blocks('#c98f55', 6, 3, '#93622f'), base: blocks('#8d5c34', 6, 2, '#6b4222'), crate: planks('#a5713f') }),
    decor(h) {
      for (const [x, c] of [[-10.7, '#1f7f8c'], [-4.5, '#8c2f2f'], [4.5, '#1f7f8c'], [10.7, '#8c2f2f']]) h.arch(x, 0, 1.7, 3, '#4b2d1b', c);
      for (const x of [-7.5, -1.5, 1.5, 7.5]) h.arch(x, 2.3, 0.8, 1.3, '#5b3820');
      for (const s of [-1, 1]) for (const [z, c] of [[-5, '#b8432f'], [-10, '#1f7f8c'], [-15, '#d99a2b']]) h.awning(s, z, c);
      for (const [x, z, r, t] of [[-16, -34, 5, 7], [9, -38, 6, 8], [24, -30, 4, 6]]) { h.box(r * 1.9, t, r * 1.9, x, t / 2, z, '#d9ad72'); h.dome(r * 0.86, x, t, z, '#2b8a93'); h.cone(0.15, 1.6, x, t + r * 0.86 + 0.6, z, '#e8c15a'); }
      for (const [x, z, t] of [[-4, -33, 13], [18, -36, 15]]) { h.box(2.4, t, 2.4, x, t / 2, z, '#e0b87d'); h.box(3, 0.5, 3, x, t, z, '#c4935a'); h.dome(1.2, x, t + 0.2, z, '#2b8a93'); }
      for (const [x, z, t] of [[-10, -25, 8], [3, -24.5, 7.4], [14.8, -24, 8.6], [-16.5, -12, 7.6], [16.5, -8, 7.2]]) h.palm(x, z, t);
      h.pennants(-8, ['#b8432f', '#1f7f8c', '#e8b23f', '#f3e3c2']);
    } },
  harbour: { name: 'Frozen harbour', swatch: ['#bcd9ea', '#e9f2f6', '#d9713a'], air: '#cfe3ee', density: 0.0132, exposure: 0.91, lift: '#050c16', gain: [0.97, 1, 1.05], sat: 1.12, contrast: 1.07, mirror: [0.62, 0.9, 0.35, 1], cloud: 0.9, metal: 0.45, prop: 'drum',
    sky: ['#8fbbd6', '#eef5f8'], fog: ['#dfebf1', 18, 85], sun: ['#fff6ea', 2.2, 8, 11, 6], hemi: ['#eaf6ff', '#8fa6b4', 2], snow: true,
    make: () => ({ floor: paving('#d3e0e7', 2, '#b2c5d0', 0.014), wall: ribs('#6d8797', 8), side: ribs('#7a94a3', 8), post: panels('#526b7a', '#3f5460'), trim: plaster('#f7fbfd'), cover: ribs('#cf6a35', 10), base: panels('#8e3f1c', '#6b2d12'), crate: ribs('#1f6f86', 10) }),
    decor(h) {
      for (const [x, c] of [[-7.5, '#e0a534'], [1.5, '#b13a3a'], [7.5, '#e0a534']]) { h.box(2, 2.8, 0.12, x, 1.4, -20.62, c); h.box(1.6, 0.12, 0.16, x, 1.9, -20.6, '#2d3c46'); h.box(1.6, 0.12, 0.16, x, 1, -20.6, '#2d3c46'); }
      for (const x of [-4.5, 4.5]) { h.box(1.5, 1.1, 0.1, x, 3, -20.62, '#2c4858'); h.box(1.7, 0.14, 0.24, x, 2.4, -20.6, '#f7fbfd'); }
      for (const [x, z, t, w] of [[-40, -85, 30, 26], [-12, -95, 40, 32], [22, -90, 34, 28], [48, -80, 26, 24]]) { h.cone(w, t, x, t / 2 - 3, z, '#8aa9bd', 6); h.cone(w * 0.42, t * 0.42, x, t * 0.79 - 3, z, '#ffffff', 6); }
      for (const [x, z, s] of [[-9, -34, 1], [13, -38, -1]]) { for (const o of [-1.6, 1.6]) h.box(0.6, 15, 0.6, x + o, 7.5, z, '#d9713a'); h.box(17, 0.8, 1, x + s * 4, 15, z, '#d9713a'); h.box(0.12, 5, 0.12, x + s * 10, 12.4, z, '#2d3c46'); h.box(2.4, 1.6, 1.6, x + s * 10, 9.4, z, '#1f6f86'); h.box(2, 1.8, 1.6, x, 13.6, z, '#f3f3f0'); }
      for (const s of [-1, 1]) for (const [z, y, c] of [[-13, 0, '#1f6f86'], [-13.4, 2.6, '#c14f3a'], [-6, 0, '#d9a23a']]) { h.box(2.5, 2.6, 6, s * 15.4, y + 3.2, z, c); h.box(2.6, 0.18, 6.1, s * 15.4, y + 4.55, z, '#ffffff'); }
      for (const s of [-1, 1]) for (const z of [-4, -10, -16]) { h.box(0.16, 3.2, 0.16, s * 12.5, 1.6, z, '#3f5460'); h.box(0.3, 0.2, 0.5, s * 12.45, 3.2, z, '#ffe9a8', true); }
    } },
  canal: { name: 'Canal town', swatch: ['#86c5e6', '#eab077', '#4e7f5a'], air: '#f3dcc0', density: 0.0077, exposure: 1.0, lift: '#120a0c', gain: [1.04, 1, 0.97], sat: 1.18, contrast: 1.06, mirror: [0.38, 1.1, 0.5, 0.5], cloud: 0.55, metal: 0, prop: 'planter',
    sky: ['#5fb0de', '#fbe9cf'], fog: ['#f3e2cb', 26, 95], sun: ['#ffeccb', 2.8, 10, 13, 6], hemi: ['#e3f3ff', '#b7876a', 1.7],
    make: () => ({ floor: paving('#cfc2ae', 4, '#aa9d8a'), wall: plaster('#ecb581', '#b4623f'), side: plaster('#e59f7b', '#a8553a'), post: blocks('#efe3cf', 4, 2, '#cdbda5'), trim: rooftiles('#b9502f'), cover: plaster('#d9735a', '#93402c'), base: blocks('#d8cbb5', 6, 2, '#b3a58d'), crate: planks('#5d7f6a') }),
    decor(h) {
      for (const x of [-10.7, -7.5, -4.5, -1.5, 1.5, 4.5, 7.5, 10.7]) h.window(x, 3.3, '#3f6f4e');
      for (const x of [-7.5, 1.5, 7.5]) h.arch(x, 0, 1.4, 2.4, '#4a2f25', '#2f5d6b'); for (const x of [-4.5, 4.5]) { h.box(1.7, 0.35, 0.3, x, 2.3, -20.5, '#a8553a'); for (let i = 0; i < 6; i++) h.ball(0.17, x - 0.65 + i * 0.26, 2.55, -20.45, ['#d9435b', '#f0b23c', '#4e8a4a'][i % 3]); }
      for (const s of [-1, 1]) for (const z of [-4.5, -8.5, -12.5, -16.5]) h.sideWindow(s, z, '#3f6f4e');
      h.box(4.2, 19, 4.2, -9, 9.5, -36, '#c96f4c'); h.box(4.8, 0.6, 4.8, -9, 19, -36, '#efe3cf'); h.box(3.4, 3, 3.4, -9, 20.6, -36, '#efe3cf'); h.cone(3, 4.4, -9, 24.2, -36, '#4f8f86', 4);
      for (const [x, z, w, t, c] of [[3, -31, 8, 7.4, '#f0c48c'], [12, -33, 8, 9, '#e08f74'], [-20, -30, 9, 7.6, '#efb27e'], [22, -29, 8, 7, '#f3d29d'], [18.5, -8, 7, 6.2, '#efb27e'], [-18.5, -10, 7, 6.6, '#e08f74']]) { h.box(w, t, 7, x, t / 2, z, c); h.roof(w, 7, x, t, z, '#b9502f'); }
      h.box(6.5, 6, 6.5, 6, 7, -44, '#efe3cf'); h.dome(4.6, 6, 10, -44, '#6fa39a'); for (const [x, z] of [[-14.8, -5], [14.8, -14], [-3, -26], [-5, -27], [16, -25]]) h.cone(0.9, 8, x, 4.6, z, '#3f6f4e', 9);
    } },
  roofs: { name: 'Rooftops at dusk', swatch: ['#46336e', '#ef7f8f', '#2fd6d0'], air: '#a07bb8', density: 0.0143, exposure: 1.2, lift: '#0c0620', gain: [1.03, 0.98, 1.06], sat: 1.2, contrast: 1.08, mirror: [0.8, 0.6, 0.15, 1], cloud: 0.35, stars: 0.9, metal: 0.3, bloom: 0.6, prop: 'crate',
    sky: ['#33285f', '#f08a86'], fog: ['#8f5f86', 30, 130], sun: ['#ffc0a0', 2, -11, 9, 7], hemi: ['#c9bdf5', '#6d5570', 2.1],
    make: () => ({ floor: paving('#6f6880', 2, '#565069', 0.012), wall: panels('#77709a', '#5b5580'), side: panels('#6d6690', '#524c74'), post: panels('#5a5380', '#443e66'), trim: panels('#443e66', '#363054'), cover: panels('#4f8c97', '#386c77'), base: panels('#38334f', '#29253d'), crate: panels('#a06a4a', '#7c4f35') }),
    decor(h) {
      for (const [x, c] of [[-7.5, '#ff5d8f'], [-1.5, '#2fe0d6'], [4.5, '#ffc24a'], [10.6, '#ff5d8f']]) h.neon(x, 3, c);
      for (const s of [-1, 1]) { h.box(0.08, 0.1, 30, s * 12.66, 3.4, -6, s < 0 ? '#2fe0d6' : '#ff5d8f', true); for (const z of [-6, -12, -17]) { h.box(0.5, 1.2, 1.7, s * 12.45, 1.5, z, '#8b86a6'); h.box(0.05, 0.9, 1.3, s * 12.18, 1.5, z, '#3b3658'); } }
      const lit = ['#ffd27a', '#ff9e6b', '#8fe3e0']; for (let i = 0; i < 26; i++) { const a = -1.25 + i * 0.1, d = R(42, 80), t = R(12, 34), w = R(6, 11); h.tower(w, t, Math.sin(a) * d, -Math.cos(a) * d, ['#3a3164', '#4a3a72', '#2f2a58'][i % 3], lit); }
      for (const [x, z] of [[-9, -25], [8, -26]]) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) h.box(0.18, 4, 0.18, x + a, 6, z + b, '#38334f'); h.drum(1.7, 2.6, x, 9, z, '#8a5a4a'); h.cone(1.9, 1.1, x, 10.8, z, '#5b3a35', 16); }
      h.box(0.14, 9, 0.14, 1, 9, -24, '#38334f'); h.ball(0.22, 1, 13.6, -24, '#ff4d5e', true); { const m = h.ball(5.5, 30, 22, -92, '#ffe9d2', true); m.material = new T.MeshBasicMaterial({ color: new T.Color('#ffe9d2').multiplyScalar(1.15), fog: false }); }
    } },
  ruins: { name: 'Jungle ruins', swatch: ['#a8d8bd', '#8f9a7c', '#3f7d45'], air: '#e6ead2', density: 0.0176, exposure: 1.03, lift: '#04100a', gain: [1.03, 1, 0.95], sat: 1.12, contrast: 1.07, mirror: [0.5, 1.1, 1, 0.6667], cloud: 0.5, metal: 0, prop: 'rubble',
    sky: ['#7fc2b4', '#eef3d2'], fog: ['#cfe3c4', 16, 72], sun: ['#fff3c4', 2.7, -7, 14, 4], hemi: ['#e6ffe9', '#6f7d4c', 1.75],
    make: () => ({ floor: paving('#a3a384', 3, '#6f8a55', 0.035), wall: blocks('#a3a78a', 4, 3, '#6f775c', true), side: blocks('#989d80', 4, 3, '#667054', true), post: blocks('#8b9073', 5, 2, '#5d664b', true), trim: blocks('#7e8a62', 4, 2, '#556042', true), cover: blocks('#b39a6e', 5, 3, '#7c6a48', true), base: blocks('#6f6a4c', 6, 2, '#4d4a33', true), crate: blocks('#5f8378', 3, 2, '#42605a', true) }),
    decor(h) {
      for (const x of [-7.5, 7.5]) h.arch(x, 0, 1.6, 2.8, '#26301f'); for (const x of [-1.5, 1.5]) { h.disc(x, 2.7, 0.75, '#c9b98a'); h.disc(x, 2.7, 0.5, '#8b8f70', 0.03); h.disc(x, 2.7, 0.2, '#c9b98a', 0.06); }
      for (let i = 0; i < 26; i++) h.vine(R(-12, 12), -20.38, R(1, 3)); for (const s of [-1, 1]) for (let i = 0; i < 12; i++) h.vine(s * 12.6, R(-19, -2), R(0.8, 2.4), true);
      for (const [n, w] of [[0, 26], [1, 21], [2, 16], [3, 11], [4, 6]]) h.box(w, 3.4, w * 0.8, 4, 1.7 + n * 3.4, -52, shade('#a5a988', -n * 0.008)); h.box(3.6, 3, 3, 4, 18.4, -52, '#8b9073'); h.box(3, 17, 1, 4, 8.5, -40.5, '#b8b996');
      for (const [x, z, t] of [[-15.5, -24, 9], [-8, -25, 11], [-20, -14, 10], [15.6, -23, 10], [10, -27, 12], [20, -12, 11], [-17, -3, 9], [18, -2, 9], [-1, -29, 9]]) h.tree(x, z, t);
    } },
};
export const RANDOM = { name: 'Surprise me', swatch: ['#6fb7dd', '#ef7f8f', '#3f7d45'] };

// Scenery helpers. Everything goes into group g.
export function scenery(g) {
  const cache = {}, M = (c, glow) => cache[c + !!glow] ||= glow ? new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(2.6) }) : new T.MeshStandardMaterial({ color: c, roughness: 0.9 });
  const add = (geo, m, x, y, z, sh = true) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = sh; g.add(o); return o; };
  const face = (shape, c, x, y, z) => add(new T.ShapeGeometry(shape, 20), M(c), x, y, z, false);
  const archShape = (w, t) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, t - w / 2); s.absarc(0, t - w / 2, w / 2, 0, Math.PI); s.lineTo(-w / 2, 0); return s; };
  const h = {
    box: (w, t, d, x, y, z, c, glow) => add(new T.BoxGeometry(w, t, d), M(c, glow), x, y, z, !glow),
    cone: (r, t, x, y, z, c, n = 14) => add(new T.ConeGeometry(r, t, n), M(c), x, y, z), dome: (r, x, y, z, c) => add(new T.SphereGeometry(r, 24, 12, 0, 7, 0, Math.PI / 2), M(c), x, y, z),
    drum: (r, t, x, y, z, c) => add(new T.CylinderGeometry(r, r, t, 18), M(c), x, y, z), ball: (r, x, y, z, c, glow) => { const o = add(new T.SphereGeometry(r, 16, 12), M(c, glow), x, y, z, !glow); if (glow) o.material.fog = false; return o; },
    arch(x, y, w, t, c, door) { face(archShape(w + 0.3, t + 0.15), '#f0ddb8', x, y, -20.69); face(archShape(w, t), c, x, y, -20.67); if (door) for (const s of [-1, 1]) h.box(w * 0.42, t * 0.7, 0.06, x + s * w * 0.23, y + t * 0.35, -20.62, door); },
    window(x, y, c) { h.box(0.9, 1.2, 0.06, x, y, -20.66, '#3a2c2a'); h.box(1.1, 0.1, 0.16, x, y - 0.65, -20.6, '#efe3cf'); for (const s of [-1, 1]) h.box(0.42, 1.2, 0.07, x + s * 0.68, y, -20.63, c); },
    sideWindow(s, z, c) { h.box(0.06, 1.2, 0.9, s * 12.67, 2.6, z, '#3a2c2a'); h.box(0.16, 0.1, 1.1, s * 12.6, 1.95, z, '#efe3cf'); for (const o of [-1, 1]) h.box(0.07, 1.2, 0.42, s * 12.64, 2.6, z + o * 0.68, c); },
    awning(s, z, c) { for (let i = 0; i < 6; i++) { const o = h.box(1.1, 0.05, 0.42, s * 12.2, 2.95, z - 1.05 + i * 0.42, i % 2 ? '#f6e8cc' : c); o.rotation.z = s * 0.38; } for (const q of [-1.1, 1.1]) h.box(0.9, 0.05, 0.05, s * 12.25, 2.7, z + q, '#5b3820'); },
    pennants(z, cs) { const n = 26, y = x => 4.55 - 0.75 * (1 - (x / 12.7) ** 2); for (let i = 0; i < n; i++) { const x = -12.2 + i * 24.4 / (n - 1), s = new T.Shape(); s.moveTo(-0.24, 0); s.lineTo(0.24, 0); s.lineTo(0, -0.46); const m = face(s, cs[i % cs.length], x, y(x), z); m.material.side = T.DoubleSide; const l = h.box(1, 0.02, 0.02, x, y(x), z, '#5b3820'); l.rotation.z = 0.12 * x / 12.7; } },
    palm(x, z, t) { const o = add(new T.CylinderGeometry(0.16, 0.28, t, 8), M('#8a623a'), x, t / 2, z); o.rotation.z = 0.05; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, l = add(new T.ConeGeometry(0.34, 3, 4), M(i % 2 ? '#4d8a3f' : '#3d7436'), x + Math.cos(a) * 1.3, t - 0.1, z + Math.sin(a) * 1.3); l.scale.z = 0.35; l.rotation.set(0, -a, -1.95, 'YXZ'); } },
    tree(x, z, t) { add(new T.CylinderGeometry(0.3, 0.55, t, 8), M('#5f4b33'), x, t / 2, z); for (let i = 0; i < 6; i++) h.ball(R(1.7, 2.9), x + R(-2, 2), t + R(-1.4, 1.4), z + R(-1.4, 1.4), ['#3f7d45', '#4f9150', '#336b3f'][i % 3]); },
    vine(x, z, l, side) { const o = h.box(side ? 0.05 : R(0.1, 0.3), l, side ? R(0.1, 0.3) : 0.05, x, (side ? 4 : 5) - l / 2, z, ['#3f7d45', '#5a9a4c', '#336b3f'][Math.floor(rnd() * 3)]); o.castShadow = false; },
    disc(x, y, r, c, o = 0) { add(new T.CircleGeometry(r, 28), M(c), x, y, -20.66 + o, false); },
    neon(x, y, c) { h.box(2, 1.2, 0.08, x, y, -20.66, '#29253d'); const k = Math.floor(rnd() * 3); if (k === 0) { const o = add(new T.TorusGeometry(0.36, 0.045, 8, 28), M(c, true), x, y, -20.58, false); o.scale.x = 1.5; h.box(0.9, 0.08, 0.05, x, y, -20.58, c, true); } else for (let i = 0; i < 3; i++) { const o = h.box(0.09, k === 1 ? 0.75 : 0.5 + i * 0.12, 0.05, x - 0.45 + i * 0.45, y, -20.58, c, true); o.rotation.z = k === 1 ? 0.45 : 0; } },
    prop(kind, x, z) {
      if (kind === 'pot') { const pts = [[0, 0], [0.2, 0], [0.34, 0.22], [0.36, 0.42], [0.22, 0.66], [0.18, 0.74], [0.25, 0.82], [0.2, 0.82], [0, 0.6]].map(p => new T.Vector2(...p)); const o = add(new T.LatheGeometry(pts, 20), M('#b5653a'), x, 0, z); o.scale.setScalar(R(0.85, 1.3)); }
      else if (kind === 'drum') { h.drum(0.3, 0.9, x, 0.45, z, ['#b13a3a', '#2f7f95', '#d9a23a'][Math.floor(rnd() * 3)]); for (const y of [0.04, 0.32, 0.6, 0.88]) h.drum(0.32, 0.04, x, y, z, '#5a6a73'); }
      else if (kind === 'planter') { h.box(0.6, 0.5, 0.9, x, 0.25, z, '#b9694a'); for (let i = 0; i < 7; i++) h.ball(R(0.16, 0.28), x + R(-0.15, 0.15), 0.62 + R(0, 0.25), z + R(-0.32, 0.32), ['#4e8a4a', '#3f7340', '#d9435b'][Math.floor(rnd() * 3)]); }
      else if (kind === 'rubble') { for (let i = 0; i < 5; i++) { const o = add(new T.DodecahedronGeometry(R(0.14, 0.34), 0), M(['#8b9073', '#7e8a62', '#9a9d80'][i % 3]), x + R(-0.25, 0.25), 0.12 + i * 0.05, z + R(-0.6, 0.6)); o.rotation.set(R(0, 3), R(0, 3), 0); } }
      else { const o = h.box(0.7, 0.7, 0.7, x, 0.35, z, '#a06a4a'); o.rotation.y = R(-0.3, 0.3); for (const y of [0.06, 0.64]) { const b = h.box(0.74, 0.08, 0.74, x, y, z, '#6b4530'); b.rotation.y = o.rotation.y; } }
    },
    roof(w, d, x, y, z, c) { const o = add(new T.ConeGeometry(0.72, 1, 4, 1, false, Math.PI / 4), M(c), x, y + 0.9, z); o.scale.set(w, 1.8, d); },
    tower(w, t, x, z, c, lit) { const m = new T.MeshBasicMaterial({ map: windows(c, lit) }); m.map.repeat.set(w / 7, t / 9); add(new T.BoxGeometry(w, t, w), m, x, t / 2 - 5, z, false); },
  };
  return h;
}
export const reseed = n => { seed = n; };
