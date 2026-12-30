// node release.mjs 1.2.0   Sets the version and writes update.json, which installed apps read.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const v = process.argv[2], root = import.meta.dirname, dir = path.join(root, 'app');
if (!/^\d+\.\d+\.\d+$/.test(v || '')) { console.error('Usage: node release.mjs 1.2.0'); process.exit(1); }
fs.writeFileSync(path.join(dir, 'version.json'), `{ "version": "${v}" }\n`);
const p = path.join(root, 'package.json'), j = JSON.parse(fs.readFileSync(p)); j.version = v; fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
const files = {};
for (const e of fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile())) {
  const f = path.join(e.parentPath, e.name), b = fs.readFileSync(f);
  files[path.relative(dir, f).replaceAll('\\', '/')] = { sha256: crypto.createHash('sha256').update(b).digest('hex'), size: b.length };
}
const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a < b ? -1 : 1));
fs.writeFileSync(path.join(root, 'update.json'), JSON.stringify({ version: v, shell: 1, files: sorted }, null, 2) + '\n');
console.log(`Version ${v}. Commit and push everything to main.`);
