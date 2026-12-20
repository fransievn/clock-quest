// list-strings.mjs - collect every UI string defined in js/*.js (tables of the form  'key': { en: '..', af: '..' })
// plus the spoken ui_* sentences from audio/clips.json, and write them to lang-src/all.json as
//   { "key": { "en": "...", "af": "..." }, ... }
// Run:  node tools/list-strings.mjs            (from the project folder)
// Language packs (js/lang/<code>.js) must contain every key listed in lang-src/all.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jsDir = path.join(root, 'js');
const files = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).map((f) => path.join(jsDir, f));
const re = /(["'])([\w.-]+)\1\s*:\s*\{\s*en:\s*(["'`])((?:\\.|(?!\3)[^\\])*)\3\s*,\s*af:\s*(["'`])((?:\\.|(?!\5)[^\\])*)\5/g;
const unesc = (s) => s.replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n').replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
const out = {};
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  let m;
  while ((m = re.exec(src))) out[m[2]] = { en: unesc(m[4]), af: unesc(m[6]) };
}
// spoken sentences (recorded for en/af; other languages speak the translated text with the device voice)
try {
  const cj = JSON.parse(fs.readFileSync(path.join(root, 'audio', 'clips.json'), 'utf8'));
  for (const c of cj.clips || cj) {
    if (c.group !== 'ui') continue;
    const key = 'say.' + c.id.replace(/^ui_/, '');
    (out[key] || (out[key] = {}))[c.lang] = c.text;
  }
} catch (e) { console.error('clips.json not read:', e.message); }
const dir = path.join(root, 'lang-src');
fs.mkdirSync(dir, { recursive: true });
const sorted = Object.fromEntries(Object.entries(out));
fs.writeFileSync(path.join(dir, 'all.json'), JSON.stringify(sorted, null, 1) + '\n');
console.log(Object.keys(out).length + ' keys written to lang-src/all.json');
