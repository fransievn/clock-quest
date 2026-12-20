import * as Q from '../js/qlogic.js';
let fails = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const rng = Q.makeRng(42);

// classification
const T = (h, m) => h * 60 + m;
ok(Q.classifySet(T(2, 15), T(3, 10)) === 'swapped', '3:10 answered as 2:15 is swapped');
ok(Q.classifySet(T(3, 10), T(3, 10)) === 'correct', 'exact answer is correct');
ok(Q.classifySet(T(15, 10), T(3, 10)) === 'correct', 'pm answer for am target is accepted (face has no am/pm)');
ok(Q.classifySet(T(4, 50), T(3, 50)) === 'hourOnly', '3:50 answered as 4:50: long hand right, hour wrong');
ok(Q.classifySet(T(3, 40), T(3, 50)) === 'minuteOnly', '3:50 answered as 3:40: hour right, minute wrong');
ok(Q.classifySet(T(7, 25), T(3, 50)) === 'both', '3:50 answered as 7:25 is both wrong');
ok(Q.classifySet(T(12, 15), T(3, 0)) === 'swapped', '3:00 answered as 12:15 is swapped');
ok(Q.categoriesOf('hourOnly', T(3, 50))[0] === 'toTimes', 'wrong hour on a "to" time counts as toTimes');
ok(Q.categoriesOf('hourOnly', T(3, 20))[0] === 'hour', 'wrong hour on a "past" time counts as hour');

// stars
ok(Q.starsFor({ tries: 1 }) === 3 && Q.starsFor({ tries: 2 }) === 2 && Q.starsFor({ tries: 3 }) === 1, 'stars by tries 3/2/1');
ok(Q.starsFor({ tries: 1, hinted: true }) === 1, 'hint gives 1 star');
ok(Q.starsFor({ shown: true }) === 0, 'shown answer gives 0');
ok(Q.passMark(8) === 15, 'pass mark for 8 questions is 15 of 24');
ok(Q.mapStars(14, 8) === 0 && Q.mapStars(15, 8) === 1 && Q.mapStars(20, 8) === 2 && Q.mapStars(23, 8) === 3, 'medals 0/1/2/3 at 14/15/20/23');

// level tables
let allZero = true;
for (let i = 0; i < 300; i++) { const q = Q.makeQuestion(Q.LEVELS[0], rng, { exclude: new Set() }); if (q.type !== 'set' || q.target % 60 !== 0 || q.start % 60 !== 0 || q.start % 720 === q.target % 720) allZero = false; }
ok(allZero, "level 1 only makes 'set' questions on o'clock times, start differs from target");
let halfOk = true;
for (let i = 0; i < 300; i++) { const q = Q.makeQuestion(Q.LEVELS[1], rng, { exclude: new Set() }); if (![0, 30].includes(q.target % 60)) halfOk = false; }
ok(halfOk, "level 2 only o'clock and half past");
let l3 = true;
for (let i = 0; i < 300; i++) { const q = Q.makeQuestion(Q.LEVELS[2], rng, { exclude: new Set() }); if (![0, 15, 30, 45].includes(q.target % 60)) l3 = false; if (q.choices && q.choices.some((c) => c.total % 15 !== 0)) l3 = false; }
ok(l3, 'level 3 times and wrong choices all on quarter hours');
let l4 = true;
for (let i = 0; i < 300; i++) { const q = Q.makeQuestion(Q.LEVELS[3], rng, { exclude: new Set() }); if (q.target % 5 !== 0) l4 = false; if (q.choices && q.choices.some((c) => c.total % 5 !== 0)) l4 = false; }
ok(l4, 'level 4 times and wrong choices are multiples of 5');

// distractors on every level
let dOK = true, msg = '';
for (const L of Q.LEVELS) for (let i = 0; i < 400; i++) {
  const q = Q.makeQuestion(L, rng, { exclude: new Set() });
  if (!q.choices) continue;
  const keys = q.choices.map((c) => c.total % 720);
  if (new Set(keys).size !== keys.length) { dOK = false; msg = `dup L${L.n} ${JSON.stringify(q)}`; }
  if (q.choices.filter((c) => c.correct).length !== 1) { dOK = false; msg = 'correct count'; }
  if (q.choices.length !== L.choices) { dOK = false; msg = `count L${L.n} ${q.choices.length}`; }
  if (q.choices.find((c) => c.correct).total !== q.target) { dOK = false; msg = 'right is target'; }
  for (const c of q.choices) if (!c.correct && c.total % 720 === q.target % 720) { dOK = false; msg = 'wrong equals answer'; }
}
ok(dOK, 'distractors unique, never equal the answer, right count on all levels ' + msg);

