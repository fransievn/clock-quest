/* howlong.js - "How long until...?" (a Games card). Registers screen 'howlong'; the Games menu opens it with go('howlong').
 * The clock shows a start time, the question names a later time, four answer buttons. A round is 8 questions:
 *   1-3  the target is in the same hour, steps of 5 minutes
 *   4-6  the target is in the next hour (crossing the hour), steps of 5 minutes (the first one lands exactly on an o'clock)
 *   7-8  any minute, up to 90 minutes ("1 hour 20 minutes")
 * On an answer the minute hand sweeps from the start to the target while a counter counts the minutes (jumps when less motion is on).
 * Score = answers right. Stars: 7+ -> 3, 5+ -> 2, 3+ -> 1 (awardStars). Best score: store 'games.howlong' = {best, last, plays}.
 * Exports (for tests): makeRound(i, rng) -> {i, start, d, target, choices:[minutes], right}, durationLabel(n).
 * Strings: hl.*, say.howlong.q (Tik asks it, then the target time is spoken with voice.phrase).
 */
import { registerScreen, go, settings, store, makeHeader } from './main.js';
import { createClock } from './clock.js';
import { voice } from './voice.js';
import * as praise from './praise.js';
import { sfx } from './sfx.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import * as Q from './qlogic.js';
import { awardStars, awardSticker, confetti } from './rewards.js';
import { clockLabels, wordsHtml, fmtDig, sweep, iconSvg, lessMotion } from './f1util.js';

addStrings({
  'say.howlong.q': { en: 'How long until', af: 'Hoe lank tot' },
  'hl.round': { en: 'Question {n} of {total}', af: 'Vraag {n} van {total}' },
  'hl.score': { en: 'Score: {n}', af: 'Punte: {n}' },
  'hl.min': { en: '{n} minutes', af: '{n} minute' },
  'hl.min1': { en: '1 minute', af: '1 minuut' },
  'hl.h1': { en: '1 hour', af: '1 uur' },
  'hl.hm': { en: '1 hour {m} minutes', af: '1 uur {m} minute' },
  'hl.hm1': { en: '1 hour 1 minute', af: '1 uur 1 minuut' },
  'hl.right': { en: 'Yes! {d}', af: 'Ja! {d}' },
  'hl.wrong': { en: 'It is {d}.', af: 'Dit is {d}.' },
  'hl.next': { en: 'Next', af: 'Volgende' },
  'hl.finish': { en: 'See my score', af: 'Wys my punte' },
  'hl.result': { en: '{n} of {total} right', af: '{n} van {total} reg' },
  'hl.stars': { en: '{n} stars won', af: '{n} sterre gewen' },
  'hl.nostars': { en: 'Good try! Play again to win stars.', af: 'Goeie poging! Speel weer om sterre te wen.' },
  'hl.again': { en: 'Play again', af: 'Speel weer' },
  'hl.games': { en: 'Games', af: 'Speletjies' },
  'hl.record': { en: 'A new best score!', af: "'n Nuwe beste telling!" },
});

const ROUNDS = 8;
export function durationLabel(n) {
  if (n < 60) return n === 1 ? t('hl.min1') : t('hl.min', { n });
  if (n === 60) return t('hl.h1');
  const m = n - 60; return m === 1 ? t('hl.hm1') : t('hl.hm', { m });
}

export const makeRound = (i, rng) => Q.makeHowLong(i, rng);

