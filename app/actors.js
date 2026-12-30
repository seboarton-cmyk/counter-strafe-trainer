// What you see of the enemies, the hands and the effects. Hit areas live in game.js and never move with any of this.
import * as T from './lib/three.module.js';
import { bake } from './bake.js';
import { barkSkin, clothSkin } from './maps.js';
const V = (...a) => new T.Vector3(...a), UP = V(0, 1, 0);
const std = (c, r = 0.8, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const hot = (c, k) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) });
const put = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
const limb = (g, a, b, r1, r2, m, n = 18) => { const d = b.clone().sub(a), o = put(g, new T.CylinderGeometry(r2, r1, d.length(), n), m); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); return o; };
const ball = (g, x, y, z, a, b, c, m, n = 20) => { const o = put(g, new T.SphereGeometry(1, n, Math.round(n * 0.7)), m, x, y, z); o.scale.set(a, b, c); return o; };
const lathe = (pts, n = 28) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);
const block = (w, h, d, r = 0.02) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.absarc(a, -b, r, -Math.PI / 2, 0); s.lineTo(a + r, b); s.absarc(a, b, r, 0, Math.PI / 2); s.lineTo(-a, b + r); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.lineTo(-a - r, -b); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); const g = new T.ExtrudeGeometry(s, { depth: d - r, bevelEnabled: true, bevelSize: r * 0.5, bevelThickness: r * 0.5, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -(d - r) / 2); return g; };

