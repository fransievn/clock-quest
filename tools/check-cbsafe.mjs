// node tools/check-cbsafe.mjs - checks the colour-blind safe palette that ships in css/f2.css (html.cb-safe { ... }).
// Simulates normal sight, protanopia, deuteranopia and tritanopia (Machado, Oliveira & Fernandes 2009, severity 1.0, applied in
// linear RGB), then reports: smallest CIELAB colour difference (dE76) between the four quarters, between the two hands, the
// WCAG contrast of every label on its quarter and of each hand against every quarter. Exit code 1 if a limit is missed.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../css/f2.css', import.meta.url), 'utf8');
const block = /html\.cb-safe\s*\{([^}]*)\}/.exec(css)[1];
const v = (name) => { const m = new RegExp('--' + name + '\\s*:\\s*(#[0-9A-Fa-f]{6})').exec(block); if (!m) throw new Error('missing --' + name); return m[1].toUpperCase(); };
const Q = [1, 2, 3, 4].map((i) => v('q' + i)), QD = [1, 2, 3, 4].map((i) => v('q' + i + 'd')), MIN = v('min'), HOUR = v('hour');
const FACE = '#FFFAEA';
const M = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const gam = (c) => { c = Math.max(0, Math.min(1, c)); return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055); };
const sim = (h, k) => { const l = rgb(h).map(lin); return M[k].map((r) => gam(r[0] * l[0] + r[1] * l[1] + r[2] * l[2])); };
const lab = (c) => { const [r, g, b] = c.map(lin); const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * b, z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883; return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]; };
const dE = (a, b) => { const A = lab(a), B = lab(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
const Y = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const cr = (a, b) => { const y1 = Y(a), y2 = Y(b); return (Math.max(y1, y2) + 0.05) / (Math.min(y1, y2) + 0.05); };
let fails = 0; const chk = (ok, msg) => { if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', msg); };

console.log('quarters', Q.join(' '), '| labels', QD.join(' '), '| minute hand', MIN, '| hour hand', HOUR, '\n');
let qMin = 1e9, hMin = 1e9;
for (const k of Object.keys(M)) {
  let mq = 1e9, who = '';
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const d = dE(sim(Q[i], k), sim(Q[j], k)); if (d < mq) { mq = d; who = `q${i + 1}/q${j + 1}`; } }
  const dh = dE(sim(MIN, k), sim(HOUR, k));
  qMin = Math.min(qMin, mq); hMin = Math.min(hMin, dh);
  console.log(`${k.padEnd(13)} quarters seen as ${Q.map((c) => '#' + sim(c, k).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase()).join(' ')}  closest pair ${who} dE ${mq.toFixed(1)}  hands seen as #${sim(MIN, k).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase()} / #${sim(HOUR, k).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase()} dE ${dh.toFixed(1)}`);
}
console.log('');
chk(qMin >= 20, `quarters stay apart under every kind of colour blindness (smallest dE ${qMin.toFixed(1)}, need >= 20)`);
chk(hMin >= 40, `the two hands stay apart (smallest dE ${hMin.toFixed(1)}, need >= 40)`);
QD.forEach((d, i) => chk(cr(d, Q[i]) >= 4.5, `label q${i + 1}d on q${i + 1}: ${cr(d, Q[i]).toFixed(2)}:1 (need >= 4.5)`));
for (const [n, h] of [['minute hand', MIN], ['hour hand', HOUR]]) {
  const worst = Math.min(...Q.map((q) => cr(h, q)), cr(h, FACE));
  chk(worst >= 3, `${n} against every quarter and the face: worst ${worst.toFixed(2)}:1 (need >= 3)`);
}
process.exit(fails ? 1 : 0);
