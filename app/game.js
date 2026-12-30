import * as T from './lib/three.module.js';
import { advance, timeTo, judge, countered, DEADZONE, move, WALK } from './model.js';
import { MAPS, RANDOM, TILE, scenery, reseed } from './maps.js';
import { makeSky, makeFloorMirror, makePipeline, displace, sunView } from './graphics.js';
import { bake } from './bake.js';
import { makeFigure, makeRifle, makeEffects } from './actors.js';
import { summary, plot, tiles, mean, WHY } from './stats.js';
import { makeCoach, STEPS } from './coach.js';
import { SCENARIOS, MIX, GRID, SIDE, TUTOR, nextCell, pick, headShows } from './scenarios.js';
const $ = i => document.getElementById(i);

/* ---------- settings ---------- */
const GUNS = {   // run speed m/s, shots per second, first-shot spread in degrees, added spread while moving too fast
  phantom: { run: 5.4, rate: 11, spread: 0.2, sprint: 6 },
  vandal: { run: 5.4, rate: 9.75, spread: 0.25, sprint: 6 },
  classic: { run: 5.4, rate: 4, spread: 0.25, sprint: 3 },
};
const YAW = 0.07;                      // Valorant: degrees per mouse count at sensitivity 1
const DEF = { gun: 'phantom', sens: 0.4, vol: 0.5, build: 264, scene: 'short', map: 'market', gfx: 'auto', blur: true, film: true, hist: [], bests: {}, cross: 'white', size: 6, dot: false, must: true };
const CROSS = { white: '#ffffff', green: '#3dff6e', cyan: '#35f3ff', yellow: '#fff23d', pink: '#ff5ad1' };
let cfg = { ...DEF };
try { cfg = { ...DEF, ...JSON.parse(localStorage.getItem('cst') || '{}') }; } catch {}
if (cfg.best) { cfg.bests = { short: cfg.best, ...cfg.bests }; delete cfg.best; }   // saved by version 1.1
const EXTRA = { tutor: TUTOR, side: SIDE, mix: MIX, grid: GRID }, LIST = [['tutor', TUTOR], ['side', SIDE], ...Object.entries(SCENARIOS), ['mix', MIX], ['grid', GRID]];
if (!EXTRA[cfg.scene] && !SCENARIOS[cfg.scene]) cfg.scene = 'short';
if (cfg.map !== 'random' && !MAPS[cfg.map]) cfg.map = DEF.map;
if (!['auto', 'high', 'mid', 'low'].includes(cfg.gfx)) cfg.gfx = 'auto';
if (!Array.isArray(cfg.hist)) cfg.hist = [];
if (!CROSS[cfg.cross]) cfg.cross = DEF.cross;
if (!GUNS[cfg.gun]) cfg.gun = DEF.gun;
const save = () => { try { localStorage.setItem('cst', JSON.stringify(cfg)); } catch {} };
const gun = () => GUNS[cfg.gun];
const accel = () => 5.4 / (cfg.build / 1000);
function showCross() {
  $('crossSize').value = cfg.size; $('crossDot').checked = cfg.dot;
  document.querySelectorAll('.cross').forEach(c => { c.style.color = CROSS[cfg.cross]; c.style.setProperty('--n', `${cfg.size}px`); c.classList.toggle('dot', cfg.dot); });
  $('crossCol').replaceChildren(...Object.entries(CROSS).map(([k, v]) => { const b = document.createElement('button'); b.type = 'button'; b.id = `cc-${k}`; b.style.background = v; b.setAttribute('aria-label', `${k} crosshair`); b.setAttribute('aria-pressed', k === cfg.cross); b.onclick = () => { cfg.cross = k; save(); showCross(); $(`cc-${k}`).focus(); }; return b; }));
}
$('crossSize').oninput = e => { cfg.size = +e.target.value; save(); showCross(); };
$('crossDot').onchange = e => { cfg.dot = e.target.checked; save(); showCross(); };
showCross();
function showCfg() {
  $('must').checked = cfg.must; $('gun').value = cfg.gun; $('sens').value = cfg.sens; $('vol').value = cfg.vol;
  $('build').value = cfg.build; $('buildOut').textContent = `${cfg.build} ms`;
}
$('gun').onchange = e => { cfg.gun = e.target.value; save(); };
$('sens').onchange = e => { const v = +e.target.value; if (v > 0 && v <= 10) cfg.sens = v; showCfg(); save(); };
$('vol').oninput = e => { cfg.vol = +e.target.value; save(); };
$('must').onchange = e => { cfg.must = e.target.checked; save(); };
$('build').oninput = e => { cfg.build = +e.target.value; showCfg(); save(); };
$('reset').onclick = () => { cfg.build = DEF.build; showCfg(); save(); };

document.querySelector('form').addEventListener('submit', e => e.preventDefault());

/* ---------- scene, in metres ---------- */
const renderer = new T.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.autoUpdate = false;
const scene = new T.Scene(); scene.fog = new T.Fog('#e9d8bd', 22, 70);
const cam = new T.PerspectiveCamera(70.53, 16 / 9, 0.05, 260); cam.rotation.order = 'YXZ'; cam.layers.enable(1); scene.add(cam);   // layer 1: the rifle, left out of reflections
const hemi = new T.HemisphereLight('#dff3ff', '#b98a5e', 1), sun = new T.DirectionalLight('#fff0d2', 2.6); sun.target.position.set(0, 0, -9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.045; sun.shadow.radius = 5;
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, far: 60 }); scene.add(hemi, sun, sun.target);
const sky = makeSky(), mirror = makeFloorMirror(); scene.add(sky, mirror);
const gfx = makePipeline(renderer, scene, cam, sky, mirror); gfx.style(cfg.blur, cfg.film);
const mat = (c, r = 0.9) => new T.MeshStandardMaterial({ color: c, roughness: r });
function box(w, h, d, x, y, z, c, parent = scene) {
  const geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv, f = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = f[i >> 2]; uv.setXY(i, uv.getX(i) * a / TILE, uv.getY(i) * b / TILE); }   // textures keep their real size
  const m = new T.Mesh(geo, typeof c === 'string' ? mat(c) : c);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
// surfaces that every map re-dresses
const S = Object.fromEntries(['floor', 'wall', 'side', 'post', 'trim', 'cover', 'base', 'crate'].map(k => [k, new T.MeshStandardMaterial()]));
for (const [k, depth] of Object.entries({ floor: 0.028, wall: 0.05, side: 0.05, post: 0.028, trim: 0.03, cover: 0.05, base: 0.035, crate: 0.03 })) displace(S[k], depth, TILE);
const EYE = 1.6, solid = [];
solid.push(box(40, 0.2, 40, 0, -0.1, -8, S.floor));
solid.push(box(40, 5, 0.6, 0, 2.5, -21, S.wall), box(40, 0.4, 0.9, 0, 5.2, -21, S.trim)); box(40, 0.16, 0.76, 0, 4.92, -21, S.post); box(40, 0.45, 0.76, 0, 0.22, -21, S.base);
for (const s of [-1, 1]) {
  solid.push(box(0.6, 4, 40, s * 13, 2, -8, S.side), box(0.9, 0.4, 40, s * 13, 4.2, -8, S.trim)); box(0.76, 0.16, 40, s * 13, 3.92, -8, S.post); box(0.76, 0.45, 40, s * 13, 0.22, -8, S.base);
  for (const z of [-2.5, -6.5, -10.5, -14.5, -18.5]) box(0.74, 3.8, 0.36, s * 13, 1.9, z, S.post);
}
for (let x = -9; x <= 9; x += 3) { solid.push(box(0.5, 5, 0.3, x, 2.5, -20.6, S.post)); box(0.62, 0.55, 0.4, x, 0.27, -20.6, S.base); box(0.62, 0.22, 0.4, x, 4.7, -20.6, S.trim); }