registerScreen('howlong', {
  mount(el) {
    const self = this; let alive = true, clock = null, sw = null, R = null, offs = [], timers = [];
    el.classList.add('f1');
    el.appendChild(makeHeader({ titleKey: 'g.howlong', backTo: 'games', onBack: () => go('games') }));
    const main = document.createElement('main'); main.className = 'f1-body f1-howlong'; el.appendChild(main);
    const $ = (s) => main.querySelector(s);
    const later = (fn, ms) => { const id = setTimeout(() => { if (alive) fn(); }, ms); timers.push(id); return id; };
    const stopAll = () => { timers.forEach(clearTimeout); timers = []; if (sw) { sw.cancel(); sw = null; } voice.stop(); };

    function startGame() {
      stopAll(); if (clock) { clock.destroy(); clock = null; } offs.forEach((f) => f()); offs = [];
      R = { n: 0, score: 0, q: null, answered: false };
      main.className = 'f1-body f1-howlong';
      main.innerHTML = `<section class="f1-stage"><div class="f1-clockbox"><div class="f1-clockslot"></div></div></section>
        <section class="f1-panel">
          <div class="f1-bar"><span class="f1-rn"></span><span class="f1-sc"></span></div>
          <div class="f1-ask plaque">
            <div class="f1-asktop"><span class="f1-asklabel" data-i18n="say.howlong.q"></span><button type="button" class="btn f1-replay" data-i18n-aria="les.replay" data-i18n-title="les.replay">${iconSvg('speaker')}</button></div>
            <div class="f1-bigdig" dir="ltr"></div><div class="f1-askwords"></div>
          </div>
          <div class="f1-choices f1-four"></div>
          <div class="f1-feed f1-count" aria-live="polite"></div>
          <div class="f1-nav"><button type="button" class="btn primary f1-next" hidden><span class="f1-nl"></span>${iconSvg('next')}</button></div>
        </section>`;
      clock = createClock($('.f1-clockslot'), { view: settings.get('view') });
      clockLabels(clock); clock.setInteractive(false); clock.setHelpers({ handles: false, quarters: true, halves: false, slice: false, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all' });
      $('.f1-replay').addEventListener('click', speakQ); $('.f1-next').addEventListener('click', nextRound);
      offs.push(onUiLang(() => { if (R && R.q) { clockLabels(clock); renderQ(); applyDom(main); } }));
      applyDom(main); nextRound();
    }

    function nextRound() {
      stopAll();
      if (R.n >= ROUNDS) return finish();
      const q = makeRound(R.n, Math.random); R.q = q; R.answered = false; R.n++;
      clock.setTime(q.start, { silent: true }); clock.highlight(null);
      $('.f1-next').hidden = true; setFeed('', '');
      renderQ(); later(speakQ, 300);
    }
    function setFeed(text, kind) { const f = $('.f1-feed'); f.textContent = text; f.className = 'f1-feed f1-count ' + (kind || ''); }
    function renderQ() {
      const q = R.q; if (!q) return;
      $('.f1-rn').textContent = t('hl.round', { n: R.n, total: ROUNDS }); $('.f1-sc').textContent = t('hl.score', { n: R.score });
      $('.f1-bigdig').textContent = fmtDig(q.target); $('.f1-askwords').innerHTML = wordsHtml(q.target);
      const box = $('.f1-choices'), keep = Array.from(box.children).map((b) => b.className);
      box.innerHTML = q.choices.map((c, k) => `<button type="button" class="btn f1-choice f1-opt" data-k="${k}">${durationLabel(c)}</button>`).join('');
      box.querySelectorAll('button').forEach((b, k) => { if (keep[k] && R.answered) { b.className = keep[k]; } b.disabled = R.answered; b.addEventListener('click', () => answer(k)); });
      $('.f1-next .f1-nl').textContent = t(R.n >= ROUNDS ? 'hl.finish' : 'hl.next');
    }
    function speakQ() { if (R && R.q) voice.say([{ key: 'say.howlong.q' }, { time: R.q.target }], { onPart: (i, role, info) => voice.lightWords($('.f1-askwords'), i, role, info) }); }

    function answer(k) {
      const q = R.q; if (R.answered) return; R.answered = true; voice.stop();
      const boxes = Array.from($('.f1-choices').children); boxes.forEach((b) => { b.disabled = true; });
      const ok = k === q.right; if (ok) R.score++;
      const span = q.d, ms = Math.min(3400, 1300 + span * 28);
      sw = sweep(clock, q.start, q.start + span, ms, { onTick: (v, end) => { const n = Math.max(0, Math.round(v - q.start)); setFeed(end ? '' : (n === 1 ? t('hl.min1') : t('hl.min', { n })), 'counting'); if (!end && n % 5 === 0) sfx.tick(); } });
      sw.done.then(() => {
        sw = null; if (!alive) return;
        boxes[q.right].classList.add('right'); if (!ok) boxes[k].classList.add('wrong');
        clock.highlight('minute'); later(() => clock && clock.highlight(null), 1200);
        const pr = ok ? praise.give({ first: true, streak: R.run = (R.run || 0) + 1 }, { speak: false }) : (R.run = 0, null);
        setFeed(t(ok ? 'hl.right' : 'hl.wrong', { d: durationLabel(q.d) }) + (pr ? ' ' + pr.text : ''), ok ? 'good' : 'bad');
        $('.f1-sc').textContent = t('hl.score', { n: R.score });
        if (ok) { sfx.correct(1); voice.sayKey(pr.key); } else { sfx.wrong(); }
        const nx = $('.f1-next'); nx.hidden = false; nx.classList.add('pulse'); nx.focus({ preventScroll: true });
      });
    }

    function finish() {
      stopAll(); const score = R.score, st = score >= 7 ? 3 : score >= 5 ? 2 : score >= 3 ? 1 : 0;
      const old = store.get('games.howlong', {}), rec = score > (old.best || 0) && score > 0;
      store.set('games.howlong', { best: Math.max(old.best || 0, score), last: score, plays: (old.plays || 0) + 1 });
      if (st) awardStars(st); awardSticker('boat'); sfx.fanfare(); if (rec && !lessMotion()) confetti(main, 70); if (score >= 5 && !lessMotion()) confetti(main, 40);
      main.className = 'f1-body f1-howlong f1-results';
      if (clock) { clock.destroy(); clock = null; } offs.forEach((f) => f()); offs = [];
      main.innerHTML = `<div class="f1-resultcard card"><h2>${t('hl.result', { n: score, total: ROUNDS })}</h2><div class="f1-rstars" aria-hidden="true">${[1, 2, 3].map((x) => `<span class="${x <= st ? 'on' : ''}">★</span>`).join('')}</div>
        ${rec ? `<div class="f1-rec">${t('hl.record')}</div>` : ''}<p>${st ? t('hl.stars', { n: st }) : t('hl.nostars')}</p>
        <div class="f1-nav f1-endnav"><button type="button" class="btn f1-g">${t('hl.games')}</button><button type="button" class="btn primary f1-pa">${t('hl.again')}</button></div></div>`;
      main.querySelector('.f1-g').addEventListener('click', () => go('games')); main.querySelector('.f1-pa').addEventListener('click', startGame);
      voice.sayKey(score >= 5 ? 'say.levelup' : 'say.correct1');
    }

    self._cleanup = () => { alive = false; stopAll(); offs.forEach((f) => f()); if (clock) clock.destroy(); };
    startGame();
  },
  unmount() { if (this._cleanup) this._cleanup(); },
});