/* ---------- enemies ---------- */
let skin = null;
const skins = () => skin ||= { shell: std('#e9e4da', 0.38, 0.08), panel: std('#c9c5bd', 0.5, 0.1), joint: std('#23272e', 0.55, 0.35), rod: std('#8f979f', 0.3, 0.85), face: std('#0b0e13', 0.1, 0.5), glow: hot('#ff5a36', 3.4), mark: std('#e2472c', 0.45),
  edge: (() => { const m = new T.MeshBasicMaterial({ color: new T.Color('#ff1f36').multiplyScalar(1.5), side: T.BackSide, fog: false });   // widens with distance, so it never gets thinner than a pixel or two
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * max(.012, .0021 * distance(cameraPosition, (modelMatrix * vec4(position, 1.)).xyz));').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-.16,1.);gl_Position.z=q.z/q.w*gl_Position.w;}'); }; return m; })() };
export function makeFigure() {
  const M = skins(), g = new T.Group(), hips = new T.Group(), chest = new T.Group(), head = new T.Group(); hips.position.y = 0.9; g.add(hips); hips.add(chest); chest.add(head); head.position.y = 0.7;
  const flat = (o, k) => { o.scale.z = k; return o; }, turn = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; }, ringed = (g, x, y, z, r, w) => turn(put(g, new T.TorusGeometry(r, w, 10, 28), M.joint, x, y, z), 0, Math.PI / 2);
  // a smooth training robot: pale shells over a dark frame, with a lit core and eye line
  flat(put(chest, lathe([[0.01, -0.1], [0.09, -0.09], [0.135, -0.03], [0.14, 0.02], [0.115, 0.055]], 32), M.shell), 0.8);
  put(chest, new T.CylinderGeometry(0.052, 0.058, 0.16, 20), M.joint, 0, 0.1, -0.01); for (const y of [0.075, 0.105, 0.135]) flat(put(chest, new T.TorusGeometry(0.062, 0.0085, 8, 26), M.rod, 0, y, -0.01), 1).rotation.x = Math.PI / 2; for (const x of [-0.07, 0.07]) limb(chest, V(x * 1.1, 0.03, 0.02), V(x * 0.95, 0.2, 0.02), 0.011, 0.011, M.rod, 10);
  flat(put(chest, lathe([[0.02, 0.15], [0.085, 0.155], [0.125, 0.2], [0.165, 0.29], [0.188, 0.38], [0.185, 0.45], [0.15, 0.51], [0.085, 0.545], [0.05, 0.55]], 36), M.shell), 0.68);
  for (const s of [-1, 1]) { const o = put(chest, block(0.118, 0.165, 0.03, 0.045), M.panel, s * 0.074, 0.395, 0.118); o.rotation.set(-0.12, s * 0.3, s * -0.06); const q = put(chest, block(0.085, 0.07, 0.026, 0.025), M.panel, s * 0.05, 0.262, 0.1); q.rotation.set(0.22, s * 0.22, 0); }
  turn(put(chest, new T.CylinderGeometry(0.036, 0.036, 0.034, 30), M.joint, 0, 0.345, 0.15), Math.PI / 2 - 0.05); turn(put(chest, new T.TorusGeometry(0.0245, 0.0055, 10, 30), M.glow, 0, 0.345, 0.169), -0.05); ball(chest, 0, 0.345, 0.168, 0.012, 0.012, 0.006, M.glow, 14);
  put(chest, block(0.17, 0.24, 0.05, 0.03), M.panel, 0, 0.36, -0.135); for (const x of [-0.045, 0, 0.045]) put(chest, block(0.02, 0.12, 0.02, 0.008), M.joint, x, 0.35, -0.165); put(chest, block(0.05, 0.012, 0.012, 0.004), M.mark, 0.074, 0.45, 0.129);
  // neck and head
  put(chest, new T.CylinderGeometry(0.036, 0.045, 0.1, 20), M.joint, 0, 0.585, 0); for (const y of [0.57, 0.595]) turn(put(chest, new T.TorusGeometry(0.043, 0.006, 8, 24), M.rod, 0, y, 0), Math.PI / 2);
  put(head, lathe([[0.004, -0.118], [0.042, -0.112], [0.07, -0.085], [0.092, -0.035], [0.107, 0.025], [0.106, 0.075], [0.085, 0.118], [0.045, 0.138], [0.003, 0.142]], 36), M.shell).scale.z = 1.14;
  put(head, new T.SphereGeometry(0.113, 34, 22, Math.PI / 2 - 0.92, 1.84, 0.98, 1.05), M.face, 0, 0.012, 0.0135).scale.set(0.97, 1.02, 1.09); put(head, new T.SphereGeometry(0.1155, 30, 5, Math.PI / 2 - 0.62, 1.24, 1.42, 0.085), M.glow, 0, 0.012, 0.0135).scale.set(0.97, 1.02, 1.09);
  for (const s of [-1, 1]) { turn(put(head, new T.CylinderGeometry(0.034, 0.038, 0.024, 26), M.joint, s * 0.107, 0.01, -0.012), 0, 0, Math.PI / 2); turn(put(head, new T.TorusGeometry(0.024, 0.004, 8, 24), M.mark, s * 0.12, 0.01, -0.012), 0, Math.PI / 2); } put(head, block(0.016, 0.014, 0.16, 0.005), M.panel, 0, 0.136, -0.02);
  // legs
  const legs = [-1, 1].map(s => {
    const hip = new T.Group(), knee = new T.Group(); hip.position.set(s * 0.093, -0.03, 0); hips.add(hip); hip.add(knee); knee.position.set(s * 0.012, -0.42, 0.015);
    ball(hip, 0, 0, 0, 0.056, 0.056, 0.056, M.joint, 24); ringed(hip, s * 0.05, 0, 0, 0.034, 0.008); limb(hip, V(0, 0, 0), V(s * 0.012, -0.42, 0.015), 0.034, 0.028, M.joint);
    const th = put(hip, lathe([[0.03, -0.36], [0.05, -0.355], [0.06, -0.31], [0.073, -0.2], [0.076, -0.11], [0.066, -0.055], [0.04, -0.045]], 28), M.shell, s * 0.006, 0, 0.006); th.scale.z = 1.08; put(hip, block(0.055, 0.17, 0.02, 0.022), M.panel, s * 0.008, -0.2, 0.082).rotation.x = -0.05; limb(hip, V(s * 0.012, -0.32, -0.05), V(s * 0.012, -0.43, -0.03), 0.008, 0.008, M.rod, 10);
    turn(put(knee, new T.CylinderGeometry(0.044, 0.044, 0.088, 26), M.joint, 0, 0, 0), 0, 0, Math.PI / 2); for (const q of [-1, 1]) turn(put(knee, new T.CylinderGeometry(0.029, 0.029, 0.012, 22), M.rod, q * 0.048, 0, 0), 0, 0, Math.PI / 2); ball(knee, 0, 0.004, 0.032, 0.04, 0.046, 0.026, M.shell);
    limb(knee, V(0, 0, 0), V(0, -0.38, -0.01), 0.027, 0.024, M.joint); const sh = put(knee, lathe([[0.024, -0.335], [0.038, -0.33], [0.042, -0.28], [0.057, -0.16], [0.06, -0.1], [0.046, -0.055], [0.03, -0.05]], 28), M.shell, 0, 0, -0.004); sh.scale.z = 1.12; put(knee, block(0.045, 0.16, 0.018, 0.018), M.panel, 0, -0.17, 0.062).rotation.x = 0.06; put(knee, block(0.028, 0.008, 0.01, 0.003), M.mark, 0, -0.12, 0.073);
    ball(knee, 0, -0.375, -0.005, 0.034, 0.034, 0.034, M.joint); const f = put(knee, block(0.088, 0.05, 0.2, 0.024), M.shell, 0, -0.417, 0.038); f.scale.y = 0.95; put(knee, block(0.094, 0.018, 0.215, 0.008), M.joint, 0, -0.437, 0.038);
    return { hip, knee };
  });
  // arms hang ready, slightly bent
  const arms = new T.Group(); chest.add(arms);
  for (const s of [-1, 1]) {
    const a = V(s * 0.212, 0.43, 0), e = V(s * 0.262, 0.17, -0.01), h = V(s * 0.25, -0.045, 0.085), al = (p, q, k) => p.clone().lerp(q, k);
    ball(arms, a.x, a.y, a.z, 0.05, 0.05, 0.05, M.joint, 24); ball(arms, a.x + s * 0.014, a.y + 0.012, a.z, 0.062, 0.058, 0.066, M.shell, 28); limb(arms, a, e, 0.026, 0.024, M.joint); limb(arms, al(a, e, 0.26), al(a, e, 0.8), 0.047, 0.039, M.shell, 26); ball(arms, ...al(a, e, 0.8).toArray(), 0.039, 0.02, 0.039, M.shell); limb(arms, al(a, e, 0.42), al(a, e, 0.47), 0.0465, 0.0462, M.mark, 26);
    ball(arms, e.x, e.y, e.z, 0.037, 0.037, 0.037, M.joint); turn(put(arms, new T.CylinderGeometry(0.024, 0.024, 0.08, 20), M.rod, e.x, e.y, e.z), 0, 0, Math.PI / 2); limb(arms, e, h, 0.022, 0.02, M.joint); limb(arms, al(e, h, 0.2), al(e, h, 0.86), 0.043, 0.031, M.shell, 26); ball(arms, ...al(e, h, 0.2).toArray(), 0.043, 0.022, 0.043, M.shell);
    ball(arms, h.x, h.y - 0.012, h.z + 0.008, 0.025, 0.04, 0.03, M.joint); for (let i = 0; i < 4; i++) { const x = h.x - s * 0.006, z = h.z - 0.02 + i * 0.017; limb(arms, V(x, h.y - 0.04, z + 0.008), V(x - s * 0.012, h.y - 0.078, z + 0.013), 0.0085, 0.0075, M.rod, 10); limb(arms, V(x - s * 0.012, h.y - 0.078, z + 0.013), V(x - s * 0.03, h.y - 0.1, z + 0.013), 0.0075, 0.006, M.rod, 10); }
  }
  // thin red outline, so an enemy reads clearly on every map
  const list = [], joints = []; g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; else joints.push(o); }); joints.forEach(bake); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material !== M.glow) list.push(o); } });
  for (const o of list) { const e = new T.Mesh(o.geometry, M.edge); e.raycast = () => {}; o.add(e); }
  const pose = (t, v = 0) => {   // v: sideways speed in m/s
    const k = Math.min(1, Math.abs(v) / 5.4), a = t * 13, w = 0.3 * k; chest.scale.y = 1 + 0.008 * Math.sin(t * 2.4); chest.rotation.z = -0.1 * k * Math.sign(v); arms.rotation.x = 0.18 * k * Math.sin(a); head.rotation.y = 0.05 * Math.sin(t * 0.7); hips.position.y = 0.9 - 0.02 + 0.025 * k * Math.abs(Math.sin(a));
    legs.forEach(({ hip, knee }, i) => { const p = Math.sin(a + i * Math.PI); hip.rotation.set(-0.12 * (i ? 1 : -1) - 0.25 * k * Math.max(0, p), 0, (i ? 0.09 : -0.09) * (1 + k * 0.6) + w * p); knee.rotation.x = 0.1 + 0.7 * k * Math.max(0, p); });
  };
  pose(0); return { g, pose };
}

