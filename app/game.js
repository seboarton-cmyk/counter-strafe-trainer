import * as T from './lib/three.module.js';
import { advance, timeTo, judge, countered, DEADZONE } from './model.js';
import { SCENARIOS, MIX, pick, headShows } from './scenarios.js';
const $ = i => document.getElementById(i);

/* ---------- settings ---------- */
const GUNS = {   // run speed m/s, shots per second, first-shot spread in degrees, added spread while moving too fast
  phantom: { run: 5.4, rate: 11, spread: 0.2, sprint: 6 },
  vandal: { run: 5.4, rate: 9.75, spread: 0.25, sprint: 6 },
  classic: { run: 5.73, rate: 6.75, spread: 0.4, sprint: 2.3 },
};
const YAW = 0.07;                      // Valorant: degrees per mouse count at sensitivity 1
const DEF = { gun: 'phantom', sens: 0.4, vol: 0.5, build: 264, scene: 'short', bests: {}, cross: 'white', size: 6, dot: false, must: true };
const CROSS = { white: '#ffffff', green: '#3dff6e', cyan: '#35f3ff', yellow: '#fff23d', pink: '#ff5ad1' };
let cfg = { ...DEF };
try { cfg = { ...DEF, ...JSON.parse(localStorage.getItem('cst') || '{}') }; } catch {}
if (cfg.best) { cfg.bests = { short: cfg.best, ...cfg.bests }; delete cfg.best; }   // saved by version 1.1
if (cfg.scene !== 'mix' && !SCENARIOS[cfg.scene]) cfg.scene = 'short';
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
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(); scene.background = new T.Color('#a9d3dc'); scene.fog = new T.Fog('#e9d8bd', 22, 70);
const cam = new T.PerspectiveCamera(70.53, 16 / 9, 0.05, 120); cam.rotation.order = 'YXZ'; scene.add(cam);
scene.add(new T.HemisphereLight('#dff3ff', '#b98a5e', 1.7));
const sun = new T.DirectionalLight('#fff0d2', 2.6); sun.position.set(-9, 14, 5); sun.target.position.set(0, 0, -9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 16, bottom: -16, far: 50 }); scene.add(sun, sun.target);
const mat = (c, r = 0.9) => new T.MeshStandardMaterial({ color: c, roughness: r });
function box(w, h, d, x, y, z, c, parent = scene) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c) : c);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const EYE = 1.6, solid = [];
solid.push(box(40, 0.2, 40, 0, -0.1, -8, '#d8b88a'));
solid.push(box(40, 5, 0.6, 0, 2.5, -21, '#e8c99c'), box(40, 0.5, 0.9, 0, 5.1, -21, '#b5573f'));
for (const s of [-1, 1]) solid.push(box(0.6, 4, 40, s * 13, 2, -8, '#dcb98b'), box(0.9, 0.45, 40, s * 13, 4.1, -8, '#b5573f'));
for (let x = -9; x <= 9; x += 3) solid.push(box(0.5, 5, 0.3, x, 2.5, -20.6, '#d9b27f'));
for (let x = -12; x <= 12; x += 2) box(0.05, 0.012, 34, x, 0.002, -5, '#c5a271').castShadow = false;  // floor lines make speed readable
for (let z = -18; z <= 4; z += 2) box(26, 0.012, 0.05, 0, 0.002, z, '#c5a271').castShadow = false;

