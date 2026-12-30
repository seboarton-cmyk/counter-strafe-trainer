// Movement model. Speeds in m/s, time in ms. Every phase is constant acceleration,
// so it is integrated exactly and never depends on the frame rate.
export const DEADZONE = 0.275;      // Riot, patch 3.0 notes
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
      if (sp >= max - 1e-9) { s.v = sg * max; s.x += s.v * left / 1000; el += left; left = 0; break; }
      a = sg * startAccel / 1000; target = sg * max;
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