/* ---------- your hands and the stick ---------- */
export function makeStick(cam) {
  const REST = V(0.2, -0.19, -0.62), root = new T.Group(), stick = new T.Group(); cam.add(root); root.add(stick); root.position.copy(REST); stick.scale.setScalar(0.8);
  const wood = new T.MeshStandardMaterial({ color: '#b98a5c', ...barkSkin(), roughness: 1 }), bark = std('#5f3d22', 0.95), cut = std('#d8b078', 0.8), glove = new T.MeshStandardMaterial({ color: '#3a4050', ...clothSkin(), roughness: 1 }), pad = std('#c8323f', 0.6), sleeve = new T.MeshStandardMaterial({ color: '#e0d8ca', ...clothSkin(), roughness: 1 }), cuff = std('#1c1f27', 0.7), wrap = std('#a92c3a', 0.9), leaf = std('#5f9a45', 0.8); leaf.side = T.DoubleSide;
  // a slightly crooked branch
  const curve = new T.CatmullRomCurve3([V(0, 0, 0.23), V(0.002, 0.001, 0.1), V(-0.003, 0.002, -0.08), V(0.003, -0.002, -0.27), V(0, 0.001, -0.44), V(0, 0, -0.58)]), rodGeo = new T.TubeGeometry(curve, 60, 0.02, 14), P = rodGeo.attributes.position, c = V();
  for (let i = 0; i < P.count; i++) { const u = Math.floor(i / 15) / 60; curve.getPointAt(u, c); const k = 1.08 - 0.42 * u + 0.07 * Math.exp(-(((u - 0.33) / 0.02) ** 2)) + 0.09 * Math.exp(-(((u - 0.66) / 0.018) ** 2)) + 0.02 * Math.sin(u * 40 + (i % 15)); P.setXYZ(i, c.x + (P.getX(i) - c.x) * k, c.y + (P.getY(i) - c.y) * k, P.getZ(i)); } rodGeo.computeVertexNormals(); put(stick, rodGeo, wood);
  const end = put(stick, new T.CircleGeometry(0.0216, 18), cut, 0, 0, 0.2305); for (const r of [0.007, 0.013]) put(stick, new T.RingGeometry(r, r + 0.0016, 18), bark, 0, 0, 0.231); end.renderOrder = 0;
  limb(stick, V(0, 0.01, -0.35), V(0.012, 0.062, -0.4), 0.0075, 0.004, wood, 8); limb(stick, V(0.006, 0.036, -0.375), V(-0.012, 0.055, -0.395), 0.004, 0.002, wood, 6);
  for (const [x, y, z, a, b] of [[0.018, 0.075, -0.41, 0.6, 0.4], [-0.018, 0.064, -0.4, -0.9, 0.2]]) { const s = new T.Shape(); s.moveTo(0, -0.022); s.quadraticCurveTo(0.018, 0, 0, 0.03); s.quadraticCurveTo(-0.018, 0, 0, -0.022); const o = put(stick, new T.ShapeGeometry(s, 8), leaf, x, y, z); o.rotation.set(b - 0.5, 0.3, -a); }
  for (let i = 0; i < 7; i++) { const o = put(stick, new T.TorusGeometry(0.0205, 0.0038, 8, 20), wrap, 0, 0, 0.055 + i * 0.0072); o.rotation.y = 0.12; }
  // held like a gun: a side branch is the grip, a twig is the trigger, the other hand supports the front
  const finger = (g, pts, r, m = glove) => { const q = new T.CatmullRomCurve3(pts.map(p => V(...p))); put(g, new T.TubeGeometry(q, 22, r, 12), m); for (const e of [pts[0], pts[pts.length - 1]]) ball(g, ...e, r, r, r, m, 14); };
  const curl = (g, R, r, from, to, place) => { const l = []; for (let i = 0; i <= 8; i++) { const a = from + (to - from) * i / 8; l.push(place(Math.cos(a) * R, Math.sin(a) * R)); } finger(g, l, r); ball(g, ...l[1], r * 1.13, r * 1.13, r * 1.13, glove, 14); };
  const arm = (g, wrist, elbow) => { const at = k => wrist.clone().lerp(elbow, k); limb(g, wrist, at(0.16), 0.027, 0.031, glove); limb(g, at(0.12), at(0.2), 0.036, 0.037, cuff, 24); limb(g, at(0.135), at(0.15), 0.0372, 0.0374, pad, 24); limb(g, at(0.18), elbow, 0.036, 0.058, sleeve, 28); for (const [k, r] of [[0.24, 0.039], [0.31, 0.041]]) ball(g, ...at(k).toArray(), r, r * 0.9, r, sleeve); };
  const right = new T.Group(); right.position.set(0, -0.012, 0.13); right.rotation.x = -0.3; stick.add(right); limb(right, V(0, 0.01, 0), V(0, -0.125, 0), 0.02, 0.016, wood); put(right, new T.CircleGeometry(0.0158, 16), cut, 0, -0.1255, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) curl(right, 0.03, 0.0118 - i * 0.0006, 0.2, 3.9, (x, z) => [x, -0.044 - i * 0.0225, -z]);
  finger(right, [[0.03, -0.02, 0.004], [0.033, -0.016, -0.035], [0.02, -0.016, -0.066], [0.004, -0.018, -0.074]], 0.0105);
  ball(right, 0.024, -0.05, 0.022, 0.021, 0.047, 0.033, glove); ball(right, 0.012, -0.03, 0.036, 0.026, 0.032, 0.022, glove); ball(right, 0.037, -0.046, 0.024, 0.0115, 0.027, 0.02, pad);
  finger(right, [[0.002, -0.016, 0.044], [-0.024, -0.012, 0.022], [-0.031, -0.014, -0.012], [-0.028, -0.018, -0.03]], 0.0125); arm(right, V(0.024, -0.052, 0.045), V(0.17, -0.25, 0.42));
  limb(stick, V(0, -0.018, 0.045), V(0, -0.05, 0.058), 0.005, 0.0028, bark, 8);
  const front = new T.Group(); front.position.z = -0.2; stick.add(front); for (let i = 0; i < 4; i++) curl(front, 0.029, 0.0122 - (i === 0 || i === 3 ? 0.001 : 0), -1.7, 1.75, (x, y) => [x, y, -0.036 + i * 0.024]);
  ball(front, -0.006, -0.033, 0.002, 0.026, 0.02, 0.05, glove); ball(front, -0.022, -0.02, 0.014, 0.015, 0.022, 0.036, glove); ball(front, -0.012, -0.046, 0.004, 0.018, 0.012, 0.034, pad);
  finger(front, [[-0.026, -0.018, 0.03], [-0.034, 0.002, 0.01], [-0.03, 0.017, -0.018], [-0.022, 0.024, -0.036]], 0.0122); arm(front, V(-0.018, -0.042, 0.03), V(-0.2, -0.36, 0.27));
  [right, front, stick].forEach(bake);
  // muzzle flash
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; { const x = cv.getContext('2d'), r = x.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, '#fff'); r.addColorStop(0.18, 'rgba(255,214,120,.95)'); r.addColorStop(0.45, 'rgba(255,120,40,.35)'); r.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); x.globalCompositeOperation = 'lighter'; x.translate(64, 64); for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.fillStyle = 'rgba(255,190,90,.8)'; x.beginPath(); x.moveTo(-5, 0); x.lineTo(0, -60 + (i % 2) * 22); x.lineTo(5, 0); x.fill(); } }
  const flash = put(stick, new T.PlaneGeometry(0.2, 0.2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), color: new T.Color(3, 2.6, 2), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), 0, 0, -0.61); flash.visible = false;
  const light = new T.PointLight('#ffb45c', 0, 9, 1.6); light.position.set(0, 0.03, -0.75); stick.add(light);
  root.traverse(o => { if (!o.isLight) o.layers.set(1); }); const muzzle = new T.Object3D(); muzzle.position.z = -0.59; stick.add(muzzle);
  let kick = 0, lit = 0, walk = 0, sx = 0, sy = 0, roll = 0, ly = 0, lp = 0;
  return {
    root, light, tip: v => muzzle.getWorldPosition(v), fire() { kick = 1; lit = 1; flash.rotation.z = Math.random() * 6; flash.scale.setScalar(0.8 + Math.random() * 0.6); },
    update(dt, speed, yaw, pitch, total = Math.abs(speed)) {   // only looks: aim always follows the crosshair
      const s = Math.min(0.05, dt / 1000), e = k => 1 - Math.exp(-k * s), lim = v => Math.max(-0.05, Math.min(0.05, v)); kick *= Math.exp(-15 * s); lit = Math.max(0, lit - s / 0.05); flash.visible = lit > 0; light.intensity = lit * 7;
      sx += (lim((yaw - ly) * 0.9) - sx) * e(14); sy += (lim((pitch - lp) * 0.9) - sy) * e(14); ly = yaw; lp = pitch; walk += s * total * 1.8; roll += (-speed * 0.011 - roll) * e(11); const k = Math.min(1, total / 5);
      root.position.set(REST.x + sx * 0.5 + 0.005 * k * Math.sin(walk) - speed * 0.0016, REST.y - sy * 0.5 + 0.004 * k * Math.abs(Math.cos(walk)) + 0.0015 * Math.sin(performance.now() / 700), REST.z + kick * 0.055); root.rotation.set(kick * 0.1 - sy, sx * 1.2, roll);
    },
  };
}