// walls and crates of each scenario, shown one set at a time
const sets = {};
for (const [k, sc] of Object.entries(SCENARIOS)) {
  const g = new T.Group(), hit = []; g.visible = false; scene.add(g);
  for (const [x, z, w, d] of sc.walls) hit.push(box(w, 3.4, d, x, 1.7, z, '#b5573f', g), box(w + 0.2, 0.3, d + 0.2, x, 0.15, z, '#7f3a30', g), box(w + 0.2, 0.25, d + 0.2, x, 3.5, z, '#7f3a30', g));
  for (const [x, z, w, d, h] of sc.low || []) hit.push(box(w, h, d, x, h / 2, z, '#3f7f80', g));
  sets[k] = { g, hit };
}
const shell = mat('#f3ead9', 0.5), dark = mat('#38444c', 0.6), red = mat('#e63946', 0.5);
function makeBot() {
  const g = new T.Group(); scene.add(g); g.visible = false;
  const cyl = (a, b, h, x, y, m) => { const o = new T.Mesh(new T.CylinderGeometry(a, b, h, 20), m); o.position.set(x, y, 0); o.castShadow = true; g.add(o); return o; };
  const head = new T.Mesh(new T.SphereGeometry(0.14, 24, 18), shell); head.position.y = 1.6; head.castShadow = true; g.add(head);
  box(0.2, 0.06, 0.04, 0, 1.62, 0.125, red, g);
  const parts = [head, cyl(0.24, 0.17, 0.52, 0, 1.17, red), cyl(0.16, 0.14, 0.2, 0, 0.83, dark), cyl(0.09, 0.07, 0.75, -0.1, 0.38, dark), cyl(0.09, 0.07, 0.75, 0.1, 0.38, dark)];
  cyl(0.06, 0.06, 0.12, 0, 1.44, dark); for (const s of [-1, 1]) { const a = cyl(0.055, 0.05, 0.55, s * 0.3, 1.13, dark); a.rotation.z = s * 0.14; }
  return { g, head, parts, up: false, seen: null, run: null };
}
const bots = [makeBot(), makeBot()];

const stick = new T.Group(); cam.add(stick); stick.position.set(0.2, -0.19, -0.62); stick.scale.setScalar(0.8);
{ // a plain wooden stick, pointing where you look
  const wood = mat('#8a5a34', 0.85), bark = mat('#6b4226', 0.9);
  const rod = (a, b, l, x, y, z, m, tilt = 0) => { const o = new T.Mesh(new T.CylinderGeometry(a, b, l, 9), m); o.rotation.set(-Math.PI / 2 + tilt, 0, 0); o.position.set(x, y, z); stick.add(o); return o; };
  rod(0.013, 0.021, 0.8, 0, 0, -0.18, wood); for (const z of [0.1, -0.12, -0.36]) rod(0.021, 0.023, 0.025, 0, 0, z, bark);
  rod(0.004, 0.009, 0.09, 0, 0.03, -0.27, bark, 0.8);
}
const flash = new T.Mesh(new T.SphereGeometry(0.03, 10, 8), new T.MeshBasicMaterial({ color: '#fff0b0' })); flash.position.set(0, 0, -0.6); flash.visible = false; stick.add(flash);
const marks = Array.from({ length: 30 }, () => { const m = new T.Mesh(new T.SphereGeometry(0.045, 8, 6), new T.MeshBasicMaterial({ color: '#2a1a1b' })); m.visible = false; scene.add(m); return m; });
let markN = 0;

/* ---------- sound ---------- */
let ac;
function sound(kind) {
  if (!cfg.vol) return;
  ac ||= new AudioContext(); const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
  if (kind === 'shot') {
    const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 0.14, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; n.buffer = b; g.gain.value = cfg.vol * 0.5; n.connect(f).connect(g); n.start();
  } else {
    const o = ac.createOscillator(); o.type = kind === 'bad' ? 'square' : 'sine'; o.frequency.value = kind === 'bad' ? 130 : kind === 'head' ? 1320 : 880; g.gain.setValueAtTime(cfg.vol * 0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); o.start(t); o.stop(t + 0.2);
  }
}

