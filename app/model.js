// Movement model. Speeds in m/s, time in ms. Every phase is constant acceleration,
// so it is integrated exactly and never depends on the frame rate.
export const DEADZONE = 0.275;      // Riot, patch 3.0 notes
export const WALK = 0.61;            // walking speed as a share of running. Riot developer test, 2020
export const START_ACCEL = 20.48;   // m/s^2. ESTIMATE: Unreal Engine's default, not a published Valorant value
const REF = 5.4;                    // the stop times below were measured with a Phantom
// Time (ms) from full run to 61%, 25% and 0% speed. Riot developer test, 2020.
export const STOP = { counter: [55, 104, 160], release: [65, 110, 170] };
const LEVELS = [1, 0.61, 0.25, 0];

function segs(times) {
  let t0 = 0;
  return times.map((t, i) => {
    const hi = LEVELS[i] * REF, lo = LEVELS[i + 1] * REF;
    const s = { hi, lo, a: (hi - lo) / (t - t0) };   // m/s per ms
    t0 = t; return s;
  });
}
const BRAKE = { counter: segs(STOP.counter), release: segs(STOP.release) };

// Advance state {x, v} by dt ms with input dir (-1, 0, 1).
// onSeg(elapsed, v) is called at the end of every constant-acceleration piece.
export function advance(s, dir, dt, max, startAccel = START_ACCEL, onSeg) {
  let left = dt, el = 0;
  while (left > 1e-9) {
    const sp = Math.abs(s.v), sg = Math.sign(s.v);
    let a, target;
    if (sp < 1e-9) {
      if (!dir) { s.v = 0; break; }
      a = dir * startAccel / 1000; target = dir * max;
    } else if (dir === sg) {
      if (sp > max + 1e-9) {   // over the limit, as when you start to walk: slow down to it
        const q = BRAKE.release.find(q => sp > q.lo + 1e-9); a = -sg * q.a; target = sg * Math.max(q.lo, max);
      } else if (sp >= max - 1e-9) { s.v = sg * max; s.x += s.v * left / 1000; el += left; left = 0; break; }
      else { a = sg * startAccel / 1000; target = sg * max; }
    } else {
      const list = dir ? BRAKE.counter : BRAKE.release;
      const seg = list.find(q => sp > q.lo + 1e-9) || list[2];
      a = -sg * seg.a; target = sg * seg.lo;
    }
    const need = (target - s.v) / a, h = Math.min(left, need), v0 = s.v;
    s.v = h === need ? target : v0 + a * h;
    s.x += (v0 + s.v) / 2 * h / 1000;
    left -= h; el += h;
    if (onSeg) onSeg(el, s.v);
  }
  return s;
}

// The same rules on the floor plan. s: {x, z, vx, vz}; input: a unit vector, or null.
// Straight lines use the exact steps above. When you turn or change keys, the part of your speed that
// points across the new direction dies off as if you had let go, in steps of at most 1 ms.
export function move(s, input, dt, max, startAccel = START_ACCEL, onSeg) {
  let left = dt, el = 0;
  while (left > 1e-9) {
    const sp = Math.hypot(s.vx, s.vz); if (!input && sp < 1e-9) { s.vx = s.vz = 0; return s; }
    const ax = input ? input.x : s.vx / sp, az = input ? input.z : s.vz / sp, along = s.vx * ax + s.vz * az, px = s.vx - along * ax, pz = s.vz - along * az, side = Math.hypot(px, pz);
    const x0 = s.x, z0 = s.z, line = { x: 0, v: along };
    if (side < 1e-6) {
      const base = el; advance(line, input ? 1 : 0, left, max, startAccel, onSeg && ((t, v) => onSeg(base + t, v * ax, v * az)));
      s.x = x0 + line.x * ax; s.z = z0 + line.x * az; s.vx = line.v * ax; s.vz = line.v * az; return s;
    }
    const h = Math.min(1, left), off = { x: 0, v: side }; advance(line, 1, h, max, startAccel); advance(off, 0, h, max, startAccel);
    let vx = line.v * ax + off.v * px / side, vz = line.v * az + off.v * pz / side; const n = Math.hypot(vx, vz), cap = Math.max(max, sp); if (n > cap) { vx *= cap / n; vz *= cap / n; }
    s.x = x0 + (s.vx + vx) / 2 * h / 1000; s.z = z0 + (s.vz + vz) / 2 * h / 1000; s.vx = vx; s.vz = vz; left -= h; el += h; if (onSeg) onSeg(el, vx, vz);
  }
  return s;
}

// ms until |v| drops to `level` m/s with this input held
export function timeTo(v, level, dir, max) {
  let sp = Math.abs(v), t = 0;
  if (sp <= level) return 0;
  for (const q of dir ? BRAKE.counter : BRAKE.release) {
    if (sp <= q.lo) continue;
    const to = Math.max(q.lo, level);
    t += (sp - to) / q.a; sp = to;
    if (sp <= level + 1e-9) break;
  }
  return t;
}

// Was the opposite key tapped in time to do the stopping? By LATE ms after letting go you have all but stopped anyway.
export const LATE = 120;
export const countered = p => p.oppAt != null && (p.relAt == null || p.oppAt - p.relAt <= LATE);

// Judge one shot. With p.must, stopping without a counter strafe is a failed shot.
// p: {v, max, strafe(-1|1), relAt, oppAt, oppUp, at, accurateAt, held}
export function judge(p) {
  const ok = Math.abs(p.v) <= DEADZONE * p.max + 1e-9;
  const r = { ok, gap: null, delay: null, late: null };
  if (p.oppAt != null && p.relAt != null) r.gap = p.oppAt - p.relAt;
  if (p.relAt != null) r.delay = p.at - p.relAt;
  if (ok && p.accurateAt != null) r.late = Math.max(0, p.at - p.accurateAt);
  if (ok) r.kind = r.late != null && r.late > 150 ? 'slow' : 'clean';
  else if (Math.sign(p.v) === -p.strafe) r.kind = 'overheld';
  else if (p.held === p.strafe) r.kind = 'running';
  else r.kind = 'early';
  if (ok && p.must && !countered(p)) { r.ok = false; r.kind = 'nocounter'; }
  return r;
}
