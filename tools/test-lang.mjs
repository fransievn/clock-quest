// test-lang.mjs - checks every language pack in js/lang/ against the contract in PLAN-ROUND2.md R1.1.
// Run:  node tools/test-lang.mjs            checks the packs that exist, lists the absent ones (not an error)
//       node tools/test-lang.mjs --all      every one of the 22 packs must exist
//       node tools/test-lang.mjs de fr      only these
//       node tools/test-lang.mjs --quiet    skip the anchor-time table
// Per pack: all keys of lang-src/all.json present and non-empty with identical {placeholders}; time() returns valid segments
// (roles, non-empty text, no undefined/NaN, no Latin digits except ja/zh) for all 1440 times x 2 styles; exactly one hour-role
// segment unless a 'both' segment is used. Prints the seven anchor times so they can be compared with R1.2.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODES = ['en', 'af', 'zh', 'hi', 'es', 'ar', 'fr', 'bn', 'pt', 'ru', 'id', 'ur', 'de', 'ja', 'pcm', 'arz', 'mr', 'vi', 'te', 'ha', 'tr', 'nl'];
const DIR = { ar: 'rtl', ur: 'rtl', arz: 'rtl' };
const SCRIPT = { zh: 'hans', hi: 'deva', ar: 'arab', bn: 'beng', ru: 'cyrl', ur: 'arab', ja: 'jpan', arz: 'arab', mr: 'deva', te: 'telu' };
const args = process.argv.slice(2), flags = args.filter((a) => a.startsWith('--')), only = args.filter((a) => !a.startsWith('--'));
const needAll = flags.includes('--all'), quiet = flags.includes('--quiet');
const all = JSON.parse(fs.readFileSync(path.join(root, 'lang-src', 'all.json'), 'utf8'));
const KEYS = Object.keys(all);
const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
const ROLES = new Set(['hour', 'minute', 'both', 'other']);
const ANCHORS = [['3:00', 3, 0, 'clock', 3], ['3:15', 3, 15, 'clock', 3], ['3:30', 3, 30, 'clock', 3], ['3:45', 3, 45, 'clock', 3], ['3:10', 3, 10, 'clock', 3], ['3:50', 3, 50, 'clock', 3], ['digital 3:05', 3, 5, 'digital', 3]];
const show = (segs, j) => segs.map((s) => s.text + (s.reading ? ' [' + s.reading + ']' : '')).join(j === '' ? '' : j);

let failed = 0; const absent = [], state = {};
for (const code of (only.length ? only : CODES)) {
  const file = path.join(root, 'js', 'lang', code + '.js');
  if (!fs.existsSync(file)) { absent.push(code); continue; }
  const errs = []; const err = (m) => { if (errs.length < 12) errs.push(m); else if (errs.length === 12) errs.push('... more'); };
  let pack;
  try { pack = (await import(pathToFileURL(file).href + '?t=' + Date.now())).default; } catch (e) { console.log(`FAIL ${code}: cannot import: ${e.message}`); failed++; state[code] = 'broken'; continue; }
  if (!pack || typeof pack !== 'object') { console.log(`FAIL ${code}: no default export`); failed++; state[code] = 'broken'; continue; }
  // metadata
  if (pack.code !== code) err(`code is ${pack.code}, file is ${code}`);
  for (const k of ['name', 'english']) if (!pack[k] || typeof pack[k] !== 'string') err('missing ' + k);
  if (pack.dir !== (DIR[code] || 'ltr')) err(`dir ${pack.dir}, expected ${DIR[code] || 'ltr'}`);
  if (pack.script !== (SCRIPT[code] || 'latn')) err(`script ${pack.script}, expected ${SCRIPT[code] || 'latn'}`);
  if (!Array.isArray(pack.speech) || !pack.speech.length) err('speech must be a non-empty array');
  if (typeof pack.joiner !== 'string') err('joiner must be a string');
  if (typeof pack.time !== 'function') err('time() missing');
  // strings
  let missing = 0, bad = 0;
  for (const k of KEYS) {
    const v = pack.strings && pack.strings[k];
    if (typeof v !== 'string' || v.trim() === '') { missing++; if (missing <= 5) err('string missing: ' + k); continue; }
    if (ph(v) !== ph(all[k].en)) { bad++; if (bad <= 5) err(`placeholders differ in ${k}: ${ph(v) || '-'} vs ${ph(all[k].en) || '-'}`); }
    if (/undefined|NaN/.test(v)) err('undefined/NaN in ' + k);
  }
  if (missing > 5) err(`${missing} strings missing in total`); if (bad > 5) err(`${bad} placeholder mismatches in total`);
  const extra = pack.strings ? Object.keys(pack.strings).filter((k) => !(k in all)) : [];
  // times
  let times = 0, tbad = 0;
  if (typeof pack.time === 'function') {
    for (const style of ['clock', 'digital']) for (let h24 = 0; h24 < 24; h24++) for (let m = 0; m < 60; m++) {
      const h12 = h24 % 12 || 12; let segs;
      const where = `${style} ${h24}:${String(m).padStart(2, '0')}`;
      const bail = (msg) => { tbad++; if (tbad <= 6) err(`time ${where}: ${msg}`); };
      try { segs = pack.time(h12, m, style, h24); } catch (e) { bail('threw ' + e.message); continue; }
      times++;
      if (!Array.isArray(segs) || !segs.length) { bail('no segments'); continue; }
      let hours = 0, both = 0, ok = true;
      for (const s of segs) {
        if (!s || typeof s.text !== 'string' || !s.text.trim()) { bail('empty text'); ok = false; break; }
        if (!ROLES.has(s.role)) { bail('bad role ' + s.role); ok = false; break; }
        if (/undefined|NaN/.test(s.text + (s.reading || ''))) { bail('undefined/NaN: ' + s.text); ok = false; break; }
        if (code !== 'ja' && code !== 'zh' && /[0-9]/.test(s.text + (s.reading || ''))) { bail('digit in text: ' + s.text); ok = false; break; }
        if ('reading' in s && code !== 'ja' && code !== 'zh') { bail('reading only allowed for ja and zh'); ok = false; break; }
        if (s.role === 'hour') hours++; if (s.role === 'both') both++;
      }
      if (ok && !both && hours !== 1) bail(`${hours} hour-role segments, expected exactly 1: ${show(segs, pack.joiner)}`);
    }
  }
  if (tbad > 6) err(`${tbad} bad times in total`);
  const bads = errs.length > 0 || missing || bad || tbad;
  state[code] = bads ? 'FAIL' : 'ok';
  console.log(`${bads ? 'FAIL' : 'ok  '} ${code} (${pack.english}): ${KEYS.length - missing}/${KEYS.length} strings, ${times} times checked${extra.length ? ', ' + extra.length + ' extra keys' : ''}`);
  errs.forEach((e) => console.log('       ' + e));
  if (bads) failed++;
  if (!quiet && typeof pack.time === 'function') {
    for (const [lab, h, m, style, h24] of ANCHORS) { try { console.log(`       ${lab.padEnd(13)} ${show(pack.time(h, m, style, h24), pack.joiner)}`); } catch (e) { console.log(`       ${lab.padEnd(13)} (threw)`); } }
  }
}
if (!only.length) {
  console.log(`\npacks present: ${CODES.filter((c) => !absent.includes(c)).length}/${CODES.length}${absent.length ? '; not written yet: ' + absent.join(', ') : ''}`);
  if (needAll && absent.length) { console.log('FAIL: --all needs every pack'); failed++; }
}
console.log(failed ? `${failed} pack(s) FAILED` : 'all present packs passed');
process.exit(failed ? 1 : 0);