/* ---------- movement: the true state only moves at input timestamps ---------- */
const body = { x: 0, v: 0 }, keys = { [-1]: false, 1: false };
let clock = 0, trace = [], log = [], peek = null, yaw = 0, pitch = 0, playing = false;
const dir = () => (keys[1] ? 1 : 0) - (keys[-1] ? 1 : 0);
const newPeek = s => ({ strafe: s, relAt: null, oppAt: null, accurateAt: null });
function advTo(t) {
  const dt = t - clock; if (dt <= 0) return;
  const t0 = clock, dz = DEADZONE * gun().run, fast = 0.5 * gun().run; let pt = t0, pv = body.v;
  advance(body, dir(), dt, gun().run, accel(), (el, v) => {
    const nt = t0 + el, a = Math.abs(pv), b = Math.abs(v);
    if (peek) { if (a > dz && b <= dz) peek.accurateAt = pt + (nt - pt) * (a - dz) / (a - b); else if (b > dz) peek.accurateAt = null; }
    if (b >= fast && (!peek || peek.strafe !== Math.sign(v)) && dir() === Math.sign(v)) peek = newPeek(Math.sign(v));
    trace.push([nt, v]); pt = nt; pv = v;
  });
  if (Math.abs(body.x) > sc.edge) { body.x = Math.sign(body.x) * sc.edge; body.v = 0; if (peek) peek.accurateAt ??= t; }
  clock = t; trace.push([t, body.v]);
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
  $(k < 0 ? 'kA' : 'kD').classList.toggle('on', down);
}
const CODE = { KeyA: -1, KeyD: 1 };
addEventListener('keydown', e => { if (!playing) return; if (CODE[e.code]) { e.preventDefault(); if (!e.repeat) setKey(CODE[e.code], true, e.timeStamp); } });
addEventListener('keyup', e => { if (CODE[e.code]) setKey(CODE[e.code], false, e.timeStamp); });
function letGo() { const t = performance.now(); setKey(-1, false, t); setKey(1, false, t); peek = null; }
addEventListener('blur', letGo);
addEventListener('mousemove', e => {
  if (!playing) return; const r = Math.PI / 180 * YAW * cfg.sens;
  yaw -= e.movementX * r; pitch = Math.max(-1.5, Math.min(1.5, pitch - e.movementY * r));
});