// walls and crates of each scenario, shown one set at a time
const sets = {};
for (const [k, sc] of Object.entries(SCENARIOS)) {
  const g = new T.Group(), hit = []; g.visible = false; scene.add(g);
  for (const [x, z, w, d] of sc.walls) {
    hit.push(box(w, 3.4, d, x, 1.7, z, S.cover, g), box(w + 0.2, 0.3, d + 0.2, x, 0.15, z, S.base, g), box(w + 0.2, 0.22, d + 0.2, x, 3.5, z, S.trim, g));
    box(w + 0.1, 0.08, d + 0.1, x, 0.34, z, S.base, g); box(w + 0.1, 0.1, d + 0.1, x, 3.34, z, S.post, g); box(w + 0.32, 0.1, d + 0.32, x, 3.66, z, S.trim, g);
    for (const s of [-1, 1]) for (const q of [-1, 1]) box(0.18, 2.95, 0.18, x + s * (w / 2 - 0.075), 1.83, z + q * (d / 2 - 0.075), S.post, g);
    const n = Math.max(1, Math.round((w - 0.4) / 1.5)), pw = (w - 0.4) / n, f = z + d / 2 + 0.012;   // raised frames on the front
    for (let i = 0; i < n; i++) { const c = x - (w - 0.4) / 2 + pw * (i + 0.5), iw = pw - 0.24; for (const y of [0.85, 2.85]) box(iw, 0.07, 0.03, c, y, f, S.post, g); for (const s of [-1, 1]) box(0.07, 2.07, 0.03, c + s * (iw / 2 - 0.035), 1.85, f, S.post, g); }
  }
  for (const [x, z, w, d, h] of sc.low || []) {
    hit.push(box(w, h, d, x, h / 2, z, S.crate, g)); const f = z + d / 2;
    for (const y of [0.06, h - 0.06]) box(w + 0.04, 0.12, d + 0.04, x, y, z, S.base, g); for (const s of [-1, 1]) box(0.12, h, 0.04, x + s * (w / 2 - 0.06), h / 2, f, S.base, g);
    const b = box(0.1, Math.hypot(w - 0.24, h - 0.24), 0.03, x, h / 2, f + 0.005, S.base, g); b.rotation.z = Math.atan2(w - 0.24, h - 0.24);
  }
  sets[k] = { g, hit };
}
// the aim grid: a dark board with nine sockets and three lit targets in front of it
const board = new T.Group(), cell = i => [(i % 3 - 1) * GRID.gap, GRID.y + (1 - Math.floor(i / 3)) * GRID.gap, GRID.z], balls = [];
{ const m = mat('#1d232b', 0.85), rim = mat('#3a434f', 0.6), sock = mat('#11151a', 0.95), W = GRID.gap * 3 + 0.5, back = box(W, W, 0.12, 0, GRID.y, GRID.z - 0.4, m, board);
  for (const q of [-1, 1]) { box(W + 0.16, 0.08, 0.2, 0, GRID.y + q * (W / 2 + 0.02), GRID.z - 0.38, rim, board); box(0.08, W + 0.12, 0.2, q * (W / 2 + 0.02), GRID.y, GRID.z - 0.38, rim, board); box(0.12, 0.6, 0.12, q * W * 0.36, 0.1, GRID.z - 0.42, rim, board); }
  for (let i = 0; i < 9; i++) { const [x, y, z] = cell(i), o = new T.Mesh(new T.TorusGeometry(GRID.r + 0.03, 0.018, 10, 40), rim), d = new T.Mesh(new T.CircleGeometry(GRID.r + 0.02, 36), sock); o.position.set(x, y, z - 0.33); d.position.set(x, y, z - 0.335); board.add(o, d); }
  const lit = new T.MeshStandardMaterial({ color: '#ff5140', roughness: 0.35, emissive: '#ff2a18', emissiveIntensity: 0.55 }); for (let i = 0; i < GRID.lit; i++) { const o = new T.Mesh(new T.SphereGeometry(GRID.r, 36, 24), lit); o.castShadow = true; board.add(o); balls.push(o); }
  board.visible = false; scene.add(board); sets.grid = { g: board, hit: [back] }; for (const k of ['side', 'tutor']) sets[k] = { g: new T.Group(), hit: [] }; }
// maps: built the first time they are shown
const looks = {}, pmrem = new T.PMREMGenerator(renderer), dot = document.createElement('canvas'), snow = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: '#ffffff', size: 0.045, map: new T.CanvasTexture(dot), depthWrite: false, transparent: true, opacity: 0.85 }));
dot.width = dot.height = 32; { const x = dot.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); }
snow.geometry.setAttribute('position', new T.BufferAttribute(Float32Array.from({ length: 1500 }, (_, i) => i % 3 === 1 ? Math.random() * 8 : i % 3 ? -Math.random() * 21 + 1 : Math.random() * 26 - 13), 3)); snow.frustumCulled = false; scene.add(snow);
let drift = 0.6, onMap = null, hq = null; const sunDir = new T.Vector3();
function dress(k) {
  if (k === onMap) return; onMap = k; const m = MAPS[k];
  if (!looks[k]) {
    reseed(7 + Object.keys(MAPS).indexOf(k) * 101); const g = new T.Group(), h = scenery(g), l = looks[k] = { g, mats: m.make() }; m.decor(h); h.scatter(m.litter);
    for (const s of [-1, 1]) for (const z of [-3.4, -8.4, -12.6, -17.3]) h.prop(m.prop, s * 12.15, z); bake(g); bake(g.userData.fine); g.add(g.userData.fine); l.lights = h.lights;
    scene.add(g); if (h.drift) l.drift = h.drift;
  }
  for (const [n, l] of Object.entries(looks)) l.g.visible = n === k;
  for (const [n, q] of Object.entries(looks[k].mats)) { Object.assign(S[n], q); S[n].metalness = n === 'floor' ? 0 : m.metal; S[n].roughness = 1; S[n].normalScale.setScalar(n === 'floor' ? 0.6 : 0.9); S[n].needsUpdate = true; }
  const [c, power, x, y, z] = m.sun; sun.color.set(c); sun.intensity = power * 1.25; sun.position.set(x * 2, y * 2, z * 2 - 9); sunDir.set(x, y, z).normalize(); sunView.value.copy(sunDir);
  hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2] * 0.62; scene.fog.color.set(m.fog[0]); scene.fog.near = m.fog[1]; scene.fog.far = m.fog[2]; snow.material.color.set(m.motes[0]).multiplyScalar(k === 'ruins' || k === 'roofs' ? 2.5 : 1); snow.material.size = m.motes[1]; drift = m.motes[2]; snow.geometry.setDrawRange(0, k === 'harbour' ? 500 : 170);
  const u = sky.material.uniforms; u.top.value.set(m.sky[0]); u.low.value.set(m.sky[1]); u.sun.value.copy(sunDir); u.sunCol.value.set(c); u.cloud.value = m.cloud; u.stars.value = m.stars || 0;
  if (!looks[k].env) { const s = new T.Scene(); s.add(sky); looks[k].env = pmrem.fromScene(s, 0, 1, 200).texture; scene.add(sky); }
  scene.environment = looks[k].env; scene.environmentIntensity = 0.55; gfx.look(m, sunDir); gfx.lamps(looks[k].lights, m.lampK ?? 1); if (hq != null) { gfx.set(hq); looks[k].g.userData.fine.visible = hq > 0; }
}
const shell = new T.MeshBasicMaterial();
function makeBot() {   // the hit areas: plain invisible shapes inside the figure
  const g = new T.Group(), fig = makeFigure(); scene.add(g); g.visible = false; g.add(fig.g);
  const hit = (geo, x, y) => { const o = new T.Mesh(geo, shell); o.position.set(x, y, 0); o.visible = false; g.add(o); return o; }, cyl = (a, b, h, x, y) => hit(new T.CylinderGeometry(a, b, h, 20), x, y);
  const head = hit(new T.SphereGeometry(0.14, 24, 18), 0, 1.6), parts = [head, cyl(0.24, 0.17, 0.52, 0, 1.17), cyl(0.16, 0.14, 0.2, 0, 0.83), cyl(0.09, 0.07, 0.75, -0.1, 0.38), cyl(0.09, 0.07, 0.75, 0.1, 0.38)];
  for (const s of [-1, 1]) cyl(0.075, 0.065, 0.3, s * 0.255, 1.22).rotation.z = s * 0.2, parts.push(g.children[g.children.length - 1]);
  for (const s of [-1, 1]) { const o = cyl(0.045, 0.045, 0.34, s * 0.256, 0.93); o.position.z = 0.04; o.rotation.x = -0.4; parts.push(o); }
  return { g, head, parts, pose: fig.pose, up: false, seen: null, run: null };
}
const bots = [makeBot(), makeBot()];

