// tools/check-sw.mjs - keeps the offline file list in sw.js complete.
//   node tools/check-sw.mjs          -> lists app files missing from PRECACHE (exit 1 if any)
//   node tools/check-sw.mjs --write  -> rewrites the PRECACHE list in sw.js from the files on disk
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ls = (dir, ext) => fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith(ext)).sort().map((f) => dir + '/' + f);
const want = ['./', 'index.html', 'manifest.webmanifest', 'audio/clips.json', ...ls('icons', '.png'), ...ls('icons', '.svg'), ...ls('img/themes', '.webp'), ...ls('css', '.css'), ...ls('js', '.js'), ...ls('js/lang', '.js')];
const file = path.join(root, 'sw.js');
let src = fs.readFileSync(file, 'utf8');
const m = src.match(/const PRECACHE = \[([\s\S]*?)\];/);
if (!m) { console.error('PRECACHE list not found in sw.js'); process.exit(2); }
const have = new Set([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
const missing = want.filter((f) => !have.has(f));
const gone = [...have].filter((f) => f !== './' && !fs.existsSync(path.join(root, f)));
if (process.argv.includes('--write')) {
  const rows = []; for (let i = 0; i < want.length; i += 6) rows.push('  ' + want.slice(i, i + 6).map((f) => `'${f}'`).join(', ') + ',');
  src = src.replace(m[0], 'const PRECACHE = [\n' + rows.join('\n') + '\n];');
  const v = src.match(/const VERSION = 'v(\d+)';/);
  if (v && (missing.length || gone.length)) src = src.replace(v[0], `const VERSION = 'v${+v[1] + 1}';`);
  fs.writeFileSync(file, src);
  console.log(`sw.js: ${want.length} files in the offline list (${missing.length} added, ${gone.length} removed)`);
} else {
  missing.forEach((f) => console.log('missing from sw.js: ' + f));
  gone.forEach((f) => console.log('listed but not on disk: ' + f));
  console.log(missing.length || gone.length ? 'FAIL' : `ok: ${want.length} files listed`);
  process.exit(missing.length || gone.length ? 1 : 0);
}
