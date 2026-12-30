import test from 'node:test'; import assert from 'node:assert/strict';
import { SCENARIOS, options, pick, hiddenFrom, nextCell } from '../app/scenarios.js';
for (const [k, sc] of Object.entries(SCENARIOS)) if (sc.spots) test(`${k}: every start position has a hidden, reachable enemy`, () => {
  let both = 0, n = 0; const tr = [];
  for (let px = -sc.edge; px <= sc.edge; px += 0.25) {
    const o = options(sc, px); assert.ok(o.length, `nothing at ${px}`); n++;
    const seen = new Set(); for (let i = 0; i < 60; i++) { const p = pick(sc, px); assert.ok(hiddenFrom(sc, px, p.x, p.z)); assert.ok(Math.abs(px + p.side * p.travel) <= sc.edge); seen.add(p.side); if (Math.abs(px) < 3) tr.push(p.travel); }
    if (seen.size === 2) both++;
    for (let i = 0; i < 20 && sc.count > 1; i++) { const a = pick(sc, px); assert.ok(pick(sc, px, Math.random, [a]), `no second enemy at ${px}`); }
  }
  tr.sort((a, b) => a - b); console.log(k, 'both sides at', both, 'of', n, 'positions; travel', tr[0].toFixed(1), tr[tr.length >> 1].toFixed(1), tr.at(-1).toFixed(1));
});
test('they peek you: hidden behind cover from anywhere, visible when out', () => {
  const sc = SCENARIOS.peekers; for (const [wx, wz] of sc.walls) for (let px = -sc.edge; px <= sc.edge; px += 0.5) {
    assert.ok(hiddenFrom(sc, px, wx, wz - 0.6), `seen at ${px} behind ${wx}`); for (const s of [-1, 1]) assert.ok(!hiddenFrom(sc, px, wx + s * sc.out, wz - 0.6)); }
});

test('enemies can also be hidden when you stand further forward or back',async()=>{const {SCENARIOS,options,hiddenFrom}=await import('../app/scenarios.js');let n=0,none=0;for(const sc of Object.values(SCENARIOS)){if(sc.out)continue;for(const pz of [-3,-1.5,1,2])for(let px=-sc.edge;px<=sc.edge;px+=.5){const o=options(sc,px,pz);n++;if(!o.length)none++;o.forEach(p=>assert.ok(hiddenFrom(sc,px,p.x,p.z,pz)))}}assert.ok(none/n<.05,`${none} of ${n} places have nowhere to hide`)});
test('aim grid: the next target is never lit already and never the one just hit', () => { for (let i = 0; i < 2000; i++) { const lit = [i % 9, (i + 4) % 9], last = (i + 2) % 9, c = nextCell(lit, last); assert.ok(c >= 0 && c < 9 && !lit.includes(c) && c !== last); } });
