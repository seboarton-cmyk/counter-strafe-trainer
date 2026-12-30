// Scenarios. The player starts at z = 0 and strafes along x. Metres. Walls are [x, z, width, depth] and taller than a player.
const range = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);
const spots = (xs, zs) => zs.flatMap(z => xs.map(x => [x, z]));
export const SCENARIOS = {
  short: { name: 'Short peek', about: 'One pillar, a quick peek each way.', edge: 6, travel: [0.9, 3], count: 1,
    walls: [[0, -6, 1.6, 0.7]], spots: spots(range(-11, 11, 0.5), [-16]) },
  long: { name: 'Long peek', about: 'A wide wall. Run at full speed before you stop.', edge: 8, travel: [3, 8.5], count: 1,
    walls: [[0, -6, 6, 0.7]], spots: spots(range(-10, 10, 0.5), [-12, -15, -18]) },
  hidden: { name: 'Hidden spots', about: 'They could be on either side, near or far.', edge: 7, travel: [0.8, 5], count: 1, wait: [300, 1200],
    walls: [[0, -5, 2.4, 0.7], [-6, -11, 1.8, 0.7], [6, -11, 1.8, 0.7], [-2.8, -14.5, 1.4, 0.7], [2.8, -14.5, 1.4, 0.7]],
    low: [[-4.2, -8.2, 1.3, 0.7, 1.1], [4.2, -8.2, 1.3, 0.7, 1.1], [0, -15.5, 1.8, 0.7, 1.1]],
    spots: spots(range(-11, 11, 0.5), [-9.2, -12.5, -16.5, -19]) },
  pair: { name: 'Two enemies', about: 'Stop for the first, then strafe again to find the second.', edge: 7, travel: [0.8, 6], count: 2, wait: [300, 700],
    walls: [[0, -5, 2.4, 0.7], [-5, -12, 2, 0.7], [5, -12, 2, 0.7]], low: [[-3.2, -9.2, 1.2, 0.7, 1.1], [3.2, -9.2, 1.2, 0.7, 1.1]],
    spots: spots(range(-11, 11, 0.5), [-10, -14.5, -18]) },
  peekers: { name: 'They peek you', about: 'Keep strafing. Someone steps out, then goes back.', edge: 6, count: 1, wait: [500, 1700], stay: 1100,
    walls: [[-8, -14, 2.4, 0.5], [-2.7, -14, 2.4, 0.5], [2.7, -14, 2.4, 0.5], [8, -14, 2.4, 0.5]], out: 2.1 },
};
// Aim only: three of nine targets are lit, and each hit lights another. Shots always go where you point.
export const GRID = { name: 'Aim grid', about: 'A 3 by 3 grid of targets. Each hit lights a new one. Pure aim, no strafing.', edge: 0, count: 0, walls: [], spots: [], lit: 3, seconds: 60, z: -8, y: 1.72, gap: 0.92, r: 0.21 };
// The next target: never one that is lit, and never the one just hit.
export function nextCell(lit, last, rnd = Math.random) { const l = Array.from({ length: 9 }, (_, i) => i).filter(i => !lit.includes(i) && i !== last); return l[Math.floor(rnd() * l.length)]; }
// One enemy in the open, always in view. The tutorial uses the same place and then leads into it.
export const SIDE = { name: 'Left and right', about: 'One enemy in the open. Go left and right, stop, and shoot.', edge: 7, count: 1, walls: [], spots: [], fixed: [0, -11], wait: [120, 120] };
export const TUTOR = { ...SIDE, name: 'Tutorial', about: 'Tells you when to let go, tap and shoot, and corrects each try.' };
export const MIX = { name: 'Mix', about: 'The layout changes every three targets.' };

// Does a tall wall block the line from the player at (px, 0) to (x, z)?
export function blocked(sc, px, x, z, pz = 0) {
  return sc.walls.some(([wx, wz, w, d]) => {
    let lo = 0, hi = 1;
    for (const [a, b, c, h] of [[px, x - px, wx, w / 2], [pz, z - pz, wz, d / 2]]) {
      if (Math.abs(b) < 1e-9) { if (Math.abs(a - c) > h) return false; continue; }
      const t1 = (c - h - a) / b, t2 = (c + h - a) / b; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    }
    return lo < hi;
  });
}
const some = (sc, px, x, z, list, pz) => list.some(o => !blocked(sc, px, x + o, z, pz));
export const hiddenFrom = (sc, px, x, z, pz = 0) => !some(sc, px, x, z, [-0.38, -0.2, 0, 0.2, 0.38], pz);
export const headShows = (sc, px, x, z, pz = 0) => !blocked(sc, px, x - 0.14, z, pz) && !blocked(sc, px, x + 0.14, z, pz);
const insideWall = (sc, x, z) => [...sc.walls, ...(sc.low || [])].some(([wx, wz, w, d]) => Math.abs(x - wx) < w / 2 + 0.4 && Math.abs(z - wz) < d / 2 + 0.3);

// Every spot hidden from px, with the direction and distance to strafe until the head shows.
export function options(sc, px, pz = 0) {
  const out = [];
  for (const [x, z] of sc.spots) {
    if (insideWall(sc, x, z) || !hiddenFrom(sc, px, x, z, pz)) continue;
    let near = null;
    for (const side of [-1, 1]) for (let d = 0.1; side * px + d <= sc.edge - 0.8 && (!near || d < near.travel); d += 0.1)
      if (headShows(sc, px + side * d, x, z, pz)) { near = { x, z, side, travel: d }; break; }
    if (near) out.push(near);
  }
  return out;
}
// Pick one. The side is chosen first, so left and right come up equally often where both are possible.
export function pick(sc, px, rnd = Math.random, taken = [], pz = 0) {
  const all = options(sc, px, pz).filter(o => taken.every(t => Math.hypot(t.x - o.x, t.z - o.z) > 1.5));
  let list = all.filter(o => o.travel >= sc.travel[0] && o.travel <= sc.travel[1]);
  if (!list.length) list = all;
  if (!list.length) return null;
  const sides = [-1, 1].filter(s => list.some(o => o.side === s)), side = sides[Math.floor(rnd() * sides.length)];
  list = list.filter(o => o.side === side);
  return list[Math.floor(rnd() * list.length)];
}