/* ---------- effects ---------- */
export function makeEffects(scene) {
  const N = 220, geo = new T.OctahedronGeometry(1, 0), mesh = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ fog: false }), N), P = Array.from({ length: N }, () => ({ life: 0 })), m = new T.Matrix4(), q = new T.Quaternion(), s = V(), col = new T.Color(); let n = 0, live = false;
  mesh.frustumCulled = false; mesh.visible = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i < N; i++) { mesh.setColorAt(i, col); mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); } scene.add(mesh);
  const beam = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 1, 6), new T.MeshBasicMaterial({ color: new T.Color(3, 2.2, 1.1), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })); beam.visible = false; scene.add(beam); let ray = 0;
  const marks = Array.from({ length: 40 }, () => { const o = new T.Group(), a = new T.Mesh(new T.CircleGeometry(0.05, 14), new T.MeshBasicMaterial({ color: '#1b1213', polygonOffset: true, polygonOffsetFactor: -2 })), b = new T.Mesh(new T.RingGeometry(0.05, 0.075, 14), new T.MeshBasicMaterial({ color: '#4a3936', transparent: true, opacity: 0.55, depthWrite: false })); o.add(a, b); o.visible = false; scene.add(o); return o; }); let mk = 0;
  const burst = (at, dir, { colors, count, speed, spread, life, size, drop = 5, k = 1 }) => { for (let i = 0; i < count; i++) { const p = P[n]; p.at = at.clone(); p.v = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * spread).add(dir).multiplyScalar(speed * (0.4 + Math.random() * 0.8)); p.life = p.max = life * (0.5 + Math.random() * 0.7); p.size = size * (0.5 + Math.random()); p.drop = drop; p.r = Math.random() * 6; mesh.setColorAt(n, col.set(colors[i % colors.length]).multiplyScalar(k)); n = (n + 1) % N; } mesh.instanceColor.needsUpdate = true; live = true; };
  // enemies that were hit: fall back and break into light
  const fallen = [makeFigure(), makeFigure()].map(f => { f.g.visible = false; f.g.rotation.order = 'YXZ'; scene.add(f.g); return { ...f, t: 0 }; }); let fk = 0;
  return {
    impact(at, normal, colour) { const o = marks[mk++ % marks.length]; o.position.copy(at).addScaledVector(normal, 0.007); o.lookAt(at.clone().add(normal)); o.visible = true; burst(at, normal, { colors: ['#ffd38a', '#ff9a45'], count: 7, speed: 3.6, spread: 0.7, life: 0.28, size: 0.012, k: 3 }); burst(at, normal, { colors: [colour, '#b9a68d'], count: 9, speed: 1.5, spread: 0.6, life: 0.5, size: 0.025 }); },
    tracer(a, b) { const d = b.clone().sub(a), l = d.length(); if (l < 0.5) return; beam.position.copy(a).addScaledVector(d, 0.5); beam.quaternion.setFromUnitVectors(UP, d.normalize()); beam.scale.y = l; beam.visible = true; ray = 1; },
    kill(from, at, head) { const f = fallen[fk++ % 2]; f.g.position.copy(from.position); f.g.rotation.set(0, from.rotation.y, 0); f.g.scale.setScalar(1); f.g.visible = true; f.t = 0.001; burst(at, V(0, 0.3, 0.8), { colors: ['#ff5a36', '#ffd0a0', '#ffffff'], count: head ? 42 : 24, speed: head ? 3.4 : 2.6, spread: 0.9, life: 0.55, size: 0.024, k: 2.4 }); },
    clear() { marks.forEach(o => o.visible = false); fallen.forEach(f => { f.g.visible = false; f.t = 0; }); },
    falling: () => fallen.some(f => f.t > 0),
    update(dt) {
      const d = Math.min(0.05, dt / 1000);
      if (live) { live = false; for (let i = 0; i < N; i++) { const p = P[i]; if (p.life <= 0) { if (!p.off) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); p.off = true; } continue; } live = true; p.off = false; p.life -= d; p.v.y -= p.drop * d; p.v.multiplyScalar(1 - 1.5 * d); p.at.addScaledVector(p.v, d); if (p.at.y < 0.01) { p.at.y = 0.01; p.v.y *= -0.3; } q.setFromAxisAngle(UP, p.r + p.life * 9); s.setScalar(Math.max(0, p.size * Math.sqrt(Math.max(0, p.life / p.max)))); mesh.setMatrixAt(i, m.compose(p.at, q, s)); } mesh.instanceMatrix.needsUpdate = true; mesh.visible = live; }
      if (beam.visible) { ray -= d / 0.07; beam.material.opacity = Math.max(0, ray) * 0.55; beam.visible = ray > 0; }
      for (const f of fallen) if (f.t) { f.t += d; const k = Math.min(1, f.t / 0.38), e = k * k; f.g.rotation.x = -1.45 * e; f.g.position.y = 0.12 * e; const z = f.t < 0.36 ? 1 : Math.max(0, 1 - (f.t - 0.36) / 0.16); f.g.scale.setScalar(Math.max(0.001, z)); if (z <= 0) { f.g.visible = false; f.t = 0; } }
    },
  };
}