/* ---------- shooting ---------- */
const ray = new T.Raycaster(); let lastShot = -1e9, follow = false, mode = 'practice', shots = [];
let shown = 'short', sc = SCENARIOS.short, waves = 0, due = null;   // shown: the layout on screen
function layout(k) { shown = k; sc = SCENARIOS[k]; for (const [n, q] of Object.entries(sets)) q.g.visible = n === k; }
const clearBots = () => bots.forEach(b => { b.up = b.g.visible = false; b.run = b.seen = null; });
function wave(px, t) {   // place the next enemies out of the player's sight
  if (cfg.scene === 'mix' && waves % 3 === 0) { const l = Object.keys(SCENARIOS).filter(k => k !== shown); layout(l[Math.floor(Math.random() * l.length)]); }
  waves++; clearBots();
  if (sc.out) {
    const [x, z] = sc.walls[Math.floor(Math.random() * sc.walls.length)], side = Math.random() < 0.5 ? -1 : 1;
    const b = bots[0]; b.run = { x0: x, x: x, v: 0, side, t, phase: 'out', goAt: 0, shot: false }; b.g.position.set(x, 0, z - 0.6); b.up = b.g.visible = true;
  } else {
    const taken = [];
    for (let i = 0; i < sc.count; i++) { const p = pick(sc, px, Math.random, taken); if (!p) break; taken.push(p); bots[i].g.position.set(p.x, 0, p.z); bots[i].up = bots[i].g.visible = true; }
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
function shoot(t) {
  if (t - lastShot < 1000 / gun().rate - 2) return;
  advTo(t); lastShot = t; const g = gun(), f = Math.abs(body.v) / g.run;
  // follow: after a good stop you may keep shooting without strafing again
  const wild = f > DEADZONE || (cfg.must && (peek ? !countered(peek) : !follow)), live = bots.filter(b => b.up), eye = new T.Vector3(body.x, EYE, 0), look = new T.Euler(pitch, yaw, 0, 'YXZ');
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
  sound('shot'); flash.visible = true; setTimeout(() => flash.visible = false, 45); stick.position.z = -0.57;
  if (h && !hit && !bots.some(b => b.parts.includes(h.object))) { const k = marks[markN++ % marks.length]; k.position.copy(h.point); k.visible = true; }
  if (hit) { sound(hs ? 'head' : 'body'); got.up = got.g.visible = false; got.run = null; if (!bots.some(b => b.up)) due = t + pause(); }
  live.forEach(b => { if (b.run) b.run.shot = true; });
  if (peek) grade(t, hit, hs, first == null ? null : Math.max(0, t - first));
  else if (hit) say('', 'Hit, but not counted', 'You need a strafe before each shot.');
  else if (cfg.must && !follow) { sound('bad'); say('bad', 'Strafe first', 'Shots spray until you strafe and counter strafe.'); }
  else if (!shots.length) say('', 'Strafe first', 'Hold A or D until you are moving at speed, then stop and shoot.');
}
const say = (c, a, b) => { $('verdict').className = c; $('verdict').firstElementChild.textContent = a; $('verdict').lastElementChild.textContent = b; };
const K = s => s > 0 ? 'D' : 'A';
function grade(t, hit, hs, saw) {
  const p = peek, S = K(p.strafe), O = K(-p.strafe), max = gun().run;
  const r = judge({ v: body.v, max, strafe: p.strafe, relAt: p.relAt, oppAt: p.oppAt, at: t, accurateAt: p.accurateAt, held: dir(), must: cfg.must });
  const ms = n => `${Math.round(n)} ms`; let head, txt;
  if (r.kind === 'early') { head = 'Too early'; txt = `Your shot sprayed. Click about ${ms(Math.max(1, timeTo(body.v, DEADZONE * max, dir())))} later.`; }
  else if (r.kind === 'running') { head = 'Still running'; txt = `Your shot sprayed because ${S} was still down. Let go and tap ${O} before you click.`; }
  else if (r.kind === 'overheld') { head = 'Held too long'; txt = `${O} was down so long that you started running the other way, so your shot sprayed. Make it a shorter tap.`; }
  else if (r.kind === 'nocounter') { head = 'No counter strafe'; txt = r.gap == null ? `You only let go of ${S}, so your shot sprayed. Tap ${O} as you let go.` : `${O} came ${ms(r.gap)} after you let go, too late to stop you, so your shot sprayed.`; }
  else {
    head = r.kind === 'slow' ? hit ? 'Hit, but slow' : 'Stopped, but slow' : hit ? hs ? 'Clean, headshot' : 'Clean hit' : 'Clean stop, missed aim';
    txt = r.late != null ? `You were accurate ${ms(r.late)} before you clicked. ` : '';
    txt += r.gap == null ? `You didn't tap ${O}.` : r.gap > 30 ? `${O} came ${ms(r.gap)} late.` : r.gap < -30 ? `Both keys were down for ${ms(-r.gap)}.` : 'Good key swap.';
  }
  if (hit && bots.some(b => b.up)) txt += ' One more to find.';
  if (!r.ok) sound('bad'); follow = r.ok;
  say(r.ok ? 'ok' : 'bad', head, txt);
  shots.push({ ok: r.ok, hit, gap: r.gap, delay: r.delay, late: r.late, kind: r.kind, saw }); peek = null;
  chart(t, r, max, saw); tally();
  if (mode === 'test' && shots.length >= 20) finish();
}
const avg = (k, l) => { const a = l.map(s => s[k]).filter(v => v != null); return a.length ? a.reduce((x, y) => x + y) / a.length : null; };
function tally() {
  const ok = shots.filter(s => s.ok).length, n = shots.length, l = mode === 'test' ? shots : shots.slice(-20);
  $('score').textContent = mode === 'test' ? `Shot ${n} of 20` : n ? `${Math.round(ok / n * 100)}% clean stops` : 'Clean stops';
  $('dots').replaceChildren(...Array.from({ length: 20 }, (_, i) => { const e = document.createElement('i'); if (l[i]) e.className = l[i].ok ? 'y' : 'n'; return e; }));
}

/* ---------- last strafe chart ---------- */
function chart(at, r, max, saw) {
  const c = $('chart'), W = c.width = c.clientWidth, H = c.height = c.clientHeight, x = c.getContext('2d');
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), lab = rem * 1.6, row = rem * 1.1, base = H - 2 * (row + rem * 0.35) - 4;
  const end = at + 40, start = Math.min(at - 420, (r.delay != null ? at - Math.min(r.delay, 900) : at) - 180), X = t => lab + (t - start) / (end - start) * (W - lab);
  const Y = v => base - Math.abs(v) / max * (base - 6);
  x.fillStyle = '#21504f'; x.fillRect(lab, Y(DEADZONE * max), W - lab, base - Y(DEADZONE * max));
  x.fillStyle = '#7fe0d4'; x.font = `600 ${rem * 0.93}px Barlow`; x.textBaseline = 'bottom'; x.fillText('Accurate', lab + 5, base - 3);
  x.save(); x.beginPath(); x.rect(lab, 0, W - lab, H); x.clip();
  x.beginPath(); trace.forEach(([t, v], i) => i ? x.lineTo(X(t), Y(v)) : x.moveTo(X(t), Y(v))); x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineJoin = 'round'; x.stroke();
  [-1, 1].forEach((k, i) => { const y = base + rem * 0.35 + i * (row + rem * 0.35); x.fillStyle = '#4c383b'; x.fillRect(lab, y, W - lab, row); x.fillStyle = '#fff'; for (const l of log) if (l.k === k) x.fillRect(X(l.dn), y, X(l.up ?? end) - X(l.dn), row); });
  x.fillStyle = r.ok ? '#7fe0d4' : '#ff5c68'; x.fillRect(X(at) - 1.5, 0, 3, H); x.restore();
  x.fillStyle = '#fff'; x.font = `700 ${rem * 1.1}px Saira`; x.textBaseline = 'middle'; ['A', 'D'].forEach((k, i) => x.fillText(k, 2, base + rem * 0.35 + row / 2 + i * (row + rem * 0.35)));
  const f = v => v == null ? 'None' : `${Math.round(v)} ms`;
  $('nums').replaceChildren(...[['Key swap gap', f(r.gap)], ['Let go to shot', f(r.delay)], ['Saw them to shot', f(saw)], ['Speed at shot', `${Math.round(Math.abs(body.v) / max * 100)}%`]].map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
}

/* ---------- menu and flow ---------- */
let locking = false, played = null;
const canResume = () => mode === 'practice' && shots.length > 0 && played === cfg.scene;
const label = () => { $('practice').textContent = canResume() ? 'Continue practice' : 'Practice'; };
function showScenes() {
  $('scenes').replaceChildren(...[...Object.entries(SCENARIOS), ['mix', MIX]].map(([k, q]) => {
    const b = document.createElement('button'), n = document.createElement('b'), a = document.createElement('span'); b.type = 'button'; b.id = `sc-${k}`; b.setAttribute('aria-pressed', k === cfg.scene);
    n.textContent = q.name; a.textContent = q.about; b.append(n, a); if (cfg.bests[k]) { const m = document.createElement('small'); m.textContent = `Best test: ${cfg.bests[k].ok} of 20`; b.append(m); }
    b.onclick = () => { cfg.scene = k; save(); if (k !== 'mix') layout(k); showScenes(); label(); $(`sc-${k}`).focus(); }; return b;
  }));
}
async function start(m) {
  if (locking) return; locking = true; $('msg').textContent = '';
  try { await $('scene').requestPointerLock({ unadjustedMovement: true }); }
  catch { try { await $('scene').requestPointerLock(); } catch { $('msg').textContent = 'The mouse was not ready yet. Wait a second and click again.'; locking = false; return; } }
  locking = false; if (!document.pointerLockElement) return;
  const resume = m === 'practice' && canResume();
  mode = m; played = cfg.scene; if (!resume) { shots = []; body.x = 0; yaw = pitch = 0; marks.forEach(k => k.visible = false); $('nums').replaceChildren(); $('chart').width = $('chart').width; }
  body.v = 0; clock = performance.now(); trace = [[clock, 0]]; log = []; peek = null; lastShot = clock; due = null; waves = 0; follow = false;
  if (cfg.scene !== 'mix') layout(cfg.scene); wave(body.x, clock); tally(); say('', '', resume ? '' : cfg.scene === 'mix' ? MIX.about : sc.about);
  document.activeElement?.blur(); document.body.classList.add('play'); playing = true;
}
function stop() {
  if (!playing) return; letGo(); playing = false; document.body.classList.remove('play');
  label(); showScenes();
}
function finish() {
  const ok = shots.filter(s => s.ok).length, hit = shots.filter(s => s.hit).length, d = avg('delay', shots.filter(s => s.ok));
  const c = {}; shots.forEach(s => { if (!s.ok) c[s.kind] = (c[s.kind] || 0) + 1; });
  const worst = Object.entries(c).sort((a, b) => b[1] - a[1])[0], old = cfg.bests[cfg.scene];
  const tip = !worst ? 'Every stop was clean. Work on clicking sooner.' : { early: 'Most misses were clicks before you had stopped.', overheld: 'Most misses came from holding the second key too long.', running: 'Most misses were shots with the strafe key still down.', nocounter: 'Most misses were stops without tapping the opposite key.', gone: 'Most misses were enemies who got back to cover.' }[worst[0]];
  if (!old || ok > old.ok || (ok === old.ok && hit > old.hit)) { cfg.bests[cfg.scene] = { ok, hit }; save(); }
  const el = $('result'), b = document.createElement('b'), p = document.createElement('span'); b.textContent = `${(SCENARIOS[cfg.scene] || MIX).name}: ${ok} of 20 clean stops`;
  p.textContent = `${hit} hit the target.${d ? ` Average time from letting go to a clean shot: ${Math.round(d)} ms.` : ''} ${tip}${old ? ` Your best before this was ${old.ok}.` : ''}`;
  el.replaceChildren(b, p); el.hidden = false;   stop(); document.exitPointerLock();
}
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) stop(); });
addEventListener('mousedown', e => { if (playing && e.button === 0) shoot(e.timeStamp); });
$('practice').onclick = () => start('practice'); $('test').onclick = () => start('test'); $('quit').onclick = () => window.close();

