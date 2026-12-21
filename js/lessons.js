/* lessons.js - Guided lessons with Tik. Registers screen 'lessons' (Home tile "Lessons").
 * Six lessons as data (LESSONS below): Meet the hands, O'clock, Half past, Quarter past and quarter to, Counting in fives, Every minute.
 * A lesson is 6-8 steps. A step = Tik's line (string key, shown in a speech bubble and spoken with voice.sayKey) plus optional
 *   time / sweep (move the hands, animated), glow ('hour'|'minute'), speakTime (the line, then the time spoken with voice.phrase
 *   wording and shown as words: lessons never spell out how a language says "half past"), count5, helpers (clock helper overrides),
 *   and an optional "your turn" task that must be done to go on:
 *     {type:'hand', which:'hour'|'minute'}              tap the short / long hand
 *     {type:'set', start, target, snap, lockMinute}     set the clock to a time
 *     {type:'choose', target, lvl, style}               pick one of three answers (words, or digits when style 'digital')
 * Progress: store key 'lessons.done' = {lessonId: timestamp}. Finishing a lesson the first time gives 2 stars (awardStars).
 * Strings: les.* (screen text) and say.lesson.* (sentences Tik speaks; recorded later). Uses voice.* for all speech.
 */
import * as praise from './praise.js';
import { registerScreen, go, store, settings, makeHeader } from './main.js';
import { createClock } from './clock.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import { tikSvg } from './tik.js';
import * as Q from './qlogic.js';
import { awardStars, confetti } from './rewards.js';
import { clockLabels, wordsHtml, wordsText, fmtDig, sweep, shuffle, iconSvg, lessMotion } from './f1util.js';

