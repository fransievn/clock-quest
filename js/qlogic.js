/* qlogic.js - pure Quest logic (no DOM, no imports). Covered by tools/test-quest.mjs.
 *
 * LEVELS                      the one data table of the 8 levels
 * makeRng(seed) -> rng()      small seeded random generator (tests)
 * pickTime(L, rng, exclude, category) -> total minutes (0..1439)
 * makeDistractors(answer, n, L, rng) -> [{total, kind}]   kind: swapped | toTimes | hour | minute
 * makeQuestion(L, rng, {exclude, category, type}) -> question object
 * classifySet(answer, target) -> 'correct' | 'swapped' | 'hourOnly' | 'minuteOnly' | 'both'
 * categoriesOf(classification, target) / categoryOfKind(kind)   mistake categories
 * starsFor({tries, hinted, shown}) -> 0..3
 * passMark(n), mapStars(total, n)   unlock threshold (15 of 24 for 8 questions) and medal 0..3
 * weakest(mistakes, k)  -> category names, worst first
 * fmtDigital(total, mode24)
 * makeHowLong(i, rng) -> {i, start, d, target, choices:[minutes x4], right}   question i (0..7) of the "How long until...?" game
 */
const ALL = Array.from({ length: 60 }, (_, i) => i);
const FIVES = Array.from({ length: 12 }, (_, i) => i * 5);
const HELP = (o) => Object.assign({ quarters: true, halves: true, slice: true, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all' }, o);

// The clock face gets barer level by level (the games use the same table, so they follow):
//   1-3 everything shown | 4 count-in-fives labels, no half shading | 5 no coloured quarters | 6 no minute numbers
//   7 only 12, 3, 6, 9 | 8 lines only | bonus 9 Roman numerals | bonus 10 lines only, every minute
export const LEVELS = [
  { n: 1, minutes: [0], snap: 60, lockMinute: true, auto: true, ghost: 'always', digital: 'live', choices: 0, mode24: false, toBias: 0,
    helpers: HELP({}), types: { set: 1 } },
  { n: 2, minutes: [0, 30], snap: 30, auto: true, ghost: 'first2', digital: 'live', choices: 0, mode24: false, toBias: 0,
    helpers: HELP({}), types: { set: 1 } },
  { n: 3, minutes: [0, 15, 30, 45], snap: 15, auto: true, ghost: 'never', digital: 'live', choices: 3, mode24: false, toBias: 0,
    helpers: HELP({}), types: { set: 3, read: 2 } },
  { n: 4, minutes: FIVES, snap: 5, auto: false, ghost: 'never', digital: 'hidden', choices: 4, mode24: false, toBias: 0,
    helpers: HELP({ fives: true, halves: false, slice: false }), types: { set: 3, read: 2 } },
  { n: 5, minutes: ALL, snap: 1, auto: false, ghost: 'never', digital: 'hidden', choices: 4, mode24: false, toBias: 0, tricky: true,
    helpers: HELP({ quarters: false, halves: false, slice: false, hourZone: true }), types: { set: 3, read: 3, match: 2 } },
  { n: 6, minutes: ALL, snap: 1, auto: false, ghost: 'never', digital: 'hidden', choices: 4, mode24: false, toBias: 0.7, tricky: true,
    helpers: HELP({ quarters: false, halves: false, slice: false, hourZone: false, minuteNumbers: 'none' }), types: { listen: 3, match: 2 } },
  { n: 7, minutes: ALL, snap: 1, auto: false, ghost: 'never', digital: 'hidden', choices: 4, mode24: false, toBias: 0.4, tricky: true,
    helpers: HELP({ quarters: false, halves: false, slice: false, hourZone: false, minuteNumbers: 'none', hourNumbers: 'quarters' }), types: { set: 2, read: 2, match: 2, listen: 2 } },
  { n: 8, minutes: ALL, snap: 1, auto: false, ghost: 'never', digital: 'hidden', choices: 4, mode24: true, toBias: 0.4, tricky: true,
    helpers: HELP({ quarters: false, halves: false, slice: false, hourZone: false, minuteNumbers: 'none', hourNumbers: 'none' }),
    types: { set: 2, read: 2, match: 1, listen: 2, future: 2 } },
  // Bonus islands (not part of the 8 levels or the certificate; unlock when level 8 is passed)
  { n: 9, bonus: true, minutes: FIVES, snap: 5, auto: false, ghost: 'never', digital: 'hidden', choices: 4, mode24: false, toBias: 0,
    helpers: HELP({ fives: true, halves: false, slice: false, hourNumbers: 'roman' }), types: { set: 3, read: 2, match: 1 } },
  { n: 10, bonus: true, minutes: ALL, snap: 1, auto: false, ghost: 'never', digital: 'hidden', choices: 4, mode24: false, toBias: 0.3, tricky: true,
    helpers: HELP({ quarters: false, halves: false, slice: false, hourZone: false, minuteNumbers: 'none', hourNumbers: 'none' }), types: { set: 3, read: 2, match: 1 } },
];

export function makeRng(seed = 1) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const mod = (a, n) => ((a % n) + n) % n;
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
function shuffle(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const hourOf = (total) => Math.floor(mod(total, 1440) / 60) % 12;   // 0..11 (0 = twelve)
export const minOf = (total) => mod(total, 60);
export const stepFor = (L) => Math.max(1, Math.min(L.snap, 15));

const catFilter = {
  swapped: (m) => m !== 0 && m !== 30,
  toTimes: (m) => m > 30,
  hour: (m) => m <= 5 || m >= 55 || m === 30,
  minute: (m) => m % 5 !== 0 || m === 45,
};
export function pickTime(L, rng, exclude = new Set(), category = null) {
  let mins = L.minutes;
  if (category && catFilter[category]) { const f = mins.filter(catFilter[category]); if (f.length) mins = f; }
  else if (L.toBias && rng() < L.toBias) { const f = mins.filter((m) => m > 30); if (f.length) mins = f; }
  for (let i = 0; i < 300; i++) {
    const h = Math.floor(rng() * 24), m = pick(mins, rng), total = h * 60 + m;
    if (!exclude.has(total % 720)) return total;
  }
  return Math.floor(rng() * 24) * 60 + pick(mins, rng);
}

// ---- wrong choices, built on purpose
export function makeDistractors(answer, n, L, rng) {
  const A = mod(answer, 1440), half = A >= 720 ? 720 : 0, H = hourOf(A), m = minOf(A), step = stepFor(L);
  const cands = [];
  const add = (total, kind) => { total = mod(total, 1440); cands.push({ total, kind }); };
  const stepOk = (mm) => mm % step === 0;
  // swapped hands: 3:10 -> 2:15
  const sH = Math.round(m / 5) % 12, sM = H * 5;
  if (stepOk(sM)) add(half + sH * 60 + sM, 'swapped');
  // hour one too high (the classic "to" mistake: 3:50 -> 4:50)
  const hourPlus = { total: A + 60, kind: m > 30 ? 'toTimes' : 'hour' };
  // hour one too low
  const hourMinus = { total: A - 60, kind: m > 30 ? 'toTimes' : 'hour' };
  // minute off by 5 (or one step), minute off by one, mirror minute (3:20 -> 3:40)
  const d = Math.max(5, step), base = A - m;
  const minOff = [d, -d].map((x) => ({ total: base + mod(m + x, 60), kind: 'minute' }));
  const minOne = L.tricky ? [1, -1].map((x) => ({ total: base + mod(m + x, 60), kind: 'minute' })) : [];
  const mirror = m !== 0 && m !== 30 && stepOk(60 - m) ? [{ total: base + (60 - m), kind: 'minute' }] : [];
  const first = [];
  if (cands.length) first.push(cands[0]);
  first.push(rng() < 0.5 ? hourPlus : hourMinus);
  const rest = shuffle([hourPlus, hourMinus, ...minOff, ...mirror, ...minOne], rng);
  const out = []; const seen = new Set([A % 720]);
  for (const c of [...first, ...rest]) {
    const k = mod(c.total, 1440) % 720; if (seen.has(k)) continue;
    seen.add(k); out.push({ total: mod(c.total, 1440), kind: c.kind }); if (out.length >= n) break;
  }
  let guard = 0;
  while (out.length < n && guard++ < 500) { // fill with random times of the level
    const tt = pickTime(L, rng, seen); seen.add(tt % 720); out.push({ total: tt, kind: 'minute' });
  }
  return out;
}
function futureDistractors(start, n, target, L, rng) {
  const base = [
    { total: target + 60, kind: 'hour' }, { total: target - 60, kind: 'hour' }, { total: target + 5, kind: 'minute' }, { total: target - 5, kind: 'minute' },
    { total: target + 10, kind: 'minute' }, { total: target - 10, kind: 'minute' }, { total: start - (target - start), kind: 'minute' },
  ];
  const out = []; const seen = new Set([mod(target, 1440) % 720]);
  for (const c of shuffle(base, rng)) { const k = mod(c.total, 1440) % 720; if (seen.has(k)) continue; seen.add(k); out.push({ total: mod(c.total, 1440), kind: c.kind }); if (out.length >= n) break; }
  return out;
}

function pickType(L, rng, category) {
  let entries = Object.entries(L.types);
  if (category === 'swapped' || category === 'toTimes') { const f = entries.filter(([k]) => k === 'read' || k === 'set' || k === 'match'); if (f.length) entries = f; }
  const sum = entries.reduce((s, [, w]) => s + w, 0); let r = rng() * sum;
  for (const [k, w] of entries) { r -= w; if (r < 0) return k; }
  return entries[0][0];
}
export function startTimeFor(L, target, rng) {
  const grid = L.snap >= 60 ? 60 : L.snap;
  for (let i = 0; i < 100; i++) {
    const h = Math.floor(rng() * 24), m = L.snap >= 60 ? 0 : Math.floor(rng() * (60 / grid)) * grid, s = h * 60 + m;
    if (s % 720 !== target % 720) return s;
  }
  return mod(target + 180, 1440);
}
// question: {type, target, start?, choices?:[{total,kind,correct}], n?, category}
export function makeQuestion(L, rng, { exclude = new Set(), category = null, type = null } = {}) {
  const ty = type || pickType(L, rng, category);
  let target, q;
  if (ty === 'future') {
    const ns = [10, 15, 20, 25, 30, 35, 40, 45, 50];
    const start = pickTime(Object.assign({}, L, { minutes: FIVES, toBias: 0 }), rng, exclude, null), n = pick(ns, rng);
    target = mod(start + n, 1440); exclude.add(start % 720);
    const wrong = futureDistractors(start, Math.max(2, L.choices - 1), target, L, rng);
    const choices = shuffle([{ total: target, kind: 'right', correct: true }, ...wrong.map((w) => Object.assign({ correct: false }, w))], rng);
    return { type: ty, target, start, n, choices, category };
  }
  target = pickTime(L, rng, exclude, category); exclude.add(target % 720);
  q = { type: ty, target, category };
  if (ty === 'set' || ty === 'listen') q.start = startTimeFor(L, target, rng);
  else {
    const wrong = makeDistractors(target, Math.max(2, L.choices - 1), L, rng);
    q.choices = shuffle([{ total: target, kind: 'right', correct: true }, ...wrong.map((w) => Object.assign({ correct: false }, w))], rng);
  }
  return q;
}

// ---- checking a "set the clock" answer (the clock face cannot tell am from pm, so compare modulo 12 h)
export function classifySet(answer, target) {
  const a = mod(answer, 720), t = mod(target, 720);
  if (a === t) return 'correct';
  const ha = Math.floor(a / 60) % 12, ma = a % 60, ht = Math.floor(t / 60) % 12, mt = t % 60;
  const hourOK = ha === ht, minOK = ma === mt;
  if (ma === ht * 5 && (ha === Math.round(mt / 5) % 12 || ha === Math.floor(mt / 5) % 12)) return 'swapped';
  if (hourOK) return 'minuteOnly';   // short hand right, long hand wrong
  if (minOK) return 'hourOnly';      // long hand right, short hand wrong
  return 'both';
}
export const categoryOfKind = (kind) => ({ swapped: 'swapped', toTimes: 'toTimes', hour: 'hour', minute: 'minute' }[kind] || 'minute');
export function categoriesOf(cls, target) {
  const to = minOf(target) > 30;
  if (cls === 'swapped') return ['swapped'];
  if (cls === 'hourOnly') return [to ? 'toTimes' : 'hour'];
  if (cls === 'minuteOnly') return ['minute'];
  if (cls === 'both') return [to ? 'toTimes' : 'hour', 'minute'];
  return [];
}
export function starsFor({ tries = 1, hinted = false, shown = false } = {}) {
  if (shown) return 0; if (hinted) return 1; return tries <= 1 ? 3 : tries === 2 ? 2 : 1;
}
export const passMark = (n) => Math.ceil(n * 15 / 8);
export function mapStars(total, n) {
  const max = 3 * n; if (total >= max * 0.95) return 3; if (total >= max * 0.8) return 2; return total >= passMark(n) ? 1 : 0;
}
export function weakest(mistakes, k = 2) {
  return Object.entries(mistakes || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, k).map(([c]) => c);
}
export function fmtDigital(total, mode24) {
  const t = mod(total, 1440), h = Math.floor(t / 60), m = t % 60;
  return mode24 ? String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') : (h % 12 || 12) + ':' + String(m).padStart(2, '0');
}
export const CATEGORIES = ['swapped', 'hour', 'minute', 'toTimes'];

// ---- "How long until...?" (howlong.js): question i of 8. Rounds 0-2 same hour in 5s, 3-5 crossing the hour in 5s (3 lands on an o'clock), 6-7 any minute up to 90.
// -> {i, start, d, target, choices:[minutes] (4, unique, one is d), right}
export function makeHowLong(i, rng = Math.random) {
  const hour = Math.floor(rng() * 24) * 60;
  let sm, d, step = 5;
  if (i < 3) { sm = pick([0, 5, 10, 15, 20, 25, 30, 35, 40], rng); const opts = []; for (let x = 5; x <= 55 - sm; x += 5) opts.push(x); d = pick(opts, rng); }
  else if (i < 6) {
    sm = pick([10, 15, 20, 25, 30, 35, 40, 45, 50, 55], rng); const opts = [];
    for (let x = 5; x <= 55; x += 5) { const s = sm + x; if (i === 3 ? s === 60 : (s > 60 && s <= 115)) opts.push(x); }
    d = opts.length ? pick(opts, rng) : 60 - sm;
  } else {
    step = 1; sm = Math.floor(rng() * 60); const opts = [];
    for (let x = i === 6 ? 11 : 61; x <= (i === 6 ? 58 : 90); x++) if (x % 5 !== 0) opts.push(x);
    d = pick(opts, rng);
  }
  const start = hour + sm, target = mod(start + d, 1440);
  const ok = (x) => x >= 1 && x <= 100 && x !== d && (step === 5 ? x % 5 === 0 : true);
  const wrong = [], add = (x) => { if (ok(x) && !wrong.includes(x)) wrong.push(x); };
  add(60 - d); add(d + (rng() < 0.5 ? step : -step));
  for (const x of shuffle(step === 5 ? [d + 5, d - 5, d + 10, d - 10, d + 15, d - 15] : [d + 1, d - 1, d + 2, d - 2, d + 5, d - 5, d + 10, d - 10], rng)) { if (wrong.length >= 3) break; add(x); }
  for (let x = step; wrong.length < 3 && x < 100; x += step) add(x);
  const choices = shuffle([d, ...wrong.slice(0, 3)], rng);
  return { i, start, d, target, choices, right: choices.indexOf(d) };
}

// ---- explaining a mistake (levels 1-4: used by explain.js after three wrong tries)
/** the parts of a time that matter when explaining it: h = hour (1..12) the short hand has reached, next = the hour after,
 *  m = minutes, n = the number on the face the long hand points to (12 for o'clock), shape = oclock | half | qpast | qto | fives | other */
export function timeParts(total) {
  const t = mod(total, 1440), h = Math.floor(t / 60) % 12 || 12, m = t % 60;
  return { h, next: (h % 12) + 1, m, n: m === 0 ? 12 : Math.floor(m / 5), shape: m === 0 ? 'oclock' : m === 30 ? 'half' : m === 15 ? 'qpast' : m === 45 ? 'qto' : m % 5 === 0 ? 'fives' : 'other' };
}
/** what went wrong with a wrong answer? question: a makeQuestion() object (type set | listen | read | match | future); answerTotal: the
 *  time the child set (set/listen) or the time of the wrong choice (read/match/future).
 *  Returns {kind, wrong, ...timeParts(target)}:
 *    kind 'swapped'     the hands are swapped                              wrong: 'both'
 *         'minuteWrong' short hand right, long hand wrong                  wrong: 'minute'
 *         'hourAhead'   long hand right, short hand moved on to the next number on a half past / quarter to time   wrong: 'hour'
 *         'hourWrong'   long hand right, short hand wrong                  wrong: 'hour'
 *         'both'        both hands wrong                                   wrong: 'both'
 *         'choice'      a multiple-choice question: explain the target from its parts   wrong: ''
 *         'correct'     nothing to explain */
export function diagnose(question, answerTotal) {
  const p = timeParts(question.target);
  if (!(question.type === 'set' || question.type === 'listen')) return Object.assign({ kind: 'choice', wrong: '' }, p);
  const cls = classifySet(answerTotal, question.target);
  if (cls === 'correct') return Object.assign({ kind: 'correct', wrong: '' }, p);
  if (cls === 'swapped') return Object.assign({ kind: 'swapped', wrong: 'both' }, p);
  if (cls === 'minuteOnly') return Object.assign({ kind: 'minuteWrong', wrong: 'minute' }, p);
  if (cls === 'hourOnly') {
    const ahead = p.m >= 30 && hourOf(answerTotal) === (hourOf(question.target) + 1) % 12;
    return Object.assign({ kind: ahead ? 'hourAhead' : 'hourWrong', wrong: 'hour' }, p);
  }
  return Object.assign({ kind: 'both', wrong: 'both' }, p);
}
/** levels where three wrong tries open the explanation (Quest levels 1-4 and the games while they play at those levels) */
export const explainsAt = (levelN) => levelN >= 1 && levelN <= 4;

// ---- encouraging messages when something is right (js/praise.js turns the ids into strings and speech)
export const PRAISE_POOL = ['c1', 'c2', 'c3', 'c4', 'c5', 'exact', 'star', 'fantastic', 'going', 'wow'];
/** which praise to give: {streak: right-first-time answers in a row incl. this one (0 = unknown), first: right the first time,
 *  helped: right after a hint or an explanation, recent: ids already given, newest last}. Returns the id; the caller pushes it onto `recent`.
 *  Streak moments (3, 5, 10, 15 ...) replace the normal message; "worked it out" praises effort after help; the rest never repeats one of the last two. */
export function pickPraise({ streak = 0, first = false, helped = false, recent = [] } = {}, rng = Math.random) {
  if (!helped && streak >= 5 && streak % 5 === 0) return 'five';
  if (!helped && streak === 3) return 'three';
  if (helped) return 'worked';
  if (first && rng() < 0.3 && recent[recent.length - 1] !== 'first') return 'first';
  const avoid = recent.slice(-2), pool = PRAISE_POOL.filter((id) => !avoid.includes(id));
  return pool[Math.floor(rng() * pool.length) % pool.length];
}