const hands = makeRifle(cam), fx = makeEffects(scene), DUST = { yard: '#e8c99c', market: '#e2b878', harbour: '#cfdde6', canal: '#eab077', roofs: '#8b78b8', ruins: '#a3a78a' };


/* ---------- sound ---------- */
let ac;
function blast(g, t, vol, parts, hi, lo, len) {   // layers of filtered noise [length, fade, filter, Hz, level, delay] over a falling thump
  g.gain.value = cfg.vol * vol;
  for (const [l, pow, type, hz, v, at = 0] of parts) { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * l, ac.sampleRate), d = b.getChannelData(0), f = ac.createBiquadFilter(), q = ac.createGain(); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** pow; n.buffer = b; f.type = type; f.frequency.value = hz * (0.95 + Math.random() * 0.1); q.gain.value = v; n.connect(f).connect(q).connect(g); n.start(t + at); }
  const o = ac.createOscillator(), q = ac.createGain(); o.frequency.setValueAtTime(hi, t); o.frequency.exponentialRampToValueAtTime(lo, t + len); q.gain.setValueAtTime(0.9, t); q.gain.exponentialRampToValueAtTime(0.001, t + len + 0.04); o.connect(q).connect(g); o.start(t); o.stop(t + len + 0.06);
}
function sound(kind) {
  if (!cfg.vol) return;
  ac ||= new AudioContext(); const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
  if (kind === 'six') {
    // the six shooter: a deeper, longer bang, then the hammer drawn back and the cylinder clicking into line
    blast(g, t, 0.75, [[0.1, 4, 'highpass', 1000, 0.6], [0.34, 3.5, 'lowpass', 1150, 1.15], [0.95, 4, 'lowpass', 480, 0.5, 0.03], [0.014, 3, 'bandpass', 2600, 0.34, 0.15], [0.018, 3, 'bandpass', 1700, 0.4, 0.2]], 120, 34, 0.24);
  } else if (kind === 'shot') {
    // a rifle: sharp crack, low thump, a short tail off the walls, then the bolt closing
    blast(g, t, 0.55, [[0.09, 5, 'highpass', 1300, 0.55], [0.2, 4, 'lowpass', 1500, 1], [0.5, 5, 'lowpass', 620, 0.32, 0.02], [0.02, 3, 'bandpass', 3400, 0.3, 0.075]], 150, 42, 0.12);
  } else if (kind === 'step') {
    const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 0.09, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * Math.min(1, i / 180)) * (1 - i / d.length) ** 2.5;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420 + Math.random() * 160; n.buffer = b; n.playbackRate.value = 0.9 + Math.random() * 0.2; g.gain.value = cfg.vol * 0.42; n.connect(f).connect(g); n.start();
  } else {
    const o = ac.createOscillator(); o.type = kind === 'bad' ? 'square' : 'sine'; o.frequency.value = kind === 'bad' ? 130 : kind === 'head' ? 1320 : kind === 'good' ? 1050 : 880; g.gain.setValueAtTime(cfg.vol * 0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); o.start(t); o.stop(t + 0.2);
  }
}