addStrings({
  'les.pick': { en: 'Pick a lesson!', af: "Kies 'n les!" },
  'les.n': { en: 'Lesson {n}', af: 'Les {n}' },
  'les.finished': { en: 'Finished', af: 'Klaar' },
  'les.hands': { en: 'Meet the hands', af: 'Ontmoet die wysers' },
  'les.oclock': { en: "O'clock", af: 'Op die uur' },
  'les.half': { en: 'Half past', af: 'Halfuur' },
  'les.quarters': { en: 'Quarter past and quarter to', af: 'Kwart oor en kwart voor' },
  'les.fives': { en: 'Counting in fives', af: 'Tel in vywe' },
  'les.every': { en: 'Every minute', af: 'Elke minuut' },
  'les.next': { en: 'Next', af: 'Volgende' },
  'les.finish': { en: 'Finish', af: 'Klaar' },
  'les.replay': { en: 'Hear it again', af: 'Hoor weer' },
  'les.step': { en: 'Step {n} of {total}', af: 'Stap {n} van {total}' },
  'les.yourturn': { en: 'Your turn!', af: 'Jou beurt!' },
  'les.hand.short': { en: 'Short hand', af: 'Kort wyser' },
  'les.hand.long': { en: 'Long hand', af: 'Lang wyser' },
  'les.fb.good': { en: 'Yes! Well done.', af: 'Ja! Mooi so.' },
  'les.fb.try': { en: 'Not yet. Try again!', af: 'Nog nie. Probeer weer!' },
  'les.fb.swapped': { en: 'Careful: the short hand shows the hour and the long hand shows the minutes.', af: 'Pasop: die kort wyser wys die uur en die lang wyser wys die minute.' },
  'les.fb.show': { en: 'Move the hands to the faint hands.', af: 'Skuif die wysers na die ligte wysers.' },
  'les.complete': { en: 'Lesson complete!', af: 'Les voltooi!' },
  'les.stars': { en: 'You won {n} stars!', af: 'Jy het {n} sterre gewen!' },
  'les.menu': { en: 'All lessons', af: 'Alle lesse' },
  'les.again': { en: 'Do it again', af: 'Doen dit weer' },
  'les.nextlesson': { en: 'Next lesson', af: 'Volgende les' },
  'say.lesson.hands1': { en: 'This is a clock. It has two hands.', af: "Dit is 'n horlosie. Dit het twee wysers." },
  'say.lesson.hands4': { en: 'Watch! When the long hand goes all the way round, the short hand moves to the next number.', af: 'Kyk! As die lang wyser heeltemal rond gaan, skuif die kort wyser na die volgende getal.' },
  'say.lesson.tapShort': { en: 'Tap the short hand.', af: 'Tik op die kort wyser.' },
  'say.lesson.tapLong': { en: 'Tap the long hand.', af: 'Tik op die lang wyser.' },
  'say.lesson.hands7': { en: 'Well done! The short hand shows the hour. The long hand shows the minutes.', af: 'Mooi so! Die kort wyser wys die uur. Die lang wyser wys die minute.' },
  'say.lesson.oc1': { en: 'The long hand points straight up, to the 12. Listen to the time.', af: 'Die lang wyser wys reguit op, na die 12. Luister hoe laat dit is.' },
  'say.lesson.oc2': { en: 'The long hand is still on the 12. The short hand moves to the 7.', af: 'Die lang wyser is nog op die 12. Die kort wyser skuif na die 7.' },
  'say.lesson.another': { en: 'Here is another one.', af: 'Hier is nog een.' },
  'say.lesson.oc6': { en: 'Wonderful! When the long hand is on the 12, the short hand tells the hour.', af: 'Wonderlik! As die lang wyser op die 12 is, wys die kort wyser die uur.' },
  'say.lesson.half1': { en: 'The long hand goes half way round the clock.', af: 'Die lang wyser gaan halfpad om die horlosie.' },
  'say.lesson.half2': { en: 'Now it points to the 6. That is 30 minutes.', af: 'Nou wys dit na die 6. Dit is 30 minute.' },
  'say.lesson.listen': { en: 'Listen to how we say this time.', af: 'Luister hoe ons hierdie tyd sê.' },
  'say.lesson.half4': { en: 'Look at the short hand. It is half way between two numbers.', af: 'Kyk na die kort wyser. Dit is halfpad tussen twee getalle.' },
  'say.lesson.half8': { en: 'Super! Half an hour is 30 minutes.', af: "Wonderlik! 'n Halfuur is 30 minute." },
  'say.lesson.q1': { en: 'A quarter of an hour is 15 minutes. The long hand goes a quarter of the way round.', af: "'n Kwartier is 15 minute. Die lang wyser gaan 'n kwart van die pad om." },
  'say.lesson.q3': { en: 'Now the long hand goes three quarters of the way round.', af: 'Nou gaan die lang wyser drie kwart van die pad om.' },
  'say.lesson.q8': { en: 'Fantastic! Now you know the quarters.', af: 'Fantasties! Nou ken jy die kwarte.' },
  'say.lesson.f1': { en: 'Every number on the clock means five more minutes.', af: 'Elke getal op die horlosie beteken vyf minute meer.' },
  'say.lesson.f3': { en: 'The long hand points to the 4. Count in fives: 5, 10, 15, 20.', af: 'Die lang wyser wys na die 4. Tel in vywe: 5, 10, 15, 20.' },
  'say.lesson.f7': { en: 'Well done! Counting in fives is quick.', af: 'Mooi so! Dit is vinnig om in vywe te tel.' },
  'say.lesson.e1': { en: 'Between two numbers there are little marks. Each mark is one minute.', af: 'Tussen twee getalle is daar klein merkies. Elke merkie is een minuut.' },
  'say.lesson.e2': { en: 'The long hand passes three little marks. That is three minutes.', af: 'Die lang wyser gaan verby drie klein merkies. Dit is drie minute.' },
  'say.lesson.e3': { en: 'First count in fives. Then count the little marks.', af: 'Tel eers in vywe. Tel dan die klein merkies.' },
  'say.lesson.e8': { en: 'Brilliant! You can read every minute.', af: 'Briljant! Jy kan elke minuut lees.' },
});

