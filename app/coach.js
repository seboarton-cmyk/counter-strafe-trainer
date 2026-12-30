// The tutorial: four steps that say what to press and when, and correct each try. Pure logic, no page access, so it can be tested.
// v is signed speed (right is positive), times are input timestamps in ms.
import { DEADZONE } from './model.js';
export const STEPS = [
  { name: 'Get up to speed', need: 2, about: 'You need full speed before a stop is worth practising.' },
  { name: 'Stop fast', need: 3, about: 'Let go and tap the opposite key at the same moment. A short tap is enough.' },
  { name: 'Shoot as you stop', need: 4, about: 'Do not wait for the word. Click right after the tap, as one rhythm: let go, tap, shoot.' },
  { name: 'Now without help', need: 4, about: 'No more prompts. Run, stop and hit the enemy, on both sides.' },
];
const N = s => s > 0 ? 'D' : 'A', ms = n => `${Math.round(n)} ms`;
export function makeCoach() {
  const c = { step: 0, good: 0, side: 1, phase: 'run', note: null, done: false, cueAt: 0 }; let rel = null, opp = null, up = null, shootAt = null, clear = null;
  const fresh = () => { rel = opp = up = shootAt = null; };
  const end = (ok, text) => { c.note = { ok, text, n: (c.note?.n || 0) + 1 }; c.phase = 'rest'; clear = null; if (!ok) return; c.good++; if (c.good >= STEPS[c.step].need) { c.good = 0; if (c.step === STEPS.length - 1) c.done = true; else c.step++; } };
  const S = () => N(c.side), O = () => N(-c.side);
  c.key = (k, down, t, v, max) => {
    if (c.done || c.phase === 'rest') return;
    if (k === c.side) {
      if (down) { rel = null; opp = null; up = null; return; }
      if (c.phase === 'run') { if (v * c.side > 0.3 * max) end(false, `You let go of ${S()} too soon. Keep holding it until the bar is full.`); return; }
      rel = t; if (opp != null && t - opp > 50 && c.step === 1) end(false, `You pressed ${O()} ${ms(t - opp)} before letting go of ${S()}. Let go first, or do both at once.`);
    } else if (down) { if (c.phase === 'run') return; opp = t; if (rel != null && t - rel > 60 && c.step === 1) end(false, `${O()} came ${ms(t - rel)} after you let go. That is too slow, so press it as ${S()} comes up.`); }
    else if (opp != null) up = t;
  };
  c.frame = (t, v, max, idle) => {
    if (c.done) return; const f = v * c.side, dz = DEADZONE * max;
    if (c.phase === 'rest') { if (idle && Math.abs(v) < 0.05) { clear ??= t; if (t - clear > 350) { c.side = -c.side; c.phase = 'run'; fresh(); } } else clear = null; return; }
    if (c.phase === 'run') { if (f >= 0.985 * max) { if (c.step === 0) return end(true, 'That is full speed.'); c.phase = 'go'; c.cueAt = t; fresh(); } else if (f < -0.6 * max) end(false, `That was ${O()}. This time hold ${S()}.`); return; }
    if (opp != null && f < -dz) return end(false, `You held ${O()} for too long${up == null ? '' : ` (${ms(up - opp)})`}, so you started running the other way. Tap it for about 80 ms.`);
    if (rel == null && opp == null && t - c.cueAt > 1100) return c.step < 3 ? end(false, `Too slow. Let go of ${S()} as soon as you are told to.`) : undefined;
    if (rel != null && opp == null && t - rel > 170) return end(false, `You only let go of ${S()}. Tap ${O()} at the same moment to stop faster.`);
    if (c.step === 1) { if (rel != null && opp != null && up != null && Math.abs(v) <= dz) end(true, `Good stop. ${Math.abs(opp - rel) < 1 ? 'Both keys at the same moment.' : `${O()} came ${ms(Math.abs(opp - rel))} ${opp >= rel ? 'after' : 'before'} you let go of ${S()}.`}`); return; }
    if (rel != null && opp != null && Math.abs(v) <= dz) { c.phase = 'shoot'; shootAt ??= t; if (t - shootAt > 900) end(false, 'You stopped, but waited too long to shoot. Click right after the tap.'); }
  };
  // r: the judged shot, or null when there was no run before it. wait: ms until the player would have been accurate
  c.shot = (r, hit, wait) => {
    if (c.done || c.phase === 'rest') return; if (c.step < 2) { c.note = { ok: null, text: 'No need to shoot yet. Get the stop right first.', n: (c.note?.n || 0) + 1 }; return; }
    if (!r) { c.note = { ok: null, text: `Run first: hold ${S()} until the bar is full.`, n: (c.note?.n || 0) + 1 }; return; }
    const limit = 350;
    if (r.kind === 'early') return end(false, `Too early. You were still sliding, so click about ${ms(Math.max(1, wait))} later.`);
    if (r.kind === 'running') return end(false, `You shot while ${S()} was still down. Let go and tap ${O()} first.`);
    if (r.kind === 'overheld') return end(false, `You held ${O()} for too long and started running the other way. Make it a quick tap.`);
    if (r.kind === 'nocounter') return end(false, r.gap == null ? `You didn't tap ${O()}. Tap it as you let go of ${S()}.` : `${O()} came ${ms(r.gap)} after you let go, which is too slow.`);
    if (r.late != null && r.late > limit) return end(false, `Too slow. You could have clicked ${ms(r.late)} earlier.`);
    if (c.step === 3 && !hit) return end(false, 'The stop was good, but the shot missed. Keep the crosshair at head height, close to the enemy.');
    end(true, r.late == null ? 'Good timing.' : r.late > 150 ? `That counts, but you can click sooner. You waited ${ms(r.late)} after you became accurate.` : `Good timing. You clicked ${ms(r.late)} after you became accurate.`);
  };
  c.cue = () => { const s = STEPS[c.step], help = c.step < 3; if (c.done) return { text: 'You have got the timing', keys: [] }; if (c.phase === 'rest') return { text: 'Let go of all keys', keys: [], quiet: true };
    if (c.phase === 'run') return { text: `Hold ${S()}`, keys: [c.side] }; if (!help) return { text: 'Stop and shoot', keys: [], quiet: true };
    if (c.phase === 'shoot') return { text: 'Shoot', keys: [], now: true }; return { text: `Let go of ${S()} and tap ${O()}`, keys: [-c.side], now: true, name: s.name }; };
  return c;
}
