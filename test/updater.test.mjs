import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import make from '../shell/updater.cjs';
const root = path.join(import.meta.dirname, '..'), sha = b => crypto.createHash('sha256').update(b).digest('hex');
function setup(ver = '1.0.0') {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'cst-')), builtin = path.join(t, 'app'); fs.mkdirSync(builtin);
  fs.writeFileSync(path.join(builtin, 'version.json'), `{"version":"${ver}"}`); fs.writeFileSync(path.join(builtin, 'index.html'), 'same');
  const net = {}, asked = [], base = 'x/', get = async u => { u = u.split('?')[0]; asked.push(u); if (!net[u]) throw Error('404'); return Buffer.from(net[u]); };
  const publish = (version, files, extra) => { net['x/update.json'] = JSON.stringify({ version, shell: 1, files: Object.fromEntries(Object.entries(files).map(([n, c]) => [n, { sha256: sha(c), size: c.length }])), ...extra }); for (const [n, c] of Object.entries(files)) net[`x/app/${n}`] = c; };
  return { net, asked, publish, builtin, open: () => make({ builtin, store: path.join(t, 'updates'), base, get }) };
}
test('installs a newer version, downloads only changed files, and keeps it after restart', async () => {
  const s = setup(); s.publish('1.1.0', { 'index.html': 'same', 'game.js': 'new' }); const u = s.open();
  assert.deepEqual(await u.check(), { state: 'ready', version: '1.1.0' }); await u.install();
  assert.ok(!s.asked.includes('x/app/index.html')); const again = s.open().current();
  assert.equal(again.version, '1.1.0'); assert.equal(fs.readFileSync(path.join(again.dir, 'game.js'), 'utf8'), 'new');
});
test('same or older version is not offered', async () => { const s = setup('1.10.0'); s.publish('1.9.0', { 'index.html': 'a' }); assert.equal((await s.open().check()).state, 'latest'); });
test('a wrong file stops the update and keeps the old version', async () => {
  const s = setup(); s.publish('1.1.0', { 'index.html': 'a' }); s.net['x/app/index.html'] = 'tampered'; const u = s.open(); await u.check();
  await assert.rejects(u.install()); assert.equal(u.current().version, '1.0.0'); assert.equal(s.open().current().version, '1.0.0');
});
test('a file name cannot leave the folder', async () => { for (const n of ['../evil.js', '/etc/x', 'a/../../b', 'a\\b']) { const s = setup(); s.publish('1.1.0', { 'index.html': 'a', [n]: 'x' }); await assert.rejects(s.open().check()); } });
test('damaged or outdated downloads fall back to the installed version', async () => {
  const s = setup(); s.publish('1.1.0', { 'index.html': 'a' }); const u = s.open(); await u.check(); const c = await u.install();
  fs.writeFileSync(path.join(s.builtin, 'version.json'), '{"version":"1.2.0"}'); assert.equal(s.open().current().version, '1.2.0');
  fs.writeFileSync(path.join(s.builtin, 'version.json'), '{"version":"1.0.0"}'); fs.writeFileSync(path.join(c.dir, 'index.html'), 'broken'); assert.equal(s.open().current().version, '1.0.0');
});
test('asks for the installer when the shell is too old', async () => { const s = setup(); s.publish('2.0.0', { 'index.html': 'a' }, { shell: 2 }); assert.equal((await s.open().check()).state, 'installer'); });
test('update.json matches the files in app/', () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'update.json'))); const have = fs.readdirSync(path.join(root, 'app'), { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.relative(path.join(root, 'app'), path.join(e.parentPath, e.name)).replaceAll('\\', '/')).sort();
  assert.deepEqual(Object.keys(m.files).sort(), have); for (const n of have) assert.equal(sha(fs.readFileSync(path.join(root, 'app', n))), m.files[n].sha256, `${n} changed: run "npm run release -- <version>"`);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'app/version.json'))).version, m.version);
});
