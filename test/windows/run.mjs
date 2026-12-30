import { createRequire } from 'node:module'; import { spawnSync, spawn } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import os from 'node:os';
const tools = path.join(process.env.RUNNER_TEMP, 'tools'), { _electron } = createRequire(path.join(tools, 'x.js'))('playwright');
const root = process.cwd(), shots = path.join(root, 'shots'), L = process.env.LOCALAPPDATA, A = process.env.APPDATA;
const dir = path.join(L, 'Programs', 'Counter Strafe Trainer'), exe = path.join(dir, 'Counter Strafe Trainer.exe');
const w = ms => new Promise(r => setTimeout(r, ms)); let bad = 0;
const check = (n, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${info ? `  [${info}]` : ''}`); if (!ok) bad++; };
const ps = (f, ...a) => { const r = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'test/windows', f), ...a], { encoding: 'utf8' }); if (r.status || r.stderr) console.log('ps', r.stderr); return r.stdout.trim(); };
const shot = n => ps('shot.ps1', path.join(shots, `${n}.png`));
const input = ev => { const f = path.join(os.tmpdir(), 'ev.txt'); fs.writeFileSync(f, ev.map(e => [...e, 0, 0].slice(0, 4).join(' ')).join('\n')); return ps('input.ps1', f).split(/\r?\n/).map(l => l.split(' ')); };
const ud = path.join(A, 'counter-strafe-trainer'); const D = 0x20, AK = 0x1e, ESC = 1, ENTER = 0x1c;
const GL = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// 1. installer
let t = Date.now(); const ins = spawnSync(path.join(root, 'download', 'Counter-Strafe-Trainer-Setup.exe'), ['/S'], { timeout: 180000 });
check('installer finishes', ins.status === 0, `${Math.round((Date.now() - t) / 1000)} s`); check('app is installed', fs.existsSync(exe));
const desk = spawnSync('powershell', ['-NoProfile', '-Command', "[Environment]::GetFolderPath('Desktop')"], { encoding: 'utf8' }).stdout.trim();
check('desktop shortcut', fs.existsSync(path.join(desk, 'Counter Strafe Trainer.lnk'))); check('Start menu shortcut', fs.existsSync(path.join(A, 'Microsoft/Windows/Start Menu/Programs/Counter Strafe Trainer.lnk')));

// 2. open it the way a person does, with no test options
const plain = spawn(exe, [], { detached: true, stdio: 'ignore' }); let died = false; plain.on('exit', c => { died = true; console.log('exit code', c); });
await w(9000); console.log('screen', shot('1-opened-normally')); check('opens and stays open', !died);
if (!died) { spawnSync('taskkill', ['/PID', String(plain.pid), '/T', '/F']); await w(1500); }

// 3. play with real Windows key and mouse events
async function launch(e, args = []) { const app = await _electron.launch({ executablePath: e, args: [...args, ...GL], env: { ...process.env, ...launch.env } }); const p = await app.firstWindow(); p.on('pageerror', x => check('no page error', false, x.message)); await w(4000); return { app, p }; }
const strafe = (a, b, tap, shoot, hold = 500) => [[0, 'down', a], [hold, 'up', a], ...(b ? [[hold + 1, 'down', b], [hold + 1 + tap, 'up', b]] : []), [hold + shoot, 'press'], [hold + shoot + 30, 'release']].sort((x, y) => x[0] - y[0]);
async function play(label) {
  const { app, p } = await launch(exe); const v = await p.innerText('#ver'); console.log(label, v);
  console.log('gpu', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'none'; }));
  await p.evaluate(() => localStorage.clear()); await p.reload(); await w(2500);
  if (await p.isVisible('#play')) { await p.bringToFront(); input([[0, 'down', ENTER], [60, 'up', ENTER]]); await w(600); check(`${label}: Enter on the title screen opens the setup`, await p.isVisible('#practice')); }
  const box = await p.locator('#practice').boundingBox(), at = await p.evaluate(() => [screenX, screenY, innerWidth, innerHeight, devicePixelRatio]); console.log('window', at.join(' '));
  input([[0, 'at', Math.round(at[0] + box.x + 20), Math.round(at[1] + box.y + 15)], [150, 'press'], [220, 'release']]); await w(1200);
  check(`${label}: a real click starts practice and locks the mouse`, await p.evaluate(() => document.body.classList.contains('play') && !!document.pointerLockElement));
  const read = async () => ({ v: (await p.innerText('#verdict')).replace(/\n/g, ' | '), n: (await p.innerText('#nums')).replace(/\n/g, ' ') });
  const ms = (n, k) => Number((n.match(new RegExp(`(-?\\d+) ms ${k}`)) || n.match(new RegExp(`${k} (-?\\d+) ms`)) || [])[1]);
  const y0 = await p.evaluate(() => __cst().yaw); input(Array.from({ length: 50 }, (_, i) => [i * 8, 'move', 10, 0])); await w(200);
  const turn = (y0 - await p.evaluate(() => __cst().yaw)) * 180 / Math.PI; check(`${label}: 500 mouse counts at 0.4 turn 14 degrees`, Math.abs(turn - 14) < 0.2, `${turn.toFixed(2)} degrees`);
  const old = label.includes('1.1');
  for (const [n, a, b, tap, s, want] of [['clean stop to the right', D, AK, 70, 130, /^(Clean|Hit|Stopped)/], ['clean stop to the left', AK, D, 70, 130, /^(Clean|Hit|Stopped)/], ['no counter strafe', D, 0, 0, 200, /^No counter strafe/], ['early click', D, AK, 70, 40, /^Too early/], ['second key held', AK, D, 400, 300, /^Held too long/]]) {
    if (old && !b) continue;
    const sent = input(strafe(a, b, tap, s)); await w(400); const r = await read(), T = (k, c) => Number(sent.find(e => e[0] === k && (c == null || e[1] == c))[2]);
    const real = T('press') - T('up', a), got = ms(r.n, 'Let go to shot'); check(`${label}: ${n}`, want.test(r.v), r.v); check(`${label}: timing of ${n}`, Math.abs(real - got) <= 4, `sent ${real.toFixed(1)} ms, app read ${got} ms`);
    if (/early|held|no counter/.test(n) && !old) check(`${label}: a moving shot sprays`, /sprayed/.test(r.v));
    if (n === 'clean stop to the left') shot(`${label}-playing`); await w(500);
  }
  input([[0, 'down', ESC], [60, 'up', ESC]]); await w(900); check(`${label}: Esc opens the menu`, await p.evaluate(() => !document.body.classList.contains('play'))); shot(`${label}-menu`);
  await app.close(); await w(800);
}
await play('installed-1.1');

// 4. the 1.2 update in place, as the updater leaves it
const m = JSON.parse(fs.readFileSync('update.json')), up = path.join(ud, 'updates'); console.log('user data', fs.existsSync(ud));
fs.cpSync('app', path.join(up, m.version), { recursive: true }); fs.writeFileSync(path.join(up, 'current.json'), JSON.stringify(m)); await play(`updated-${m.version}`);

// 5. scenarios, real download and swap of an update
{ const { app, p } = await launch(exe); const names = await p.$$eval('#scenes button', l => l.map(b => b.id)); check('all seven scenarios are listed', names.length === 7);
  if (await p.isVisible('#play')) await p.click('#play');
  for (const n of names) { await p.click(`#${n}`); await p.click('#practice'); await w(2200); const s = await p.evaluate(() => [document.body.classList.contains('play') ? 'play' : '', __cst().bots.length + __cst().targets.length, __cst().scene]); check(`scenario ${n}`, s[0] === 'play' && s[1] > 0, s.join(' ')); await p.evaluate(() => document.exitPointerLock()); await w(1500); }
  await app.close(); await w(800); }
{ const hits = [], srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; hits.push(u); try { let b = fs.readFileSync(path.join(root, u)); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(8123);
  const old = path.join(os.tmpdir(), 'old'); for (const d of ['app', 'shell', 'package.json']) fs.cpSync(d, path.join(old, d), { recursive: true });
  fs.writeFileSync(path.join(old, 'app/version.json'), '{ "version": "1.0.0" }'); fs.appendFileSync(path.join(old, 'app/style.css'), '/* old */');
  launch.env = { CST_UPDATE_URL: 'http://localhost:8123/', CST_WINDOWED: '1' }; const e = createRequire(path.join(tools, 'x.js'))('electron');
  const { app, p } = await launch(e, [old, `--user-data-dir=${path.join(os.tmpdir(), 'ud')}`]); const a = await p.innerText('#upBtn'); await p.click('#upBtn'); await w(4500); const b = await p.innerText('#ver');
  check('the Update button downloads and switches version', /Update to/.test(a) && b === `Version ${m.version}`, `${a} -> ${b}; fetched ${hits.length} files`); await app.close(); srv.close(); srv.closeAllConnections(); }

// 6. uninstall
spawnSync(path.join(dir, 'Uninstall.exe'), ['/S', `_?=${dir}`], { timeout: 120000 }); await w(1500);
check('uninstall removes the app', !fs.existsSync(exe) && !fs.existsSync(path.join(desk, 'Counter Strafe Trainer.lnk')), fs.existsSync(dir) ? fs.readdirSync(dir).join() : 'folder gone');
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