/* ---------- updates ---------- */
const tr = window.trainer;
if (tr) {
  let act = 'check'; const b = $('upBtn'), m = $('upMsg');
  const set = (a, label, msg, main) => { act = a; b.textContent = label; b.className = main ? 'main' : 'quiet'; m.textContent = msg; b.disabled = false; };
  const check = async quiet => {
    b.disabled = true; if (!quiet) m.textContent = 'Checking...';
    const r = await tr.check();
    if (r.state === 'ready') set('install', `Update to ${r.version}`, '', true);
    else if (r.state === 'installer') set('download', `Get version ${r.version}`, 'This one needs the new installer.', true);
    else set('check', 'Check for updates', quiet ? '' : r.state === 'latest' ? 'You have the newest version.' : "Couldn't check for updates.");
  };
  b.onclick = async () => {
    if (act === 'check') return check(false);
    if (act === 'download') return tr.openDownload();
    b.disabled = true; m.textContent = 'Updating...';
    if (!await tr.install()) set('check', 'Check for updates', 'The update did not finish. Try again in a few minutes.');
  };
  tr.version().then(v => { $('ver').textContent = `Version ${v}`; }); check(true);
} else $('update').hidden = true;

/* ---------- frame ---------- */
function size() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size(); showCfg(); showScenes(); layout(cfg.scene === 'mix' ? 'hidden' : cfg.scene);
function frame() {
  const now = performance.now(), s = { x: body.x, v: body.v };
  if (playing) {
    advance(s, dir(), Math.max(0, now - clock), gun().run, accel());
    if (due != null && now >= due) { due = null; wave(s.x, now); }
    for (const b of bots) if (b.up) { if (b.run) moveBot(b, now); if (b.up && b.seen == null && headShows(sc, s.x, b.g.position.x, b.g.position.z)) b.seen = now; }
    const f = Math.abs(s.v) / gun().run, fast = f > DEADZONE;
    $('mps').textContent = Math.abs(s.v).toFixed(1); $('fill').style.transform = `scaleX(${f})`; $('speed').classList.toggle('fast', fast); $('state').textContent = fast ? 'Too fast to shoot' : 'Accurate';
    cam.position.set(Math.max(-sc.edge, Math.min(sc.edge, s.x)), EYE, 0); cam.rotation.set(pitch, yaw, 0);
  } else { cam.position.set(2.1, EYE, 0); cam.rotation.set(0, 0.1, 0); }
  stick.position.z += (-0.62 - stick.position.z) * 0.25;
  renderer.render(scene, cam); requestAnimationFrame(frame);
}
requestAnimationFrame(frame); tr?.ready();

globalThis.__cst = () => ({ x: cam.position.x, yaw, pitch, scene: shown, bots: bots.filter(b => b.up).map(b => ({ x: b.g.position.x, z: b.g.position.z, seen: b.seen != null })) });   // read-only, for the automated check