/* ---------- movement: the true state only moves at input timestamps ---------- */
const body = { x: 0, z: 0, vx: 0, vz: 0 }, keys = { [-1]: false, 1: false }, held = { fwd: false, back: false, walk: false }, ZMIN = -3, ZMAX = 2;
let clock = 0, trace = [], log = [], peek = null, yaw = 0, pitch = 0, playing = false;
const dir = () => (keys[1] ? 1 : 0) - (keys[-1] ? 1 : 0), ahead = () => (held.fwd ? 1 : 0) - (held.back ? 1 : 0);
const wish = () => { if (shown === 'grid') return null; const r = dir(), f = ahead(); if (!r && !f) return null; const n = Math.hypot(r, f), c = Math.cos(yaw), s = Math.sin(yaw); return { x: (r * c - f * s) / n, z: (-r * s - f * c) / n }; };   // keys follow the view
const top = () => gun().run * (held.walk ? WALK : 1), sideways = (vx, vz) => vx * Math.cos(yaw) - vz * Math.sin(yaw), signed = (vx, vz) => (sideways(vx, vz) < 0 ? -1 : 1) * Math.hypot(vx, vz), pace = () => signed(body.vx, body.vz);
function room(b) { const e = sc.edge; let hit = false; if (Math.abs(b.x) > e) { b.x = Math.sign(b.x) * e; b.vx = 0; hit = true; } if (b.z < ZMIN || b.z > ZMAX) { b.z = b.z < ZMIN ? ZMIN : ZMAX; b.vz = 0; } return hit; }
const newPeek = s => ({ strafe: s, relAt: null, oppAt: null, accurateAt: null });
function advTo(t) {
  const dt = t - clock; if (dt <= 0) return;
  const t0 = clock, dz = DEADZONE * gun().run, fast = 0.5 * gun().run; let pt = t0, pv = Math.hypot(body.vx, body.vz);
  move(body, wish(), dt, top(), accel(), (el, vx, vz) => {
    const nt = t0 + el, a = pv, b = Math.hypot(vx, vz), side = sideways(vx, vz), way = Math.sign(side);
    if (peek) { if (a > dz && b <= dz) peek.accurateAt = pt + (nt - pt) * (a - dz) / (a - b); else if (b > dz) peek.accurateAt = null; }
    if (Math.abs(side) >= fast && (!peek || peek.strafe !== way) && dir() === way) peek = newPeek(way);
    if (nt - trace[trace.length - 1][0] > 3 || b === 0) trace.push([nt, signed(vx, vz)]); pt = nt; pv = b;
  });
  if (room(body) && peek) peek.accurateAt ??= t;
  clock = t; trace.push([t, pace()]);
  while (trace.length > 2 && trace[1][0] < t - 3000) trace.shift();
  while (log.length && log[0].up && log[0].up < t - 3000) log.shift();
}
function setKey(k, down, t) {
  if (keys[k] === down) return;
   advTo(t); keys[k] = down;
  if (down) log.push({ k, dn: t, up: null }); else { const l = log.findLast(q => q.k === k && !q.up); if (l) l.up = t; }
  if (peek) {
    if (k === peek.strafe) { peek.relAt = down ? null : t; if (down) peek.oppAt = null; }
    else if (down) peek.oppAt = t;
  }
  $(k < 0 ? 'kA' : 'kD').classList.toggle('on', down); coach?.key(k, down, t, pace(), top());
}
const CODE = { KeyA: -1, KeyD: 1 }, MOVE = { KeyW: 'fwd', KeyS: 'back', ShiftLeft: 'walk', ShiftRight: 'walk' };
let coach = null;
function setMove(k, down, t) { if (held[k] === down) return; advTo(t); held[k] = down; const el = { fwd: 'kW', back: 'kS' }[k]; if (el) $(el).classList.toggle('on', down); }
addEventListener('keydown', e => { if (!playing) return; if (!/^(F\d+|Escape)$/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (CODE[e.code]) setKey(CODE[e.code], true, e.timeStamp); else if (MOVE[e.code]) setMove(MOVE[e.code], true, e.timeStamp); });
addEventListener('keyup', e => { if (CODE[e.code]) setKey(CODE[e.code], false, e.timeStamp); else if (MOVE[e.code]) setMove(MOVE[e.code], false, e.timeStamp); });
function letGo() { const t = performance.now(); setKey(-1, false, t); setKey(1, false, t); for (const k of Object.keys(held)) setMove(k, false, t); peek = null; }
addEventListener('blur', letGo);
addEventListener('mousemove', e => {
  if (!playing) return; const r = Math.PI / 180 * YAW * cfg.sens;
  advTo(e.timeStamp); yaw -= e.movementX * r; pitch = Math.max(-1.5, Math.min(1.5, pitch - e.movementY * r));
});

/* ---------- shooting ---------- */
const ray = new T.Raycaster(); let lastShot = -1e9, follow = false, mode = 'practice', shots = [];
let shown = 'short', sc = SCENARIOS.short, waves = 0, due = null;   // shown: the layout on screen
const aim = () => shown === 'grid';
function layout(k) { shown = k; sc = SCENARIOS[k] || EXTRA[k]; document.body.classList.toggle('aim', k === 'grid'); document.body.classList.toggle('tutor', k === 'tutor'); if (k === 'grid' && !playing) balls.forEach((b, i) => b.position.set(...cell([1, 3, 8][i]))); for (const [n, q] of Object.entries(sets)) q.g.visible = n === k;
  gfx.walls([...sc.walls.map(w => [...w, 3.7]), [0, -21, 40, 0.6, 5.4], [-13, -8, 0.6, 40, 4.4], [13, -8, 0.6, 40, 4.4]]); }
const clearBots = () => bots.forEach(b => { b.up = b.g.visible = false; b.run = b.seen = null; });
function wave(t) { const px = body.x, pz = body.z;   // place the next enemies out of the player's sight
  if (cfg.scene === 'mix' && waves % 3 === 0) { const l = Object.keys(SCENARIOS).filter(k => k !== shown); layout(l[Math.floor(Math.random() * l.length)]); }
  waves++; clearBots(); if (aim()) return newRun();
  if (sc.fixed) { const b = bots[0]; b.g.position.set(sc.fixed[0], 0, sc.fixed[1]); b.up = b.g.visible = true; return; }
  if (sc.out) {
    const [x, z] = sc.walls[Math.floor(Math.random() * sc.walls.length)], side = Math.random() < 0.5 ? -1 : 1;
    const b = bots[0]; b.run = { x0: x, x: x, v: 0, side, t, phase: 'out', goAt: 0, shot: false }; b.g.position.set(x, 0, z - 0.6); b.up = b.g.visible = true;
  } else {
    const taken = [];
    for (let i = 0; i < sc.count; i++) { const p = pick(sc, px, Math.random, taken, pz); if (!p) break; taken.push(p); bots[i].g.position.set(p.x, 0, p.z); bots[i].up = bots[i].g.visible = true; }
    if (!bots.some(b => b.up)) due = t + 200;   // nowhere is hidden from here: look again shortly
  }
}
const pause = () => { const [a, b] = sc.wait || [260, 260]; return a + Math.random() * (b - a); };
// An enemy that steps out from cover moves by the same rules as the player.
function moveBot(b, t) {
  const r = b.run, dt = Math.min(100, t - r.t); r.t = t; if (dt <= 0) return;
  const far = (r.x - r.x0) * r.side; let d = 0;
  if (r.phase === 'out') { if (far < sc.out - 0.38) d = r.side; else { r.phase = 'stay'; r.goAt = t + sc.stay; } }
  else if (r.phase === 'stay') { if (t >= r.goAt) r.phase = 'back'; }
  else if (far > 0.38) d = -r.side; else if (Math.abs(r.v) < 0.01 || far <= 0.05) { gone(b, t); return; }
  advance(r, d, dt, 5.4, accel()); b.g.position.x = r.x;
}
function gone(b, t) {
  const shot = b.run.shot; clearBots(); due = t + pause(); if (shot) return;
  shots.push({ ok: false, hit: false, kind: 'gone' }); say('bad', 'They got away', 'You had about a second. Stop and shoot as soon as they step out.'); tally();
  if (mode === 'test' && shots.length >= 20) finish();
}
// the aim grid
let run = null;   // { t0: first shot, last: previous hit, at: hit times, end }
function light(i, last) { balls[i].userData.cell = null; const c = nextCell(balls.map(b => b.userData.cell).filter(v => v != null), last); balls[i].userData.cell = c; balls[i].position.set(...cell(c)); }
function newRun() { run = { t0: null, last: null, at: [], streak: 0, best: 0 }; balls.forEach(b => { b.userData.cell = null; }); balls.forEach((_, i) => light(i, i ? null : 4)); }
function shootGrid(t) {
  if (run.t0 == null) { run.t0 = run.last = t; say('', '', ''); } if (mode === 'test' && t - run.t0 >= GRID.seconds * 1000) return;
  ray.set(new T.Vector3(body.x, EYE, body.z), new T.Vector3(0, 0, -1).applyEuler(new T.Euler(pitch, yaw, 0, 'YXZ'))); scene.updateMatrixWorld();
  const h = ray.intersectObjects([...solid, ...sets.grid.hit, ...balls], false)[0], i = h ? balls.indexOf(h.object) : -1, hit = i >= 0;
  sound(cfg.gun === 'classic' ? 'six' : 'shot'); hands.fire(); if (h) fx.tracer(hands.tip(new T.Vector3()), h.point);
  if (hit) { sound('body'); fx.pop(balls[i].position); light(i, balls[i].userData.cell); shots.push({ ok: true, hit: true, ms: t - run.last }); run.last = t; run.at.push(t - run.t0); run.best = Math.max(run.best, ++run.streak); }
  else { if (h) fx.impact(h.point, h.face.normal, '#5a6675'); shots.push({ ok: false, hit: false }); run.streak = 0; }
  tally();
}
const accuracy = () => shots.length ? Math.round(shots.filter(s => s.hit).length / shots.length * 100) : 0, perHit = () => { const l = shots.filter(s => s.hit).slice(1); return l.length ? l.reduce((a, s) => a + s.ms, 0) / l.length : null; };
function tallyGrid(now) {
  const left = mode === 'test' ? Math.max(0, GRID.seconds - (run?.t0 == null ? 0 : (now - run.t0) / 1000)) : null;
  $('score').textContent = shots.filter(s => s.hit).length; $('count').textContent = `${accuracy()}%`; $('pace').textContent = left == null ? `${Math.round(perHit() ?? 0)} ms` : `${left.toFixed(1)} s`;
  let i = $('dots').firstElementChild; if (!i || $('dots').childElementCount > 1) { i = document.createElement('i'); $('dots').replaceChildren(i); } i.style.transform = `scaleX(${left == null ? 0 : left / GRID.seconds})`;
}
function finishGrid() {
  const hit = shots.filter(s => s.hit).length, acc = accuracy(), ms = perHit(), old = cfg.bests.grid, bins = Array.from({ length: 12 }, (_, i) => run.at.filter(t => Math.floor(t / 5000) === i).length);
  if (!old || hit > old.ok || (hit === old.ok && acc > old.hit)) cfg.bests.grid = { ok: hit, hit: acc }; cfg.hist.push({ t: Date.now(), scene: 'grid', map: onMap, ok: hit, hit: acc, delay: ms == null ? null : Math.round(ms), best: run.best }); if (cfg.hist.length > 400) cfg.hist.shift(); save();
  $('resName').textContent = `${GRID.name}, ${MAPS[onMap].name}`; $('resScore').textContent = `${hit} hits in ${GRID.seconds} seconds`; $('resBest').textContent = !old ? 'Your first run here.' : hit > old.ok ? `New best. It was ${old.ok}.` : `Your best is ${old.ok}.`;
  tiles($('resStats'), [['Accuracy', `${acc}%`, `${shots.length} shots`], ['Time per target', ms == null ? 'No hits' : msText(ms), 'average'], ['Best streak', `${run.best}`, 'hits without a miss'], ['Misses', `${shots.length - hit}`]]);
  $('resPlotName').textContent = 'Hits in each 5 seconds'; $('resWhyName').textContent = 'What to work on'; $('resWhy').replaceChildren(); $('result').textContent = !hit ? 'Move the crosshair onto a lit target, then click.' : acc < 80 ? 'Slow down a little. Click only when the crosshair is on the target.' : acc > 94 ? 'Very accurate. Now push for speed, even if you miss a few.' : 'Good balance. Look at the next target before you click the current one.';
  const top = Math.max(10, Math.ceil(Math.max(...bins) / 10) * 10); stop(); show('results'); plot($('resPlot'), bins.map((n, i) => ({ y: n, tip: `${i * 5} to ${i * 5 + 5} seconds: ${n} hits` })), { max: top, ticks: [0, top / 2, top], label: 'Hits in each 5 seconds', xName: 'Part' }); document.exitPointerLock();
}
function shoot(t) {
  if (aim()) return shootGrid(t);
  if (t - lastShot < 1000 / gun().rate - 2) return;
  advTo(t); lastShot = t; const g = gun(), f = Math.hypot(body.vx, body.vz) / g.run;
  // follow: after a good stop you may keep shooting without strafing again
  const wild = f > DEADZONE || (cfg.must && (peek ? !countered(peek) : !follow)), live = bots.filter(b => b.up), eye = new T.Vector3(body.x, EYE, body.z), look = new T.Euler(pitch, yaw, 0, 'YXZ');
  scene.updateMatrixWorld();
  let h, got;
  for (let n = 0; n < 40; n++) {   // too fast, or no counter strafe: the bullet sprays anywhere in the running cone, and one that would hit is thrown again
    const a = Math.random() * Math.PI * 2, m = Math.sqrt(Math.random()) * (g.spread + (wild ? g.sprint : 0)) * Math.PI / 180;
    ray.set(eye, new T.Vector3(Math.cos(a) * Math.tan(m), Math.sin(a) * Math.tan(m), -1).applyEuler(look).normalize());
    h = ray.intersectObjects([...solid, ...sets[shown].hit, ...live.flatMap(b => b.parts)], false)[0];
    got = h && live.find(b => b.parts.includes(h.object)); if (!wild || !got) break;
  }
  if (wild) got = undefined;
  const hit = !!got, hs = hit && h.object === got.head;
  const seen = live.map(b => b.seen).filter(v => v != null), first = hit ? got.seen : seen.length ? Math.min(...seen) : null;
  sound(cfg.gun === 'classic' ? 'six' : 'shot'); hands.fire(); const tip = hands.tip(new T.Vector3()); if (h) fx.tracer(tip, h.point);
  if (h && !hit && !bots.some(b => b.parts.includes(h.object))) fx.impact(h.point, h.face.normal, DUST[onMap]);
  if (hit) { sound(hs ? 'head' : 'body'); fx.kill(got.g, h.point, hs); got.up = got.g.visible = false; got.run = null; if (!bots.some(b => b.up)) due = t + pause(); }
  live.forEach(b => { if (b.run) b.run.shot = true; });
  if (coach) { const p = peek, max = g.run, r = p && judge({ v: pace(), max, strafe: p.strafe, relAt: p.relAt, oppAt: p.oppAt, at: t, accurateAt: p.accurateAt, held: dir(), must: true }); coach.shot(r, hit, timeTo(pace(), DEADZONE * max, dir())); follow = !!r?.ok; if (r) peek = null; return; }
  if (peek) grade(t, hit, hs, first == null ? null : Math.max(0, t - first));
  else if (f > DEADZONE) { sound('bad'); say('bad', 'Still moving', 'Your shot sprayed. Stop before you click.'); }
  else if (hit) say('', 'Hit, but not counted', 'You need a strafe before each shot.');
  else if (cfg.must && !follow) { sound('bad'); say('bad', 'Strafe first', 'Shots spray until you strafe and counter strafe.'); }
  else if (!shots.length) say('', 'Strafe first', 'Hold A or D until you are moving at speed, then stop and shoot.');
}
let drawn = '', graduate = null;
function teach(now, v) {   // the tutorial panel
  coach.frame(now, v, top(), !keys[1] && !keys[-1]); const q = coach.cue(), st = STEPS[coach.step], id = [q.text, coach.step, coach.good, coach.note?.n, coach.done].join();
  if (id !== drawn) {
    drawn = id; const n = coach.note, was = $('coNote').dataset.n; $('coStep').textContent = coach.done ? 'Tutorial finished' : `Step ${coach.step + 1} of ${STEPS.length}: ${st.name}`; $('coCue').textContent = q.text; $('coach').className = q.now ? 'now' : q.quiet ? 'quiet' : '';
    $('coPips').replaceChildren(...Array.from({ length: st.need }, (_, i) => { const e = document.createElement('i'); if (coach.done || i < coach.good) e.className = 'y'; return e; }));
    $('coNote').textContent = n?.text || ''; $('coNote').className = n?.ok ? 'ok' : n?.ok === false ? 'bad' : ''; $('coAbout').textContent = coach.done ? 'Next up is left and right practice, with no prompts.' : st.about;
    $('kA').classList.toggle('want', q.keys.includes(-1)); $('kD').classList.toggle('want', q.keys.includes(1)); if (n && `${n.n}` !== was) { $('coNote').dataset.n = n.n; if (n.ok === false) sound('bad'); else if (n.ok) sound('good'); }
  }
  if (coach.done && graduate == null) { graduate = now + 3200; cfg.learned = true; save(); }
  if (graduate != null && now > graduate) { graduate = coach = null; cfg.scene = 'side'; save(); shots = []; played = 'side'; follow = false; peek = null; ['kA', 'kD'].forEach(k => $(k).classList.remove('want')); layout('side'); heads('practice'); fx.clear(); wave(now); tally(); say('ok', 'Left and right practice', 'You decide when to go. Strafe one way, stop, shoot, then go the other way.'); }
}
const heads = m => ['tl0', 'tl1', 'tl2'].forEach((k, i) => { $(k).textContent = (aim() ? ['Hits', 'Accuracy', m === 'test' ? 'Time left' : 'Time per target'] : ['Clean stops', 'Shots', 'Let go to shot'])[i]; });
const say = (c, a, b) => { $('verdict').className = c; $('verdict').firstElementChild.textContent = a; $('verdict').lastElementChild.textContent = b; };
const K = s => s > 0 ? 'D' : 'A';
function grade(t, hit, hs, saw) {
  const p = peek, S = K(p.strafe), O = K(-p.strafe), max = gun().run;
  const r = judge({ v: pace(), max, strafe: p.strafe, relAt: p.relAt, oppAt: p.oppAt, at: t, accurateAt: p.accurateAt, held: dir(), must: cfg.must });
  const ms = n => `${Math.round(n)} ms`; let head, txt;
  if (['early', 'running', 'overheld'].includes(r.kind) && ahead()) { head = 'Still moving'; txt = `Your shot sprayed because ${held.fwd ? 'W' : 'S'} was still down.`; }
  else if (r.kind === 'early') { head = 'Too early'; txt = `Your shot sprayed. Click about ${ms(Math.max(1, timeTo(pace(), DEADZONE * max, dir())))} later.`; }
  else if (r.kind === 'running') { head = 'Still running'; txt = `Your shot sprayed because ${S} was still down. Let go and tap ${O} before you click.`; }
  else if (r.kind === 'overheld') { head = 'Held too long'; txt = `${O} was down so long that you started running the other way, so your shot sprayed. Make it a shorter tap.`; }
  else if (r.kind === 'nocounter') { head = 'No counter strafe'; txt = r.gap == null ? `You only let go of ${S}, so your shot sprayed. Tap ${O} as you let go.` : `${O} came ${ms(r.gap)} after you let go, too late to stop you, so your shot sprayed.`; }
  else {
    head = r.kind === 'slow' ? hit ? 'Hit, but slow' : 'Stopped, but slow' : hit ? hs ? 'Clean, headshot' : 'Clean hit' : 'Clean stop, missed aim';
    txt = r.late != null ? `You were accurate ${ms(r.late)} before you clicked. ` : '';
    txt += r.gap == null ? `You didn't tap ${O}.` : r.gap > 30 ? `${O} came ${ms(r.gap)} late.` : r.gap < -30 ? `Both keys were down for ${ms(-r.gap)}.` : 'Good key swap.';
  }
  if (hit && bots.some(b => b.up)) txt += ' One more to find.'; if (shown === 'side') txt += ` Now go ${p.strafe > 0 ? 'left' : 'right'}.`;
  if (!r.ok) sound('bad'); follow = r.ok;
  say(r.ok ? 'ok' : 'bad', head, txt);
  shots.push({ ok: r.ok, hit, gap: r.gap, delay: r.delay, late: r.late, kind: r.kind, saw }); peek = null;
  chart(t, r, max, saw); tally();
  if (mode === 'test' && shots.length >= 20) finish();
}
const avg = (k, l) => { const a = l.map(s => s[k]).filter(v => v != null); return a.length ? a.reduce((x, y) => x + y) / a.length : null; };
function tally() {
  if (aim()) return tallyGrid(performance.now()); if (coach) return;
  const ok = shots.filter(s => s.ok).length, n = shots.length, l = mode === 'test' ? shots : shots.slice(-20);
$('score').textContent = n ? `${Math.round(ok / n * 100)}%` : '0%'; $('count').textContent = mode === 'test' ? `${n} of 20` : n; $('pace').textContent = `${Math.round(avg('delay', shots.filter(s => s.ok)) ?? 0)} ms`;
  $('dots').replaceChildren(...Array.from({ length: 20 }, (_, i) => { const e = document.createElement('i'); if (l[i]) e.className = l[i].ok ? 'y' : 'n'; return e; }));
}

/* ---------- last strafe chart ---------- */
function chart(at, r, max, saw) {
  $('last').classList.remove('none'); const c = $('chart'), W = c.width = c.clientWidth, H = c.height = c.clientHeight, x = c.getContext('2d');
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), lab = rem * 1.6, row = rem * 1.1, base = H - 2 * (row + rem * 0.35) - 4;
  const end = at + 40, start = Math.min(at - 420, (r.delay != null ? at - Math.min(r.delay, 900) : at) - 180), X = t => lab + (t - start) / (end - start) * (W - lab);
  const Y = v => base - Math.abs(v) / max * (base - 6);
  x.fillStyle = 'rgba(99,210,195,.22)'; x.fillRect(lab, Y(DEADZONE * max), W - lab, base - Y(DEADZONE * max));
  x.fillStyle = '#63d2c3'; x.font = `600 ${rem * 0.93}px Barlow`; x.textBaseline = 'bottom'; x.fillText('Accurate', lab + 5, base - 3);
  x.save(); x.beginPath(); x.rect(lab, 0, W - lab, H); x.clip();
  x.beginPath(); trace.forEach(([t, v], i) => i ? x.lineTo(X(t), Y(v)) : x.moveTo(X(t), Y(v))); x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineJoin = 'round'; x.stroke();
  [-1, 1].forEach((k, i) => { const y = base + rem * 0.35 + i * (row + rem * 0.35); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(lab, y, W - lab, row); x.fillStyle = '#fff'; for (const l of log) if (l.k === k) x.fillRect(X(l.dn), y, X(l.up ?? end) - X(l.dn), row); });
  x.fillStyle = r.ok ? '#63d2c3' : '#ff6470'; x.fillRect(X(at) - 1.5, 0, 3, H); x.restore();
  x.fillStyle = '#fff'; x.font = `700 ${rem * 1.1}px Saira`; x.textBaseline = 'middle'; ['A', 'D'].forEach((k, i) => x.fillText(k, 2, base + rem * 0.35 + row / 2 + i * (row + rem * 0.35)));
  const f = v => v == null ? 'None' : `${Math.round(v)} ms`;
  $('nums').replaceChildren(...[['Key swap gap', f(r.gap)], ['Let go to shot', f(r.delay)], ...(sc.fixed ? [] : [['Saw them to shot', f(saw)]]), ['Speed at shot', `${Math.round(Math.abs(pace()) / max * 100)}%`]].map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
}

/* ---------- menu and flow ---------- */
let locking = false, played = null, screen = 'title', left = -1e9;
const canResume = () => mode === 'practice' && shots.length > 0 && played === cfg.scene;
const label = () => { $('practiceText').textContent = cfg.scene === 'tutor' ? 'Start tutorial' : canResume() ? 'Continue practice' : 'Practice'; }; label();
const FOCUS = { title: 'play', setup: 'practice', settings: 'sens', progress: 'proScene', results: 'again' };
const metaOf = k => SCENARIOS[k] || EXTRA[k], nameOf = k => metaOf(k).name, testsOf = k => cfg.hist.filter(h => k ? h.scene === k : h.scene !== 'grid'), msText = v => v == null ? 'None yet' : `${Math.round(v)} ms`;
function show(n) {
  screen = n; document.body.dataset.screen = n; $('msg').textContent = ''; for (const k of ['setup', 'progress', 'settings']) $(`tab-${k}`).setAttribute('aria-current', k === n ? 'page' : 'false');
  if (n === 'setup') info(); if (n === 'progress') progress(); $(FOCUS[n]).focus({ preventScroll: true }); size();
}
function cards(host, list, cur, key, extra) {
  $(host).replaceChildren(...list.map(([k, q]) => {
    const b = document.createElement('button'), n = document.createElement('b'); b.type = 'button'; b.id = `${host === 'scenes' ? 'sc' : 'map'}-${k}`; b.setAttribute('aria-pressed', k === cur);
    if (q.swatch) { const w = document.createElement('i'); w.style.backgroundImage = `url(img/${k}.webp),linear-gradient(180deg,${q.swatch.join()})`; b.append(w); }
    n.textContent = q.name; b.append(n); const m = extra?.(k); if (m) { const e = document.createElement('small'); e.textContent = m; b.append(e); } if (q.about) { const a = document.createElement('span'); a.textContent = q.about; b.append(a); }
    b.onclick = () => { cfg[key] = k; save(); showScenes(); label(); info(); $(b.id).focus({ preventScroll: true }); }; return b;
  }));
}
function info() {   // the panel about the chosen scenario
  const k = cfg.scene, g = k === 'grid', l = testsOf(k), b = cfg.bests[k], last = l.slice(-20), top = g ? Math.max(20, Math.ceil(Math.max(0, ...last.map(h => h.ok)) / 20) * 20) : 20; $('infoName').textContent = nameOf(k); $('infoAbout').textContent = metaOf(k).about;
  const T0 = k === 'tutor'; for (const id of ['test', 'infoStats', 'infoPlot', 'infoPlotName']) $(id).style.display = T0 ? 'none' : '';
  $('test').textContent = g ? `${GRID.seconds}-second run` : '20-shot test'; $('infoPlotName').textContent = g ? 'Hits in your last runs' : 'Clean stops in your last tests'; $('how').textContent = T0 ? 'Four short steps: get up to speed, stop fast, shoot as you stop, then do it without help. After that it moves on to left and right practice.' : g ? 'Shoot the lit targets as fast as you can. In a run, the clock starts on your first shot. Esc brings you back here.' : 'Strafe with A or D, let go, tap the opposite key, and click once you have stopped. W and S also move, Shift walks, and Esc brings you back here.';
  tiles($('infoStats'), [[g ? 'Best run' : 'Best test', b ? g ? `${b.ok} hits` : `${b.ok} of 20` : 'None yet'], [g ? 'Runs finished' : 'Tests finished', `${l.length}`]]);
  plot($('infoPlot'), last.map(h => ({ y: h.ok, tip: g ? `${h.ok} hits, ${h.hit}% accuracy` : `${h.ok} of 20 clean stops` })), { max: top, ticks: [0, top / 2, top], label: $('infoPlotName').textContent });
}
const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function progress() {
  const sel = $('proScene'), k = sel.value; sel.replaceChildren(...[['', 'All strafe scenarios'], ...LIST.slice(1).map(([k, q]) => [k, q.name])].map(([v, t]) => new Option(t, v))); sel.value = k || '';
  const g = k === 'grid', l = testsOf(k), ten = l.slice(-10), any = l.length > 0; $('proNone').hidden = any; for (const id of ['proStats', 'proPlots', 'proTable']) $(id).style.display = any ? '' : 'none'; if (!any) return;
  tiles($('proStats'), [[g ? 'Runs finished' : 'Tests finished', `${l.length}`], [g ? 'Best run' : 'Best test', `${Math.max(...l.map(h => h.ok))} ${g ? 'hits' : 'of 20'}`], [g ? 'Average hits' : 'Average clean stops', mean(ten.map(h => h.ok)).toFixed(1), `last ${ten.length} of your ${g ? 'runs' : 'tests'}`], g ? ['Average accuracy', `${Math.round(mean(ten.map(h => h.hit)))}%`, `last ${ten.length} of your runs`] : ['Average let go to shot', msText(mean(ten.map(h => h.delay))), 'clean stops only']]);
  const p = l.slice(-40), top = Math.max(200, Math.ceil(Math.max(...p.map(h => h.delay || 0)) / 100) * 100);
  const most = g ? Math.max(20, Math.ceil(Math.max(...p.map(h => h.ok)) / 20) * 20) : 20; $('proOkName').textContent = g ? 'Hits per run' : 'Clean stops per test, out of 20'; $('proMsName').textContent = g ? 'Average time per target, in ms' : 'Average time from letting go to a clean shot, in ms'; $('proTable').tHead.rows[0].replaceChildren(...['When', 'Scenario', ...(g ? ['Hits', 'Accuracy', 'Time per target', 'Best streak'] : ['Clean stops', 'Hits', 'Let go to shot', 'Key swap gap'])].map(t => { const e = document.createElement('th'); e.textContent = t; return e; }));
  plot($('proOk'), p.map(h => ({ y: h.ok, tip: `${when(h.t)}: ${h.ok} ${g ? 'hits' : 'of 20'}` })), { max: most, ticks: [0, most / 4, most / 2, most * 0.75, most], label: $('proOkName').textContent }); plot($('proMs'), p.map(h => ({ y: h.delay, tip: `${when(h.t)}: ${msText(h.delay)}` })), { max: top, ticks: [0, top / 2, top], label: 'Average time to a clean shot per test' });
  $('proTable').tBodies[0].replaceChildren(...l.slice(-12).reverse().map(h => { const r = document.createElement('tr'); for (const t of [when(h.t), nameOf(h.scene), ...(g ? [`${h.ok}`, `${h.hit}%`, msText(h.delay), `${h.best}`] : [`${h.ok} of 20`, `${h.hit}`, msText(h.delay), msText(h.gap)])]) r.insertCell().textContent = t; return r; }));
}
$('proScene').onchange = progress;
const pickMap = () => { const l = Object.keys(MAPS).filter(k => k !== onMap); return l[Math.floor(Math.random() * l.length)]; };
function showScenes() {
  cards('scenes', LIST, cfg.scene, 'scene', k => k === 'tutor' ? cfg.learned && 'Done' : cfg.bests[k] && (k === 'grid' ? `${cfg.bests[k].ok} hits` : `${cfg.bests[k].ok}/20`)); cards('maps', [...Object.entries(MAPS), ['random', RANDOM]], cfg.map, 'map');
  layout(cfg.scene === 'mix' ? 'hidden' : cfg.scene); if (cfg.map !== 'random') dress(cfg.map); else if (!onMap) dress(pickMap());
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function start(m) {
  if (locking) return; locking = true; $('msg').textContent = '';
  for (let n = 0; n < 6 && !document.pointerLockElement; n++) {   // the mouse can't be captured again for about a second after Esc
    if (n) await wait(350);
    try { await $('scene').requestPointerLock({ unadjustedMovement: true }); } catch (e) { if (e.name === 'NotSupportedError') try { await $('scene').requestPointerLock(); } catch {} }
  }
  if (!document.pointerLockElement) { $('msg').textContent = 'The mouse was not ready. Wait a second and try again.'; locking = false; return; }
  locking = false; if (!document.pointerLockElement) return;
  const resume = m === 'practice' && canResume();
  mode = m; played = cfg.scene; if (!resume) { shots = []; body.x = body.z = 0; yaw = pitch = 0; fx.clear(); $('nums').replaceChildren(); $('last').classList.add('none'); }
  if (cfg.map === 'random' && !resume) dress(pickMap());
  body.vx = body.vz = 0; clock = performance.now(); trace = [[clock, 0]]; log = []; peek = null; lastShot = clock; due = null; waves = 0; follow = false;
  if (cfg.scene !== 'mix') layout(cfg.scene); heads(m); graduate = null; drawn = ''; coach = cfg.scene === 'tutor' ? makeCoach() : null; $('coNote').dataset.n = ''; wave(clock); tally(); say('', '', resume ? '' : aim() && m === 'test' ? 'The clock starts on your first shot.' : metaOf(cfg.scene).about);
  document.activeElement?.blur(); document.body.classList.add('play'); playing = true; size();
}
function stop() {
  if (!playing) return; coach = null; ['kA', 'kD'].forEach(k => $(k).classList.remove('want')); letGo(); playing = false; document.body.classList.remove('play'); left = performance.now();
  label(); showScenes(); show('setup'); $('last').classList.toggle('none', !shots.length);
}
function finish() {
  const ok = shots.filter(s => s.ok).length, hit = shots.filter(s => s.hit).length, d = avg('delay', shots.filter(s => s.ok));
  const c = {}; shots.forEach(s => { if (!s.ok) c[s.kind] = (c[s.kind] || 0) + 1; });
  const worst = Object.entries(c).sort((a, b) => b[1] - a[1])[0], old = cfg.bests[cfg.scene];
  const tip = !worst ? hit < 10 ? 'Every stop was clean. Now work on your aim.' : 'Every stop was clean. Work on clicking sooner.' : { early: 'Most misses were clicks before you had stopped.', overheld: 'Most misses came from holding the second key too long.', running: 'Most misses were shots with the strafe key still down.', nocounter: 'Most misses were stops without tapping the opposite key.', gone: 'Most misses were enemies who got back to cover.' }[worst[0]];
  if (!old || ok > old.ok || (ok === old.ok && hit > old.hit)) { cfg.bests[cfg.scene] = { ok, hit }; save(); }
  $('resPlotName').textContent = 'Time from letting go to each shot, in ms'; $('resWhyName').textContent = 'What went wrong';
  const sum = summary(shots, cfg.scene, onMap), all = [...shots], again = mode; cfg.hist.push(sum); if (cfg.hist.length > 400) cfg.hist.shift(); save();
  $('resName').textContent = `${nameOf(cfg.scene)}, ${MAPS[onMap].name}`; $('resScore').textContent = `${ok} of 20 clean stops`; $('resBest').textContent = !old ? 'Your first test here.' : ok > old.ok ? `New best. It was ${old.ok}.` : `Your best is ${old.ok}.`;
  tiles($('resStats'), [['Hits', `${hit} of 20`], ['Let go to shot', d == null ? 'No clean stops' : msText(d), 'average of clean stops'], ['Saw them to shot', sc.fixed ? 'Always in view' : sum.saw == null ? 'No hits' : msText(sum.saw), sc.fixed ? '' : 'average of hits'], ['Key swap gap', msText(sum.gap), 'average']]);
  const bars = Object.entries(c).sort((a, b) => b[1] - a[1]); $('resWhy').replaceChildren(...bars.map(([k, n]) => { const r = document.createElement('div'), a = document.createElement('span'), v = document.createElement('b'), i = document.createElement('i'); a.textContent = WHY[k] || k; v.textContent = n; i.style.width = `${n / 20 * 100}%`; r.append(a, v, i); return r; })); $('result').textContent = tip;
  stop(); show('results'); const top = Math.max(300, Math.ceil(Math.max(...all.map(s => Math.min(900, s.delay || 0))) / 100) * 100);
  plot($('resPlot'), all.map((s, i) => ({ y: s.delay == null ? null : Math.min(top, s.delay), ok: s.ok, tip: `Shot ${i + 1}: ${s.delay == null ? 'no strafe key let go' : msText(s.delay)}, ${s.ok ? 'clean' : (WHY[s.kind] || '').toLowerCase()}` })), { max: top, ticks: [0, top / 2, top], line: false, label: 'Time from letting go to each shot' });
  document.exitPointerLock();
}
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) stop(); });
addEventListener('mousedown', e => { if (playing && e.button === 0) shoot(e.timeStamp); });
$('practice').onclick = () => start('practice'); $('test').onclick = () => start('test'); $('quit').onclick = () => window.close();
$('play').onclick = $('tab-setup').onclick = $('toSetup').onclick = () => show('setup'); $('toSettings').onclick = $('tab-settings').onclick = () => show('settings'); $('toProgress').onclick = $('tab-progress').onclick = () => show('progress'); $('home').onclick = () => show('title');
$('again').onclick = () => start('test'); $('toPractice').onclick = () => { shots = []; start('practice'); };
for (const k of ['blur', 'film']) { $(k).checked = cfg[k]; $(k).onchange = e => { cfg[k] = e.target.checked; save(); gfx.style?.(cfg.blur, cfg.film); }; }
addEventListener('keydown', e => {
  if (playing || locking) return; const el = document.activeElement, field = /INPUT|SELECT/.test(el?.tagName);
  if (e.key === 'Enter') {
    if (e.repeat) return e.preventDefault(); if (field) return;
    if (el?.closest('#scenes,#maps') || (!['settings', 'progress'].includes(screen) && el?.tagName !== 'BUTTON' && el?.tagName !== 'SUMMARY')) { e.preventDefault(); if (screen === 'title') show('setup'); else start(screen === 'results' ? 'test' : 'practice'); }
  } else if (e.key === 'Escape' && !e.repeat && performance.now() - left > 500) { if (screen !== 'title') show(screen === 'results' ? 'setup' : 'title'); }
  else if (/^Arrow/.test(e.key) && !field) { const l = [...document.querySelectorAll(`#${screen} button:not([disabled])`)], i = l.indexOf(el), n = /Down|Right/.test(e.key) ? 1 : -1; e.preventDefault(); l[(i + n + l.length) % l.length]?.focus(); }
});
$('gfx').onchange = e => { cfg.gfx = e.target.value; save(); slow = 0; quality(TIER[cfg.gfx]); };

