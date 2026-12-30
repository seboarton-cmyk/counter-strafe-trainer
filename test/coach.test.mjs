import test from 'node:test'; import assert from 'node:assert/strict';
import { makeCoach, STEPS } from '../app/coach.js'; import { advance, judge, timeTo, DEADZONE } from '../app/model.js';
// plays the tutorial through the real movement model. plan: { react, gap, hold, click } in ms
function rig() {
  const c = makeCoach(), s = { x: 0, v: 0 }, keys = { '-1': false, 1: false }, max = 5.4; let t = 0;
  const step = () => { const d = (keys[1] ? 1 : 0) - (keys[-1] ? 1 : 0); advance(s, d, 1, max); t++; c.frame(t, s.v, max, !keys[1] && !keys[-1]); }, key = (k, d) => { keys[k] = d; c.key(k, d, t, s.v, max); };
  return { c, rep({ early, gap = 0, hold = 80, click = 130, react = 200, tap = true, hit = true } = {}) {
    let n = 0; while (c.phase === 'rest' && n++ < 3000) step(); const S = c.side, before = c.note?.n || 0; key(S, true); if (early) { for (let i = 0; i < early; i++) step(); key(S, false); for (let i = 0; i < 400; i++) step(); return c.note; }
    for (let i = 0; i < 270 + react; i++) step(); const t0 = t; let acc = null, relAt = null, oppAt = null; const ev = [[Math.max(0, -gap), () => { relAt = t; key(S, false); }]]; if (tap) ev.push([Math.max(0, gap), () => { oppAt = t; key(-S, true); }], [Math.max(0, gap) + hold, () => key(-S, false)]);
    if (click != null) ev.push([click, () => c.shot(judge({ v: s.v, max, strafe: S, relAt, oppAt, at: t, accurateAt: acc, held: (keys[1] ? 1 : 0) - (keys[-1] ? 1 : 0), must: true }), hit, timeTo(s.v, DEADZONE * max, 0))]);
    for (let i = 0; i < 1400; i++) { for (const [at, f] of ev) if (t - t0 === at) f(); step(); if (acc == null && relAt != null && Math.abs(s.v) <= DEADZONE * max) acc = t; if (c.phase === 'rest' && !keys[1] && !keys[-1]) break; }
    keys[1] = keys[-1] = false; assert.ok(c.note && c.note.n > before, 'every try gets an answer'); return c.note; } };
}
const upTo = n => { const r = rig(); while (r.c.step < n) assert.equal(r.rep({ click: r.c.step < 2 ? null : 130 }).ok, true); return r; };
test('clean tries pass every step and finish, on both sides', () => { const r = rig(), sides = new Set(); let n = 0; while (!r.c.done && n++ < 40) { sides.add(r.c.side); const x = r.rep({ click: r.c.step < 2 ? null : 130 }); assert.equal(x.ok, true, x.text); } assert.equal(n, STEPS.reduce((a, s) => a + s.need, 0)); assert.equal(sides.size, 2); });
test('letting go before full speed', () => assert.match(upTo(0).rep({ early: 150 }).text, /too soon/));
for (const [name, plan, want] of [['only letting go', { tap: false, click: null }, /only let go/], ['a late tap', { gap: 90, click: null }, /came 90 ms after/], ['a tap that is too early', { gap: -80, click: null }, /80 ms before/], ['holding too long', { hold: 320, click: null }, /too long/], ['ignoring the cue', { react: 1500, click: null }, /Too slow/]]) test(`stopping: ${name} is corrected`, () => { const x = upTo(1).rep(plan); assert.equal(x.ok, false); assert.match(x.text, want); });
for (const [name, plan, want] of [['clicking too early', { click: 50 }, /Too early/], ['clicking too late', { click: 600 }, /Too slow/], ['never clicking', { click: null }, /waited too long/]]) test(`shooting: ${name} is corrected`, () => { const x = upTo(2).rep(plan); assert.equal(x.ok, false); assert.match(x.text, want); });
test('the last step needs a hit', () => { const x = upTo(3).rep({ hit: false }); assert.equal(x.ok, false); assert.match(x.text, /missed/); });
test('a failed try does not take progress away', () => { const r = upTo(2); r.rep(); assert.equal(r.c.good, 1); r.rep({ click: 50 }); assert.equal(r.c.good, 1); });
