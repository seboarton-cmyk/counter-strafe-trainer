// Updates replace only the page in app/ (sandboxed, no system access), never this shell.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SHELL = 1;                       // raise when an update needs a newer installer
const MAX = 20e6, NAME = /^[\w-]+(\/[\w-]+)*(\.[\w-]+)*$/;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
function newer(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
function valid(m) {
  if (!m || !/^\d+\.\d+\.\d+$/.test(m.version) || !Number.isInteger(m.shell) || !m.files || !m.files['index.html']) return false;
  const l = Object.entries(m.files);
  return l.length < 200 && l.every(([n, f]) => NAME.test(n) && /^[0-9a-f]{64}$/.test(f.sha256) && f.size >= 0) && l.reduce((s, [, f]) => s + f.size, 0) < MAX;
}
const intact = (dir, m) => Object.entries(m.files).every(([n, f]) => { try { return sha(fs.readFileSync(path.join(dir, n))) === f.sha256; } catch { return false; } });

module.exports = function updater({ builtin, store, base, get }) {
  const bundled = read(path.join(builtin, 'version.json')).version;
  const pointer = path.join(store, 'current.json');
  let cur = { version: bundled, dir: builtin }, pending = null;
  try {
    const m = read(pointer), dir = path.join(store, m.version);
    if (valid(m) && newer(m.version, bundled) && intact(dir, m)) cur = { version: m.version, dir };
  } catch {}
  return {
    current: () => cur,
    revert() { fs.rmSync(store, { recursive: true, force: true }); cur = { version: bundled, dir: builtin }; return cur; },
    async check() {
      pending = null;
      const m = JSON.parse((await get(`${base}update.json?t=${Date.now()}`)).toString('utf8'));
      if (!valid(m)) throw new Error('bad update file');
      if (!newer(m.version, cur.version)) return { state: 'latest' };
      if (m.shell > SHELL) return { state: 'installer', version: m.version };
      pending = m; return { state: 'ready', version: m.version };
    },
    async install() {
      const m = pending; if (!m) throw new Error('nothing to install');
      const tmp = path.join(store, 'incoming'); fs.rmSync(tmp, { recursive: true, force: true });
      for (const [n, f] of Object.entries(m.files)) {
        let b = null; try { b = fs.readFileSync(path.join(cur.dir, n)); } catch {}
        if (!b || sha(b) !== f.sha256) b = await get(`${base}app/${n}?v=${m.version}`);
        if (sha(b) !== f.sha256) throw new Error(`${n} did not download correctly`);
        const to = path.join(tmp, n); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, b);
      }
      const dir = path.join(store, m.version); fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(tmp, dir);
      fs.writeFileSync(pointer + '.new', JSON.stringify(m)); fs.renameSync(pointer + '.new', pointer);
      cur = { version: m.version, dir }; pending = null; return cur;
    },
  };
};
