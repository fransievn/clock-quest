/* explain.js - "Let us look at this together": the explanation that opens after three wrong tries on the same question
 * (Quest levels 1-4 and the games while they are played at those levels).
 *
 *   explainMistake({target, answer, type, style, onClose}) -> {close()}
 *      target   the right time (minutes 0..1439)      answer  the time the child set / the wrong choice (minutes)
 *      type     'set' | 'listen' | 'read' | 'match' | 'future'   (the question's type; set/listen are diagnosed hand by hand)
 *      onClose  called when the child presses "Try again" (the caller then lets them answer once more with the helpers on)
 *   Shows a modal: Tik + a speech bubble (1-2 short sentences chosen by Q.diagnose()), a demo clock and a "Try again" button.
 *   Demo: the clock starts where the child left it (or at the answer for reading questions), the wrong hand glows, a ghost hand shows
 *   the right place, the real hand glides there (jumps under less-motion), the number it points to lights up, then the time is
 *   spoken with voice.sayTime. Everything the voice says is also in the bubble, so it works with no recording or device voice.
 * Spoken lines (say.explain.*) have no placeholders so they can be recorded; the bubble texts (explain.*) carry the numbers.
 */
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import { createClock } from './clock.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { tikSvg } from './tik.js';
import { settings, uiLang } from './main.js';
import * as Q from './qlogic.js';

addStrings({
  'explain.swapped': { en: 'You mixed up the two hands. The short hand shows the hour. The long hand shows the minutes.', af: 'Jy het die twee wysers deurmekaar gekry. Die kort wyser wys die uur. Die lang wyser wys die minute.' },
  'explain.hourAhead': { en: 'The short hand moves slowly. It has not reached the {next} yet, so the hour is still {h}.', af: 'Die kort wyser beweeg stadig. Dit het die {next} nog nie bereik nie, so die uur is nog {h}.' },
  'explain.hourWrong': { en: 'The long hand is right. Now look at the short hand. The hour is {h}.', af: 'Die lang wyser is reg. Kyk nou na die kort wyser. Die uur is {h}.' },
  'explain.minuteWrong': { en: 'The short hand is right. Now look at the long hand. It shows the minutes.', af: 'Die kort wyser is reg. Kyk nou na die lang wyser. Dit wys die minute.' },
  'explain.both': { en: 'Let us fix both hands. The short hand shows the hour: {h}. The long hand shows the minutes.', af: 'Kom ons maak albei wysers reg. Die kort wyser wys die uur: {h}. Die lang wyser wys die minute.' },
  'explain.shape.oclock': { en: "For o'clock, the long hand points to the 12.", af: 'Vir heel uur wys die lang wyser na die 12.' },
  'explain.shape.half': { en: 'For half past, the long hand points to the 6.', af: 'Vir half-uur wys die lang wyser na die 6.' },
  'explain.shape.qpast': { en: 'For quarter past, the long hand points to the 3.', af: 'Vir kwart oor wys die lang wyser na die 3.' },
  'explain.shape.qto': { en: 'For quarter to, the long hand points to the 9.', af: 'Vir kwart voor wys die lang wyser na die 9.' },
  'explain.shape.fives': { en: 'Count in fives: the long hand points to the {n}.', af: 'Tel in vywe: die lang wyser wys na die {n}.' },
  'explain.read.on': { en: 'The short hand is on the {h}, so the hour is {h}.', af: 'Die kort wyser is op die {h}, so die uur is {h}.' },
  'explain.read.past': { en: 'The short hand is just past the {h}, so the hour is {h}.', af: 'Die kort wyser is net verby die {h}, so die uur is {h}.' },
  'explain.read.half': { en: 'The short hand is between the {h} and the {next}. It has not reached the {next}, so the hour is {h}.', af: 'Die kort wyser is tussen die {h} en die {next}. Dit het die {next} nog nie bereik nie, so die uur is {h}.' },
  'explain.read.to': { en: 'The short hand is nearly at the {next}, but it has not reached it, so the hour is {h}.', af: 'Die kort wyser is amper by die {next}, maar het dit nog nie bereik nie, so die uur is {h}.' },
  'explain.read.min': { en: 'The long hand is on the {n}. So the time is {time}.', af: 'Die lang wyser is op die {n}. So die tyd is {time}.' },
  'explain.final': { en: 'So the time is {time}.', af: 'So die tyd is {time}.' },
  'explain.try': { en: 'Try again', af: 'Probeer weer' },
  'say.explain.look': { en: 'Let us look at this together.', af: 'Kom ons kyk saam hiernaan.' },
  'say.explain.swapped': { en: 'You mixed up the two hands. The long hand shows the minutes.', af: 'Jy het die twee wysers deurmekaar gekry. Die lang wyser wys die minute.' },
  'say.explain.long': { en: 'Look at the long hand.', af: 'Kyk na die lang wyser.' },
  'say.explain.short': { en: 'Look at the short hand.', af: 'Kyk na die kort wyser.' },
  'say.explain.hour': { en: 'The short hand shows the hour.', af: 'Die kort wyser wys die uur.' },
  'say.explain.minutes': { en: 'The long hand shows the minutes.', af: 'Die lang wyser wys die minute.' },
  'say.explain.slow': { en: 'The short hand moves slowly. It is not at the next number yet.', af: 'Die kort wyser beweeg stadig. Dit is nog nie by die volgende getal nie.' },
  'say.explain.try': { en: 'Now you try.', af: 'Nou probeer jy.' },
});

const lessMotion = () => document.documentElement.classList.contains('less-motion') || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const SHAPE_KEY = { oclock: 'explain.shape.oclock', half: 'explain.shape.half', qpast: 'explain.shape.qpast', qto: 'explain.shape.qto' };
const hourSentence = (d) => (d.m === 0 ? 'explain.read.on' : d.m < 30 ? 'explain.read.past' : d.m === 30 ? 'explain.read.half' : 'explain.read.to');