const T = (h, m = 0) => h * 60 + m;
const BASE = { quarters: true, halves: false, slice: false, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all', handles: true };
export const LESSONS = [
  { id: 'hands', title: 'les.hands', steps: [
    { say: 'say.lesson.hands1', time: T(3) },
    { say: 'say.short_hand', glow: 'hour' },
    { say: 'say.long_hand', glow: 'minute' },
    { say: 'say.lesson.hands4', sweep: T(4), ms: 2800 },
    { say: 'say.lesson.tapShort', task: { type: 'hand', which: 'hour' } },
    { say: 'say.lesson.tapLong', task: { type: 'hand', which: 'minute' } },
    { say: 'say.lesson.hands7', glow: 'both' },
  ] },
  { id: 'oclock', title: 'les.oclock', steps: [
    { say: 'say.lesson.oc1', time: T(3), glow: 'minute', speakTime: true },
    { say: 'say.lesson.oc2', sweep: T(7), ms: 2200, speakTime: true },
    { say: 'say.lesson.another', time: T(11), glow: 'hour', speakTime: true },
    { task: { type: 'set', start: T(2), target: T(5), snap: 60, lockMinute: true } },
    { task: { type: 'set', start: T(6), target: T(9), snap: 60, lockMinute: true } },
    { say: 'say.lesson.oc6', glow: 'both' },
  ] },
  { id: 'half', title: 'les.half', steps: [
    { say: 'say.lesson.half1', time: T(3), sweep: T(3, 30), ms: 2600, glow: 'minute' },
    { say: 'say.lesson.half2', glow: 'minute' },
    { say: 'say.lesson.listen', glow: null, speakTime: true },
    { say: 'say.lesson.half4', glow: 'hour' },
    { say: 'say.lesson.another', time: T(8, 30), glow: null, speakTime: true },
    { task: { type: 'choose', target: T(4, 30), lvl: 2 } },
    { task: { type: 'set', start: T(1), target: T(6, 30), snap: 30 } },
    { say: 'say.lesson.half8', glow: 'both' },
  ] },
  { id: 'quarters', title: 'les.quarters', steps: [
    { say: 'say.lesson.q1', time: T(3), sweep: T(3, 15), ms: 2200, glow: 'minute' },
    { say: 'say.lesson.listen', glow: null, speakTime: true },
    { say: 'say.lesson.q3', sweep: T(3, 45), ms: 2800, glow: 'minute' },
    { say: 'say.lesson.listen', glow: null, speakTime: true },
    { task: { type: 'choose', target: T(6, 15), lvl: 3 } },
    { task: { type: 'set', start: T(12), target: T(2, 45), snap: 15 } },
    { task: { type: 'set', start: T(5), target: T(10, 15), snap: 15 } },
    { say: 'say.lesson.q8', glow: 'both' },
  ] },
  { id: 'fives', title: 'les.fives', helpers: { fives: true }, steps: [
    { say: 'say.lesson.f1', time: T(12), glow: 'minute' },
    { say: 'say.count5', count5: true },
    { say: 'say.lesson.f3', time: T(12, 20), glow: 'minute' },
    { task: { type: 'choose', target: T(7, 35), lvl: 4, style: 'digital' } },
    { task: { type: 'set', start: T(1), target: T(4, 20), snap: 5 } },
    { task: { type: 'set', start: T(3), target: T(9, 50), snap: 5 } },
    { say: 'say.lesson.f7', glow: 'both' },
  ] },
  { id: 'every', title: 'les.every', helpers: { quarters: false }, steps: [
    { say: 'say.lesson.e1', time: T(12), glow: 'minute' },
    { say: 'say.lesson.e2', sweep: T(12, 3), ms: 1800, glow: 'minute', tickEvery: 1 },
    { say: 'say.lesson.e3', time: T(6, 23), glow: 'minute' },
    { say: 'say.lesson.listen', glow: null, speakTime: true },
    { task: { type: 'choose', target: T(8, 12), lvl: 5, style: 'digital' } },
    { task: { type: 'set', start: T(2), target: T(5, 37), snap: 1 } },
    { task: { type: 'set', start: T(9), target: T(3, 52), snap: 1 } },
    { say: 'say.lesson.e8', glow: 'both' },
  ] },
];

// work out, for every step, the time the clock shows when the step starts (from) and when it is settled (cur)
function plan(lesson) {
  let cur = T(12);
  return lesson.steps.map((s) => {
    const o = Object.assign({}, s);
    if (o.task && o.task.type === 'set') { o.from = o.cur = o.task.start; cur = o.task.start; }
    else if (o.task && o.task.type === 'choose') { o.from = o.cur = o.task.target; cur = o.cur; }
    else {
      if (o.time !== undefined) cur = o.time;
      o.from = cur; if (o.sweep !== undefined) cur = o.sweep; o.cur = cur;
    }
    if (o.count5) { o.from = T(12); o.cur = T(12); cur = T(12); }
    o.key = o.task ? (o.task.type === 'set' ? 'say.setclock' : o.task.type === 'choose' ? 'say.whattime' : o.say) : o.say;
    return o;
  });
}

registerScreen('lessons', {
  mount(el) {
    const self = this;
    let view = 'menu', lesson = null, steps = [], idx = 0, task = null, clock = null, sw = null, alive = true, offs = [], timers = [], choiceState = [], feedTimer = 0;
    el.classList.add('f1');
    el.appendChild(makeHeader({ titleKey: 'home.lessons', onBack: () => { if (view === 'menu') go('home'); else toMenu(); } }));
    const main = document.createElement('main'); main.className = 'f1-body f1-lessons'; el.appendChild(main);
    const $ = (s) => main.querySelector(s);
    const doneMap = () => store.get('lessons.done', {});
    const later = (fn, ms) => { const id = setTimeout(() => { if (alive) fn(); }, ms); timers.push(id); return id; };

    function teardown() {
      timers.forEach(clearTimeout); timers = []; clearTimeout(feedTimer); if (sw) { sw.cancel(); sw = null; } voice.stop();
      offs.forEach((f) => f()); offs = []; if (clock) { clock.destroy(); clock = null; }
    }
    function toMenu() { teardown(); menu(); }

    // ================= MENU =================
    function menu() {
      view = 'menu'; main.className = 'f1-body f1-lessons f1-lmenu';
      const done = doneMap(), nextId = (LESSONS.find((l) => !done[l.id]) || {}).id;
      main.innerHTML = `<div class="f1-menuhead"><div class="f1-tik">${tikSvg({ mood: 'happy' })}</div><div class="f1-bubble card"><span data-i18n="les.pick"></span></div></div>
        <div class="f1-lgrid">${LESSONS.map((l, i) => `<button type="button" class="btn card f1-lcard${done[l.id] ? ' is-done' : ''}${l.id === nextId ? ' is-next' : ''}" data-id="${l.id}">
          <span class="f1-lnum">${i + 1}</span><span class="f1-ltitle" data-i18n="${l.title}"></span>
          <span class="f1-ltick" ${done[l.id] ? '' : 'hidden'} role="img" data-i18n-aria="les.finished">${iconSvg('check')}</span></button>`).join('')}</div>`;
      main.querySelectorAll('.f1-lcard').forEach((b) => b.addEventListener('click', () => open(b.dataset.id)));
      applyDom(main);
    }

    // ================= LESSON =================
    function open(id, at = 0) {
      lesson = LESSONS.find((l) => l.id === id); steps = plan(lesson); view = 'lesson';
      main.className = 'f1-body f1-lessons f1-lplay';
      main.innerHTML = `<section class="f1-stage"><div class="f1-clockbox"><div class="f1-clockslot"></div></div></section>
        <section class="f1-panel">
          <div class="f1-tikrow"><div class="f1-tik"></div><div class="f1-bubble card"><span class="f1-tag" hidden data-i18n="les.yourturn"></span><span class="f1-line" aria-live="polite"></span></div></div>
          <div class="f1-words plaque" hidden></div>
          <div class="f1-choices" hidden></div>
          <div class="f1-feed" aria-live="polite"></div>
          <div class="f1-dots" role="progressbar"></div>
          <div class="f1-nav">
            <button type="button" class="btn f1-back" data-i18n-aria="nav.back" data-i18n-title="nav.back">${iconSvg('back')}</button>
            <button type="button" class="btn f1-replay" data-i18n-aria="les.replay" data-i18n-title="les.replay">${iconSvg('speaker')}</button>
            <button type="button" class="btn primary f1-next"><span class="f1-nl"></span>${iconSvg('next')}</button>
          </div></section>`;
      clock = createClock($('.f1-clockslot'), { view: settings.get('view') });
      clockLabels(clock);
      offs.push(clock.on('settle', onSettle));
      clock.el.addEventListener('pointerdown', onClockDown, true); offs.push(() => clock && clock.el.removeEventListener('pointerdown', onClockDown, true));
      $('.f1-back').addEventListener('click', () => { if (idx > 0) show(idx - 1, 'back'); else toMenu(); });
      $('.f1-replay').addEventListener('click', () => speak());
      $('.f1-next').addEventListener('click', next);
      offs.push(onUiLang(() => { if (view === 'lesson' && steps[idx] && $('.f1-dots')) { clockLabels(clock); renderText(); renderDots(); applyDom(main); } }));
      show(at);
    }
    function setMood(mood, hop) { const tk = $('.f1-tik'); if (!tk) return; tk.innerHTML = tikSvg({ mood }); const s = tk.querySelector('.tik'); if (hop && s && !lessMotion()) { s.classList.add('hop'); } }

    function show(i, dir) {
      timers.forEach(clearTimeout); timers = []; clearTimeout(feedTimer); if (sw) { sw.cancel(); sw = null; } voice.stop(); voice.clearLit($('.f1-words'));
      idx = i; const s = steps[i]; task = s.task ? { done: false, misses: 0, right: -1 } : null; choiceState = [];
      if (s.task && s.task.type === 'choose') { task.opts = chooseOptions(s.task); }
      // clock set-up
      const hp = Object.assign({}, BASE, lesson.helpers || {}, s.helpers || {});
      clock.setHelpers(hp); clock.setGhost(null); clock.highlight(s.glow || null);
      const tk = s.task;
      const interactive = !!tk && (tk.type === 'hand' || tk.type === 'set');
      clock.setSnap(tk && tk.snap ? tk.snap : 1); clock.setLocked({ minute: !!(tk && tk.lockMinute) }); clock.setInteractive(interactive);
      setMood(tk ? 'think' : 'happy');
      renderText(); renderDots(); setFeed('');
      const start = (dir === 'back' || s.sweep === undefined) ? s.cur : s.from;
      clock.setTime(start, { silent: true });
      if (s.sweep !== undefined && dir !== 'back') {
        sw = sweep(clock, s.from, s.sweep, s.ms || 2400, { tickEvery: s.tickEvery || 5, onTick: (v, end) => { if (!end) sfx.tick(); } });
        sw.done.then(() => { sw = null; if (alive && steps[idx] === s) clock.highlight(s.glow || null); });
      }
      if (dir !== 'back') later(() => speak(), 350);
      applyDom(main);
    }

    function chooseOptions(tk) {
      const L = Q.LEVELS[(tk.lvl || 3) - 1], wrong = Q.makeDistractors(tk.target, 2, L, Math.random).map((w) => w.total);
      const all = shuffle([tk.target, ...wrong]); task.right = all.indexOf(tk.target); return all;
    }
    const optLabel = (tk, total) => (tk.style === 'digital' ? fmtDig(total) : wordsText(total, 'clock'));

    function renderDots() {
      $('.f1-dots').innerHTML = steps.map((_, k) => `<i class="${k < idx ? 'done' : ''}${k === idx ? ' now' : ''}"></i>`).join('');
      $('.f1-dots').setAttribute('aria-label', t('les.step', { n: idx + 1, total: steps.length }));
      $('.f1-dots').setAttribute('aria-valuenow', idx + 1); $('.f1-dots').setAttribute('aria-valuemax', steps.length);
      const last = idx === steps.length - 1, nl = $('.f1-next .f1-nl'); nl.textContent = t(last ? 'les.finish' : 'les.next');
      syncNext();
    }
    function syncNext() { const nx = $('.f1-next'), s = steps[idx]; if (!nx) return; const lock = !!(s.task && task && !task.done); nx.disabled = lock; nx.classList.toggle('pulse', !lock && !!s.task); }
    function setFeed(text, kind = '') { const f = $('.f1-feed'); if (!f) return; f.textContent = text || ''; f.className = 'f1-feed ' + kind; }

    // bubble, words line, answer buttons - everything that depends on the language
    function renderText() {
      const s = steps[idx]; if (!s) return; const tk = s.task;
      $('.f1-line').textContent = t(s.key);
      $('.f1-tag').hidden = !tk;
      const wordsEl = $('.f1-words'); let w = '';
      if (s.count5) w = '<div class="wline" dir="ltr">' + Array.from({ length: 11 }, (_, k) => `<span class="w r-minute five" data-k="${k + 1}">${(k + 1) * 5}</span>`).join(' ') + '</div>';
      else if (tk && tk.type === 'set') w = wordsHtml(tk.target, 'clock');
      else if (tk && tk.type === 'choose') w = task && task.done ? wordsHtml(tk.target, 'clock') : '';
      else if (s.speakTime) w = wordsHtml(s.cur, 'clock');
      wordsEl.innerHTML = w; wordsEl.hidden = !w; wordsEl.classList.toggle('counting', !!s.count5);
      const box = $('.f1-choices'); box.hidden = true; box.innerHTML = '';
      if (tk && tk.type === 'hand') {
        box.hidden = false; box.className = 'f1-choices f1-two';
        box.innerHTML = `<button type="button" class="btn f1-choice f1-hbtn" data-w="hour"><i class="f1-dot f1-dot-h"></i>${t('les.hand.short')}</button><button type="button" class="btn f1-choice f1-hbtn" data-w="minute"><i class="f1-dot f1-dot-m"></i>${t('les.hand.long')}</button>`;
        box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => onHandPick(b.dataset.w, b)));
        if (task && task.done) box.querySelectorAll('button').forEach((b) => { b.disabled = true; if (b.dataset.w === tk.which) b.classList.add('right'); });
      } else if (tk && tk.type === 'choose') {
        box.hidden = false; box.className = 'f1-choices f1-three' + (tk.style === 'digital' ? ' f1-num' : '');
        box.innerHTML = task.opts.map((o, k) => `<button type="button" class="btn f1-choice" data-k="${k}">${optLabel(tk, o)}</button>`).join('');
        box.querySelectorAll('button').forEach((b) => { const k = +b.dataset.k; if (choiceState[k]) { b.disabled = true; b.classList.add(choiceState[k]); } if (task.done) b.disabled = true; b.addEventListener('click', () => onChoose(k)); });
      }
    }

    // ---- speaking
    function onPart(i, role, info) { voice.lightWords($('.f1-words'), i, role, info); if (clock) clock.highlight(role); }
    function speak() {
      const s = steps[idx]; if (!s) return; voice.stop(); voice.clearLit($('.f1-words'));
      if (s.count5) return runCount(s);
      const tk = s.task;
      if (tk && tk.type === 'set') voice.say([{ key: s.key }, { time: tk.target, style: 'clock' }], { onPart, onEnd: () => clock && !task.done && clock.highlight(null) });
      else if (s.speakTime) voice.say([{ key: s.key }, { time: s.cur, style: 'clock' }], { onPart, onEnd: () => later(() => clock && clock.highlight(s.glow || null), 500) });
      else voice.sayKey(s.key);
    }
    function runCount(s) {
      const base = Math.floor(s.cur / 60) * 60, box = $('.f1-words');
      clock.setTime(base, { silent: true });
      voice.sayCount5({ onPart: (i) => {
        if (!alive || steps[idx] !== s) return;
        box.querySelectorAll('.five').forEach((x, k) => { x.classList.toggle('done', k + 1 < i); x.classList.toggle('now', k + 1 === i); });
        if (i >= 1) { clock.setTime(base + i * 5, { silent: true }); sfx.tock(); clock.highlight('minute'); }
      }, onEnd: () => { if (clock) clock.highlight(null); } });
    }

    // ---- tasks
    const praiseKey = () => praise.give({ first: task.misses === 0 }, { speak: false });
    function good(parts) {
      task.done = true; sfx.correct(1); setMood('wow', true); const pr = praiseKey(); setFeed(pr.text, 'good'); renderText(); syncNext();
      if (clock) { clock.setInteractive(false); clock.highlight('both'); later(() => clock && clock.highlight(null), 1400); }
      if (parts) voice.say(parts.map((p) => (p.key === '@praise' ? { key: pr.key } : p))); else voice.sayKey(pr.key);
    }
    function bad(msgKey, say) {
      task.misses++; sfx.wrong(); setFeed(t(msgKey || 'les.fb.try'), 'bad');
      const tk = $('.f1-tik'); if (tk) { tk.classList.remove('f1-tilt'); void tk.offsetWidth; tk.classList.add('f1-tilt'); }
      voice.sayKey(say || (task.misses % 2 ? 'say.try1' : 'say.try2'));
    }
    function onClockDown(ev) {
      const s = steps[idx], tk = s && s.task; if (!tk || tk.type !== 'hand' || task.done) return;
      const hit = ev.target.closest && ev.target.closest('.hand, .hk'); if (!hit || hit.classList.contains('ghost')) return;
      const which = hit.classList.contains('hour-hand') || hit.classList.contains('hk-h') ? 'hour' : 'minute';
      onHandPick(which);
    }
    function onHandPick(which, btn) {
      const tk = steps[idx].task; if (!tk || tk.type !== 'hand' || task.done) return;
      if (which === tk.which) { if (btn) btn.classList.add('right'); good(); }
      else { if (btn) { btn.disabled = true; btn.classList.add('wrong'); } bad('les.fb.try', task.misses === 0 ? (which === 'hour' ? 'say.hint_minute' : 'say.hint_hour') : null); clock.highlight(tk.which); later(() => clock && clock.highlight(null), 1500); }
    }
    function onChoose(k) {
      const s = steps[idx]; if (!s.task || s.task.type !== 'choose' || task.done) return;
      const btn = $('.f1-choices').children[k];
      if (k === task.right) { choiceState[k] = 'right'; btn.classList.add('right'); $('.f1-choices').querySelectorAll('button').forEach((b) => { b.disabled = true; }); good([{ key: '@praise' }, { time: s.task.target, style: 'clock' }]); }
      else { choiceState[k] = 'wrong'; btn.disabled = true; btn.classList.add('wrong'); bad('les.fb.try'); }
    }
    function onSettle() {
      const s = steps[idx], tk = s && s.task; if (!tk || task.done) return;
      if (tk.type === 'hand') { if (clock.getTime() !== s.cur) clock.setTime(s.cur, { silent: true }); return; }
      if (tk.type !== 'set') return;
      const cls = Q.classifySet(clock.getTime(), tk.target);
      if (cls === 'correct') { clock.setGhost(null); return good(); }
      bad(cls === 'swapped' ? 'les.fb.swapped' : 'les.fb.try');
      if (task.misses >= 3) { clock.setGhost(tk.target); setFeed(t('les.fb.show'), 'hint'); voice.sayKey('say.showme'); }
    }

    function next() {
      const s = steps[idx]; if (s.task && !task.done) return;
      if (idx < steps.length - 1) return show(idx + 1);
      complete();
    }

    // ---- the end of a lesson
    function complete() {
      timers.forEach(clearTimeout); timers = []; voice.stop(); if (sw) { sw.cancel(); sw = null; }
      const done = doneMap(), first = !done[lesson.id];
      if (first) { store.update('lessons.done', (v) => Object.assign({}, v || {}, { [lesson.id]: Date.now() })); awardStars(2); }
      const li = LESSONS.indexOf(lesson), nxt = LESSONS[li + 1];
      const panel = $('.f1-panel');
      panel.innerHTML = `<div class="f1-tikrow f1-complete"><div class="f1-tik">${tikSvg({ mood: 'wow', cls: 'hop' })}</div><div class="f1-bubble card"><b data-i18n="les.complete"></b>${first ? `<span class="f1-won">${t('les.stars', { n: 2 })} ★★</span>` : ''}</div></div>
        <div class="f1-nav f1-endnav"><button type="button" class="btn f1-menu" data-i18n="les.menu"></button><button type="button" class="btn f1-again" data-i18n="les.again"></button>${nxt ? '<button type="button" class="btn primary f1-nextl" data-i18n="les.nextlesson"></button>' : ''}</div>`;
      applyDom(panel); sfx.fanfare(); if (!lessMotion()) confetti(main, 70); voice.sayKey('say.levelup');
      if (clock) { clock.setInteractive(false); clock.setGhost(null); clock.highlight('both'); }
      panel.querySelector('.f1-menu').addEventListener('click', toMenu);
      panel.querySelector('.f1-again').addEventListener('click', () => { const id = lesson.id; teardown(); open(id); });
      const nl = panel.querySelector('.f1-nextl'); if (nl) nl.addEventListener('click', () => { const id = nxt.id; teardown(); open(id); });
    }

    const offUi = onUiLang(() => { if (view === 'menu') menu(); });
    self._cleanup = () => { alive = false; teardown(); offUi(); };
    menu();
  },
  unmount() { if (this._cleanup) this._cleanup(); },
});