/* ---------- updates ---------- */
const tr = window.trainer;
if (tr) {
  let act = 'check'; const b = $('upBtn'), m = $('upMsg');
  const set = (a, label, msg, main) => { act = a; b.textContent = label; b.className = main ? 'main' : 'quiet'; m.textContent = msg; b.disabled = false; $('upBig').hidden = !main; $('upBig').disabled = false; $('upBig').textContent = label; };
  const check = async quiet => {
    b.disabled = true; if (!quiet) m.textContent = 'Checking...';
    const r = await tr.check();
    if (r.state === 'ready') set('install', `Update to ${r.version}`, '', true);
    else if (r.state === 'installer') set('download', `Get version ${r.version}`, 'This one needs the new installer.', true);
    else set('check', 'Check for updates', quiet ? '' : r.state === 'latest' ? 'You have the newest version. A brand new one can take 5 minutes to reach you.' : "Couldn't check for updates.");
  };
  $('upBig').onclick = () => { $('upBig').disabled = true; $('upBig').textContent = 'Updating...'; b.click(); };
  b.onclick = async () => {
    if (act === 'check') return check(false);
    if (act === 'download') return tr.openDownload();
    b.disabled = true; m.textContent = 'Updating...';
    if (!await tr.install()) set('check', 'Check for updates', 'The update did not finish. Try again in a few minutes.');
  };
  // keep looking while the menu is open, so a new version shows up without closing the app
  let looked = Date.now(); const again = () => { if (playing || act !== 'check' || b.disabled || Date.now() - looked < 60e3) return; looked = Date.now(); check(true); };
  setInterval(() => { if (Date.now() - looked > 170e3) again(); }, 10e3); addEventListener('focus', again);
  tr.version().then(v => { $('ver').textContent = `Version ${v}`; }); check(true);
} else $('update').hidden = true;