// the deliberate wrong answers
const L5 = Q.LEVELS[4];
ok(Q.makeDistractors(T(3, 10), 3, L5, Q.makeRng(7)).some((d) => d.total === T(2, 15) && d.kind === 'swapped'), '3:10 gets the swapped 2:15 as a wrong choice');
let toOK = 0; for (let s = 1; s <= 20; s++) if (Q.makeDistractors(T(3, 50), 3, L5, Q.makeRng(s)).some((d) => d.total === T(4, 50))) toOK++;
ok(toOK > 5, '3:50 often gets 4:50 as a wrong choice (' + toOK + '/20 seeds)');
ok(Q.makeDistractors(T(3, 20), 6, L5, Q.makeRng(5)).some((d) => d.total === T(3, 40)), '3:20 can get mirror 3:40 when many choices are wanted');

// future questions
let fOK = true;
for (let i = 0; i < 200; i++) { const q = Q.makeQuestion(Q.LEVELS[7], rng, { exclude: new Set(), type: 'future' }); if (q.target !== (q.start + q.n) % 1440 || q.choices.filter((c) => c.correct).length !== 1) fOK = false; const k = q.choices.map((c) => c.total % 720); if (new Set(k).size !== k.length) fOK = false; }
ok(fOK, 'future questions: target = start + n, unique choices');

// no repeats inside a round
const ex = new Set(); const seen = new Set(); let rep = false;
for (let i = 0; i < 8; i++) { const q = Q.makeQuestion(Q.LEVELS[4], rng, { exclude: ex }); if (seen.has(q.target % 720)) rep = true; seen.add(q.target % 720); }
ok(!rep, 'no repeated target time within a round');

// practice categories
let pOK = true;
for (let i = 0; i < 100; i++) { const q = Q.makeQuestion(Q.LEVELS[5], rng, { exclude: new Set(), category: 'toTimes' }); if (q.target % 60 <= 30) pOK = false; }
ok(pOK, 'practice "toTimes" makes times after the half hour');
ok(JSON.stringify(Q.weakest({ swapped: 1, hour: 5, minute: 3, toTimes: 0 }, 2)) === '["hour","minute"]', 'weakest categories ranked');
ok(Q.fmtDigital(T(15, 5), true) === '15:05' && Q.fmtDigital(T(15, 5), false) === '3:05' && Q.fmtDigital(0, false) === '12:00', 'digital formatting');

// "How long until...?" rounds
{
  let hl = true, why = '';
  for (let k = 0; k < 400; k++) for (let i = 0; i < 8; i++) {
    const r = Q.makeHowLong(i, rng);
    if (r.choices.length !== 4 || new Set(r.choices).size !== 4) { hl = false; why = 'choices ' + JSON.stringify(r); }
    if (r.choices[r.right] !== r.d) { hl = false; why = 'right index'; }
    if (r.choices.some((c) => c < 1 || c > 100)) { hl = false; why = 'range ' + JSON.stringify(r); }
    if ((r.start + r.d) % 1440 !== r.target) { hl = false; why = 'target'; }
    const sm = r.start % 60;
    if (i < 3 && !(r.d % 5 === 0 && sm % 5 === 0 && sm + r.d <= 55)) { hl = false; why = 'same hour ' + JSON.stringify(r); }
    if (i === 3 && !(sm + r.d === 60)) { hl = false; why = 'o clock ' + JSON.stringify(r); }
    if (i >= 3 && i < 6 && !(r.d % 5 === 0 && sm + r.d >= 60 && r.d <= 55)) { hl = false; why = 'crossing ' + JSON.stringify(r); }
    if (i >= 6 && !(r.d >= 11 && r.d <= 90 && r.d % 5 !== 0)) { hl = false; why = 'any minute ' + JSON.stringify(r); }
    if (i === 7 && r.d <= 60) { hl = false; why = 'last is over an hour'; }
    if (i < 6 && r.choices.some((c) => c % 5 !== 0)) { hl = false; why = 'fives ' + JSON.stringify(r); }
  }
  ok(hl, 'How long until: 8 rounds, same-hour / crossing / any-minute rules, 4 unique choices ' + why);
}
// bonus islands: Roman Ruins (9) and Blank Peak (10)
ok(Q.LEVELS.length === 10 && Q.LEVELS.filter((l) => !l.bonus).length === 8 && Q.LEVELS[8].bonus && Q.LEVELS[9].bonus, 'levels 9 and 10 are bonus levels, the first 8 are unchanged');
ok(Q.LEVELS[8].helpers.hourNumbers === 'roman', 'level 9 uses Roman hour numbers');
ok(Q.LEVELS[9].helpers.hourNumbers === 'none' && Q.LEVELS[9].helpers.minuteNumbers === 'none', 'level 10 has a blank face');
let bOK = true;
for (const L of [Q.LEVELS[8], Q.LEVELS[9]]) for (let i = 0; i < 300; i++) { const q = Q.makeQuestion(L, rng, { exclude: new Set() }); if (!['set', 'read', 'match'].includes(q.type) || (L.n === 9 && q.target % 5 !== 0)) bOK = false; }
ok(bOK, 'bonus levels only ask set, read and match (level 9 in fives)');

console.log(fails ? `${fails} FAILED of ${n}` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
