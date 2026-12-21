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

// diagnose(): what went wrong, for the explanation after three wrong tries
const SQ = (target, type = 'set') => ({ type, target });
let d = Q.diagnose(SQ(T(3, 30)), T(6, 15));
ok(d.kind === 'swapped' && d.wrong === 'both' && d.n === 6 && d.shape === 'half' && d.h === 3, '3:30 set as 6:15: swapped hands');
d = Q.diagnose(SQ(T(4, 0)), T(12, 20));
ok(d.kind === 'swapped' || d.kind === 'both', "4:00 set as 12:20 is swapped (hour hand on the 4 position, minute on 12)");
d = Q.diagnose(SQ(T(3, 15)), T(3, 30));
ok(d.kind === 'minuteWrong' && d.wrong === 'minute' && d.n === 3 && d.shape === 'qpast', 'hour right, long hand wrong: minuteWrong, long hand must point to the 3');
d = Q.diagnose(SQ(T(5, 0)), T(5, 45));
ok(d.kind === 'minuteWrong' && d.n === 12 && d.shape === 'oclock', "o'clock: the long hand must be on the 12");
d = Q.diagnose(SQ(T(3, 30)), T(4, 30));
ok(d.kind === 'hourAhead' && d.wrong === 'hour' && d.h === 3 && d.next === 4, 'half past 3 set as half past 4: the short hand moved on too far (hourAhead)');
d = Q.diagnose(SQ(T(2, 45)), T(3, 45));
ok(d.kind === 'hourAhead' && d.h === 2 && d.next === 3 && d.shape === 'qto', 'quarter to 3 set as 3:45: hourAhead');
d = Q.diagnose(SQ(T(3, 15)), T(4, 15));
ok(d.kind === 'hourWrong', 'quarter past: one hour off is plain hourWrong (hourAhead only for half past / to times)');
d = Q.diagnose(SQ(T(3, 30)), T(7, 30));
ok(d.kind === 'hourWrong' && d.wrong === 'hour', 'long hand right, hour far off: hourWrong');
d = Q.diagnose(SQ(T(3, 20)), T(8, 45));
ok(d.kind === 'both' && d.wrong === 'both', 'both hands wrong');
ok(Q.diagnose(SQ(T(3, 20)), T(3, 20)).kind === 'correct' && Q.diagnose(SQ(T(3, 20)), T(15, 20)).kind === 'correct', 'correct answer (also pm) needs no explanation');
d = Q.diagnose({ type: 'read', target: T(4, 30) }, T(5, 30));
ok(d.kind === 'choice' && d.h === 4 && d.next === 5 && d.n === 6 && d.shape === 'half', 'multiple choice: parts of the target (short hand 4, long hand on 6)');
ok(Q.diagnose({ type: 'match', target: T(0, 45) }, T(1, 15)).kind === 'choice' && Q.diagnose({ type: 'match', target: T(0, 45) }, 0).h === 12, 'match question; 0:45 hour part is 12');
ok(Q.timeParts(T(12, 0)).h === 12 && Q.timeParts(T(12, 0)).n === 12 && Q.timeParts(T(23, 55)).n === 11 && Q.timeParts(T(23, 55)).next === 12, 'timeParts: 12 and 11:55');
ok([1, 2, 3, 4].every(Q.explainsAt) && ![0, 5, 6, 7, 8, 9, 10].some(Q.explainsAt), 'explanation only on levels 1-4');
let allKinds = true;
for (let i = 0; i < 400; i++) { const L = Q.LEVELS[Math.floor(rng()*4)], q = Q.makeQuestion(L, rng, { exclude: new Set() }), a = Math.floor(rng()*1440); const r = Q.diagnose(q, a); if (!r.kind || r.h < 1 || r.h > 12 || r.n < 1 || r.n > 12) allKinds = false; if ((q.type === 'set' || q.type === 'listen') && (Q.classifySet(a, q.target) === 'correct') !== (r.kind === 'correct')) allKinds = false; }
ok(allKinds, 'diagnose on 400 random questions: always a kind, parts in range, agrees with classifySet');

// pickPraise(): varied encouragement, streak moments replace the normal message, no immediate repeats
{
  let r = 12345; const rg = () => (r = (r * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const recent = []; let ok2 = true, seen = new Set();
  for (let i = 0; i < 500; i++) { const id = Q.pickPraise({ streak: 1, first: false, recent }, rg); if (recent.slice(-2).includes(id)) ok2 = false; if (!Q.PRAISE_POOL.includes(id)) ok2 = false; seen.add(id); recent.push(id); }
  ok(ok2 && seen.size === Q.PRAISE_POOL.length, 'praise pool: never one of the last two, all 10 get used');
  ok(Q.PRAISE_POOL.length === 10, 'ten normal praise messages');
  ok(Q.pickPraise({ streak: 3, first: true, recent: [] }, rg) === 'three', 'three in a row');
  ok(Q.pickPraise({ streak: 5, first: true, recent: ['three'] }, rg) === 'five' && Q.pickPraise({ streak: 10, first: true, recent: [] }, rg) === 'five', 'five (and ten) in a row');
  ok(Q.pickPraise({ streak: 4, first: true, recent: [] }, () => 0.99) !== 'three' && Q.pickPraise({ streak: 4, first: true, recent: [] }, () => 0.99) !== 'five', 'no streak message at 4');
  ok(Q.pickPraise({ streak: 0, helped: true, recent: [] }, rg) === 'worked' && Q.pickPraise({ streak: 3, helped: true, recent: [] }, rg) === 'worked', 'after help: "you worked it out", never a streak');
  ok(Q.pickPraise({ streak: 1, first: true, recent: [] }, () => 0.1) === 'first' && Q.pickPraise({ streak: 1, first: true, recent: ['first'] }, () => 0.1) !== 'first', '"right the first time" sometimes, never twice running');
  let det = true; for (let i = 0; i < 50; i++) { const x = Q.pickPraise({ recent: ['c1', 'c2'] }, rg); if (x === 'c1' || x === 'c2') det = false; } ok(det, 'plain call (two-player) works');
}

console.log(fails ? `${fails} FAILED of ${n}` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