/* ---------- frame ---------- */
function size() {
  renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight;
  if (!playing && screen === 'setup') cam.setViewOffset(innerWidth, innerHeight, innerWidth * 0.02, innerHeight * 0.1, innerWidth, innerHeight); else cam.clearViewOffset(); cam.updateProjectionMatrix();
}
let slow = 0, last = 0, still = '', probe = cfg.frame ? null : [];
const TIER = { auto: 2, high: 2, mid: 1, low: 0 };
function quality(h) { hq = h; slow = 0; gfx.set(h); if (onMap) looks[onMap].g.userData.fine.visible = h > 0; $('gfxNote').textContent = cfg.gfx === 'auto' ? h > 1 || probe ? 'Using full graphics.' : `Using ${h ? 'balanced' : 'fast'} graphics, because ${h ? 'full' : 'balanced'} graphics ran slowly here.` : ''; }
showCfg(); showScenes(); $('gfx').value = cfg.gfx; quality(probe ? 0 : TIER[cfg.gfx]); show('title'); addEventListener('resize', size);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let shownV = 0, fpsAt = 0, fpsN = 0, stride = 0;
function frame(now) {   // the display's own frame time keeps strafing even
  const s = { ...body }, dt = now - last; last = now;
  if (probe) { if (now > 1500) probe.push(dt); if (now > 2700 && probe.length > 20) { cfg.frame = probe.sort((a, b) => a - b)[probe.length >> 1]; save(); probe = null; quality(TIER[cfg.gfx]); } else if (now > 4000) { probe = null; quality(TIER[cfg.gfx]); } }   // first run: how fast can this screen go?
  if (cfg.gfx === 'auto' && hq && !probe && document.hasFocus() && now > 5000 && dt < 2000) { const ok = Math.max(8, Math.min(20.5, (cfg.frame || 16.7) * 1.25)); slow = Math.max(0, slow + (dt > ok ? Math.min(dt, 300) : -2 * dt)); if (slow > 1200) quality(hq - 1); }   // full graphics must keep up
  if (playing) {
    move(s, wish(), Math.max(0, now - clock), top(), accel()); room(s); s.v = Math.hypot(s.vx, s.vz); shownV = signed(s.vx, s.vz);
    stride = s.v > gun().run * (WALK + 0.05) ? stride + s.v * dt / 1000 : 0; if (stride > 1.75) { stride -= 1.75; sound('step'); }
    if (due != null && now >= due) { due = null; wave(now); }
    for (const b of bots) if (b.up) { if (b.run) moveBot(b, now); if (b.up && !sc.fixed && b.seen == null && headShows(sc, s.x, b.g.position.x, b.g.position.z, s.z)) b.seen = now; }
    if (coach) teach(now, shownV);
    if (aim() && run) { tallyGrid(now); if (mode === 'test' && run.t0 != null && now - run.t0 >= GRID.seconds * 1000) finishGrid(); }
    const f = Math.abs(s.v) / gun().run, fast = f > DEADZONE;
    $('mps').textContent = Math.abs(s.v).toFixed(1); $('fill').style.transform = `scaleX(${f})`; $('speed').classList.toggle('fast', fast); $('state').textContent = fast ? 'Too fast to shoot' : 'Accurate';
    cam.position.set(s.x, EYE, s.z); cam.rotation.set(pitch, yaw, 0);
  } else { const t = calm ? 0 : now / 1000; const q = aim() ? 0.3 : 1; cam.position.set((2.6 * Math.sin(t * 0.16) + 0.6) * q, 1.75 + 0.05 * Math.sin(t * 0.5), 0.4); cam.rotation.set(0.05, -0.1 * q * Math.sin(t * 0.16 + 0.5), 0); }
  hands.root.visible = playing; hands.kind(cfg.gun === 'classic' ? 'six' : 'rifle'); hands.light.visible = hq > 0; hands.update(dt, playing ? sideways(s.vx, s.vz) : 0, yaw, pitch, playing ? s.v : 0); fx.update(dt);
  for (const b of bots) if (b.up) { b.g.rotation.y = Math.round(Math.atan2(cam.position.x - b.g.position.x, cam.position.z - b.g.position.z) * 16) / 16; b.pose(now / 1000, b.run ? b.run.v : 0); }
  { const p = snow.geometry.attributes.position, d = Math.min(0.1, dt / 1000), w = drift > 0.5 ? 0.1 : 0.22; for (let i = 0; i < snow.geometry.drawRange.count; i++) { let y = p.getY(i) - d * drift * (0.8 + (i % 5) * 0.13); if (y < 0) y += 8; else if (y > 8) y -= 8; p.setY(i, y); p.setX(i, p.getX(i) + d * w * Math.sin(now / 1900 + i)); } p.needsUpdate = true; }
  const key = (fx.falling() ? now : '') + onMap + shown + hq + bots.map(b => b.g.visible ? [...b.g.position, b.g.rotation.x, b.g.rotation.y, b.g.rotation.z].join() : '').join('|'); if (key !== still) { still = key; renderer.shadowMap.needsUpdate = true; }   // shadows are only redrawn when something moved
  if (++fpsN && now - fpsAt > 500) { $('fps').textContent = `${Math.round(fpsN * 1000 / (now - fpsAt))} fps`; fpsAt = now; fpsN = 0; }
  if (hq) looks[onMap].drift?.(now / 1000, dt / 1000); gfx.focus(playing); gfx.render(now / 1000); requestAnimationFrame(frame);
}
requestAnimationFrame(frame); tr?.ready();

globalThis.__cst = () => ({ at: body.x, x: cam.position.x, z: cam.position.z, v: shownV, yaw, pitch, scene: shown, map: onMap, hq: hq > 0, level: hq, screen, coach: coach && { step: coach.step, good: coach.good, side: coach.side, phase: coach.phase, note: coach.note?.text }, calls: gfx.calls(), tris: renderer.info.render.triangles, targets: aim() ? balls.map(b => b.position.toArray()) : [], bots: bots.filter(b => b.up).map(b => ({ x: b.g.position.x, z: b.g.position.z, seen: b.seen != null })) });   // read-only, for the automated check