/** the steps of the explanation for a diagnosis: [{key, vars, say, hl, hand, num}] (pure: no DOM; used by the browser test too) */
export function stepsFor(d, timeWords) {
  const v = { h: d.h, next: d.next, n: d.n, time: timeWords };
  const hourKinds = d.kind === 'hourWrong' || d.kind === 'hourAhead';
  const steps = [];
  if (d.kind === 'choice') {
    steps.push({ key: hourSentence(d), vars: v, say: 'say.explain.hour', hl: 'hour', num: { hr: d.h } });
    steps.push({ key: 'explain.read.min', vars: v, say: 'say.explain.minutes', hl: 'minute', num: { min: (d.n % 12) * 5 } });
  } else {
    const first = { swapped: 'explain.swapped', hourAhead: 'explain.hourAhead', hourWrong: 'explain.hourWrong', minuteWrong: 'explain.minuteWrong', both: 'explain.both' }[d.kind] || 'explain.both';
    const say1 = { swapped: 'say.explain.swapped', hourAhead: 'say.explain.slow', hourWrong: 'say.explain.short', minuteWrong: 'say.explain.long', both: 'say.explain.look' }[d.kind] || 'say.explain.look';
    steps.push({ key: first, vars: v, say: say1, hl: d.wrong || 'both', hand: false });
    if (hourKinds) steps.push({ key: hourSentence(d), vars: v, say: 'say.explain.hour', hl: 'hour', hand: true, num: { hr: d.h } });
    else steps.push({ key: SHAPE_KEY[d.shape] || 'explain.shape.fives', vars: v, say: 'say.explain.minutes', hl: d.kind === 'swapped' || d.kind === 'both' ? 'both' : 'minute', hand: true, num: { min: (d.n % 12) * 5 } });
  }
  steps.push({ key: 'explain.final', vars: v, hl: 'both', final: true });
  return steps;
}

export function explainMistake({ target, answer, type = 'set', style, onClose } = {}) {
  const d = Q.diagnose({ type, target }, answer), st = style || settings.get('style'), setKind = type === 'set' || type === 'listen';
  const words = voice.phraseText(uiLang(), st, target), steps = stepsFor(d, words);
  const box = document.createElement('div'); box.className = 'modal xp'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', t('say.explain.look'));
  box.innerHTML = `<div class="modal-card xp-card"><div class="f1-tikrow xp-row"><div class="f1-tik">${tikSvg({ mood: 'think' })}</div><div class="f1-bubble xp-bubble" aria-live="polite"><span class="xp-line"></span></div></div>
    <div class="xp-clock"></div><div class="xp-btns"><button type="button" class="btn btn-big xp-try" disabled></button></div></div>`;
  document.body.appendChild(box);
  const line = box.querySelector('.xp-line'), tryBtn = box.querySelector('.xp-try'); tryBtn.textContent = t('explain.try');
  const clock = createClock(box.querySelector('.xp-clock'), { view: settings.get('view'), scene: false, interactive: false });
  clock.setHelpers({ quarters: true, halves: true, slice: true, hourZone: true, fives: true, minuteNumbers: 'all', hourNumbers: 'all', handles: false });
  clock.setLabels({ quarters: [t('clock.q1'), t('clock.q2'), t('clock.q3'), t('clock.q4')], past: t('clock.past'), to: t('clock.to') });
  clock.setInteractive(false); if (clock.setSound) clock.setSound(false);
  clock.setTime(setKind ? answer : target, { silent: true });
  const timers = []; let closed = false, hlNum = [];
  const later = (fn, ms) => timers.push(setTimeout(() => { if (!closed) fn(); }, ms));
  const lightNumber = (num) => {
    hlNum.forEach((e) => e.classList.remove('xp-hl')); hlNum = [];
    if (!num) return;
    const sel = num.hr ? `.hn[data-hr="${num.hr}"]` : `.mn[data-min="${num.min}"]`;
    clock.el.querySelectorAll(sel).forEach((e) => { e.classList.add('xp-hl'); hlNum.push(e); });
  };
  const say = (key) => { voice.stop(); if (key) voice.sayKey(key); };
  const run = (k) => {
    const s = steps[k], bub = box.querySelector('.xp-bubble'); line.textContent = t(s.key, s.vars);
    bub.classList.remove('pulse-in'); void bub.offsetWidth; bub.classList.add('pulse-in');
    clock.highlight(s.hl || null); if (!s.final) lightNumber(s.num);
    if (setKind && s.hand) { clock.setGhost(target); clock.setTime(target, { animate: !lessMotion(), silent: true }); }
    if (s.final) {
      clock.setGhost(null); clock.setTime(target, { silent: true }); voice.stop();
      voice.sayTime(target, { style: st, onEnd: () => { if (!closed) voice.sayKey('say.explain.try'); } });
      later(() => { tryBtn.disabled = false; tryBtn.focus(); }, 600);
      return;
    }
    if (k === 0) { say('say.explain.look'); later(() => voice.sayKey(s.say), 1800); } else say(s.say);
    later(() => run(k + 1), k === 0 ? 5200 : 4500);
  };
  later(() => run(0), 400);
  const offUi = onUiLang(() => { if (!closed) { tryBtn.textContent = t('explain.try'); } });
  function close() { if (closed) return; closed = true; timers.forEach(clearTimeout); voice.stop(); offUi(); try { clock.destroy(); } catch (e) {} box.remove(); }
  tryBtn.addEventListener('click', () => { close(); if (onClose) onClose(); });
  applyDom(box);
  return { close, steps, diagnosis: d };
}
