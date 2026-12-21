/* myday.js - "My day": eight cards (wake up, breakfast, school starts, lunch, home time, supper, bath, bed), each with a line icon and a time.
 * Tap a card, then set YOUR time for it on the clock (or with the digital arrows; AM/PM button). Saved at once: store key 'myday.times' = {id: totalMinutes}
 * (per child: store.* is per child). "Play my day" asks for each event in order ("Set the clock to when you have lunch"), you set the clock,
 * Check compares with your saved time (the clock cannot show am/pm, so the comparison is modulo 12 hours; the sun / moon badge shows whether the
 * time is in the day or at night). 1 star per event right on the first try; a miss gives a hint, the 2nd miss shows faint hands, the 3rd shows the answer.
 * Exports: EVENTS (id, icon, default time), getTimes() -> {id: total}.
 * Strings: myday.* and say.myday.<id> (Tik asks the question; the saved time is then spoken with voice.phrase).
 */
import { registerScreen, go, settings, store, makeHeader } from './main.js';
import { createClock } from './clock.js';
import * as praise from './praise.js';
import { createDigital } from './digital.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import { tikSvg } from './tik.js';
import * as Q from './qlogic.js';
import { awardStars, confetti } from './rewards.js';
import { clockLabels, wordsHtml, fmt12, iconSvg, sunMoonSvg, isDay, lessMotion, mod } from './f1util.js';

addStrings({
  'myday.wake': { en: 'Wake up', af: 'Opstaan' },
  'myday.breakfast': { en: 'Breakfast', af: 'Ontbyt' },
  'myday.school': { en: 'School starts', af: 'Skool begin' },
  'myday.lunch': { en: 'Lunch', af: 'Middagete' },
  'myday.home': { en: 'Home time', af: 'Huis toe' },
  'myday.supper': { en: 'Supper', af: 'Aandete' },
  'myday.bath': { en: 'Bath time', af: 'Badtyd' },
  'myday.bed': { en: 'Bedtime', af: 'Slaaptyd' },
  'myday.hint': { en: 'Tap a picture. Then set the clock to the time you do it.', af: "Tik op 'n prentjie. Stel dan die horlosie op die tyd waarop jy dit doen." },
  'myday.play': { en: 'Play my day', af: 'Speel my dag' },
  'myday.saved': { en: 'Saved', af: 'Gestoor' },
  'myday.check': { en: 'Check', af: 'Is dit reg?' },
  'myday.next': { en: 'Next', af: 'Volgende' },
  'myday.finish': { en: 'Finish', af: 'Klaar' },
  'myday.n': { en: '{n} of {total}', af: '{n} van {total}' },
  'myday.good': { en: 'Yes! That is your time.', af: 'Ja! Dit is jou tyd.' },
  'myday.try': { en: 'Not yet. Try again!', af: 'Nog nie. Probeer weer!' },
  'myday.swapped': { en: 'Careful: the short hand shows the hour and the long hand shows the minutes.', af: 'Pasop: die kort wyser wys die uur en die lang wyser wys die minute.' },
  'myday.show': { en: 'Look at the faint hands. This is your time.', af: 'Kyk na die ligte wysers. Dit is jou tyd.' },
  'myday.done': { en: 'My day is done!', af: 'My dag is klaar!' },
  'myday.stars': { en: 'You won {n} stars!', af: 'Jy het {n} sterre gewen!' },
  'myday.nostars': { en: 'Good try! Play again to win stars.', af: 'Goeie poging! Speel weer om sterre te wen.' },
  'myday.again': { en: 'Play again', af: 'Speel weer' },
  'myday.edit': { en: 'My times', af: 'My tye' },
  'say.myday.wake': { en: 'Set the clock to when you wake up.', af: 'Stel die horlosie op die tyd wanneer jy opstaan.' },
  'say.myday.breakfast': { en: 'Set the clock to when you have breakfast.', af: 'Stel die horlosie op die tyd wanneer jy ontbyt eet.' },
  'say.myday.school': { en: 'Set the clock to when school starts.', af: 'Stel die horlosie op die tyd wanneer skool begin.' },
  'say.myday.lunch': { en: 'Set the clock to when you have lunch.', af: 'Stel die horlosie op die tyd wanneer jy middagete eet.' },
  'say.myday.home': { en: 'Set the clock to when you get home.', af: 'Stel die horlosie op die tyd wanneer jy by die huis kom.' },
  'say.myday.supper': { en: 'Set the clock to when you have supper.', af: 'Stel die horlosie op die tyd wanneer jy aandete eet.' },
  'say.myday.bath': { en: 'Set the clock to when you have a bath.', af: 'Stel die horlosie op die tyd wanneer jy bad.' },
  'say.myday.bed': { en: 'Set the clock to when you go to bed.', af: 'Stel die horlosie op die tyd wanneer jy gaan slaap.' },
});

const T = (h, m = 0) => h * 60 + m;
export const EVENTS = [
  { id: 'wake', icon: 'wake', def: T(6, 30) }, { id: 'breakfast', icon: 'breakfast', def: T(7) }, { id: 'school', icon: 'school', def: T(8) },
  { id: 'lunch', icon: 'lunch', def: T(12, 30) }, { id: 'home', icon: 'home', def: T(15) }, { id: 'supper', icon: 'supper', def: T(18) },
  { id: 'bath', icon: 'bath', def: T(19) }, { id: 'bed', icon: 'bed', def: T(20) },
];
export function getTimes() {
  const saved = store.get('myday.times', {}), o = {};
  EVENTS.forEach((e) => { o[e.id] = Number.isFinite(saved[e.id]) ? mod(Math.round(saved[e.id]), 1440) : e.def; });
  return o;
}
const BASE = { quarters: true, halves: false, slice: false, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all', handles: true };
function sceneTime(total) { import('./scene.js').then((m) => { if (m.scene && m.scene.setTime) m.scene.setTime(total); }).catch(() => {}); }

registerScreen('myday', {
  mount(el) {
    const self = this; let alive = true, view = 'edit', sel = 'wake', times = getTimes(), clock = null, digital = null, offs = [], timers = [], P = null;
    el.classList.add('f1');
    el.appendChild(makeHeader({ titleKey: 'home.myday', onBack: () => { if (view === 'play') { teardownPlay(); edit(); } else go('home'); } }));
    const main = document.createElement('main'); main.className = 'f1-body f1-myday'; el.appendChild(main);
    const $ = (s) => main.querySelector(s);
    const later = (fn, ms) => { const id = setTimeout(() => { if (alive) fn(); }, ms); timers.push(id); return id; };
    const ev = (id) => EVENTS.find((e) => e.id === id);
    const mode24 = () => !!settings.get('mode24');

    function teardownPlay() { timers.forEach(clearTimeout); timers = []; voice.stop(); offs.forEach((f) => f()); offs = []; if (clock) { clock.destroy(); clock = null; } if (digital) { digital.destroy(); digital = null; } P = null; }
    function dayBadge(total) { return `<span class="f1-daynight ${isDay(total) ? 'is-day' : 'is-night'}">${sunMoonSvg(total)}<span>${t(isDay(total) ? 'sky.day' : 'sky.night')}</span></span>`; }

    // ================= EDIT =================
    function edit() {
      teardownPlay(); view = 'edit'; times = getTimes(); main.className = 'f1-body f1-myday';
      main.innerHTML = `<div class="f1-strip" role="group" data-i18n-aria="home.myday">${EVENTS.map((e) => `<button type="button" class="btn card f1-day" data-id="${e.id}" aria-pressed="false">
          <span class="f1-dico">${iconSvg(e.icon)}</span><span class="f1-dlab" data-i18n="myday.${e.id}"></span><span class="f1-dtime" dir="ltr"></span></button>`).join('')}</div>
        <div class="f1-row">
          <section class="f1-stage"><div class="f1-clockbox"><div class="f1-clockslot"></div><div class="f1-badge"></div></div></section>
          <section class="f1-panel">
            <h2 class="f1-evtitle"></h2>
            <div class="f1-digrow"><div class="dpanel f1-dig"><div class="digslot"></div></div><button type="button" class="btn f1-ampm" data-i18n-aria="dig.am"></button></div>
            <div class="f1-words plaque" role="button" tabindex="0" data-i18n-aria="play.sayit"></div>
            <p class="f1-hint" data-i18n="myday.hint"></p>
            <div class="f1-nav"><button type="button" class="btn primary f1-playday">${iconSvg('play')}<span data-i18n="myday.play"></span></button></div>
          </section></div>`;
      clock = createClock($('.f1-clockslot'), { view: settings.get('view') });
      clockLabels(clock); clock.setSnap(5); clock.setHelpers(BASE);
      digital = createDigital($('.digslot'), { mode: mode24() ? '24' : '12', editable: false, snap: 5, labels: { hourUp: t('dig.hourUp'), hourDown: t('dig.hourDown'), minUp: t('dig.minUp'), minDown: t('dig.minDown'), am: t('dig.am'), pm: t('dig.pm'), sr: t('dig.label') } });
      const changed = (total, src) => {
        times[sel] = total; store.set('myday.times', Object.assign({}, store.get('myday.times', {}), { [sel]: total }));
        if (src === 'clock') digital.setTime(total); else clock.setTime(total, { silent: true });
        renderCard(sel); renderWords(); $('.f1-badge').innerHTML = dayBadge(total); sceneTime(total);
      };
      offs.push(clock.on('change', ({ total }) => changed(total, 'clock')));
      $('.f1-ampm').addEventListener('click', () => { const nt = mod(times[sel] + 720, 1440); clock.setTime(nt, { silent: true }); changed(nt, 'clock'); sayNow(); });
      offs.push(clock.on('settle', () => sayNow()));
      main.querySelectorAll('.f1-day').forEach((b) => b.addEventListener('click', () => select(b.dataset.id)));
      const wb = $('.f1-words'); wb.addEventListener('click', sayNow); wb.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sayNow(); } });
      $('.f1-playday').addEventListener('click', startPlay);
      offs.push(onUiLang(() => { if (view === 'edit') { clockLabels(clock); main.querySelectorAll('.f1-day').forEach((b) => renderCard(b.dataset.id)); renderTitle(); renderWords(); applyDom(main); } }));
      EVENTS.forEach((e) => renderCard(e.id)); select(sel, true); applyDom(main);
    }
    function renderCard(id) {
      const b = main.querySelector(`.f1-day[data-id="${id}"]`); if (!b) return; const on = id === sel;
      b.querySelector('.f1-dtime').textContent = fmt12(times[id]); b.setAttribute('aria-pressed', on); b.classList.toggle('on', on);
      b.setAttribute('aria-label', t('myday.' + id) + ', ' + fmt12(times[id]));
      if (on) { const ap = $('.f1-ampm'); if (ap) { ap.hidden = mode24(); ap.textContent = t(times[id] < 720 ? 'dig.am' : 'dig.pm'); } }
    }
    function renderTitle() { const e = $('.f1-evtitle'); if (e) e.textContent = t('myday.' + sel); }
    function renderWords() { const w = $('.f1-words'); if (w) w.innerHTML = wordsHtml(times[sel]); }
    function select(id, silent) {
      const old = sel; sel = id; renderCard(old); renderCard(id); renderTitle();
      clock.setTime(times[id], { animate: !silent, silent: true }); digital.setTime(times[id]); renderWords(); $('.f1-badge').innerHTML = dayBadge(times[id]); sceneTime(times[id]);
      if (!silent) { sfx.pop(); sayNow(); }
    }
    function sayNow() {
      const box = $('.f1-words'); if (!box) return;
      voice.sayTime(times[sel], { onPart: (i, role, info) => { voice.lightWords(box, i, role, info); clock.highlight(role); }, onEnd: () => { voice.clearLit(box); clock.highlight(null); } });
    }

    // ================= PLAY MY DAY =================
    function startPlay() {
      teardownPlay(); view = 'play'; times = getTimes(); P = { i: 0, stars: 0, misses: 0, done: false, results: [] };
      main.className = 'f1-body f1-myday f1-mdplay';
      main.innerHTML = `<section class="f1-stage"><div class="f1-clockbox"><div class="f1-clockslot"></div></div></section>
        <section class="f1-panel">
          <div class="f1-tikrow"><div class="f1-tik">${tikSvg({ mood: 'think' })}</div><div class="f1-bubble card"><span class="f1-evbadge"></span><span class="f1-line" aria-live="polite"></span></div></div>
          <div class="f1-words plaque" hidden></div>
          <div class="f1-feed" aria-live="polite"></div>
          <div class="f1-dots" role="progressbar"></div>
          <div class="f1-nav"><button type="button" class="btn primary f1-check"><span data-i18n="myday.check"></span>${iconSvg('check')}</button><button type="button" class="btn primary f1-nextq" hidden><span class="f1-nl"></span>${iconSvg('next')}</button></div>
        </section>`;
      clock = createClock($('.f1-clockslot'), { view: settings.get('view') });
      clockLabels(clock); clock.setSnap(5); clock.setHelpers(BASE);
      offs.push(onUiLang(() => { if (view === 'play') { clockLabels(clock); renderQ(); applyDom(main); } }));
      $('.f1-check').addEventListener('click', check); $('.f1-nextq').addEventListener('click', nextQ);
      applyDom(main); question();
    }
    function question() {
      const e = EVENTS[P.i], target = times[e.id]; P.misses = 0; P.done = false;
      let start = mod(target + 180 + 60 * Math.floor(Math.random() * 6), 1440); start = Math.round(start / 5) * 5;
      clock.setHelpers(BASE); clock.setGhost(null); clock.highlight(null); clock.setInteractive(true); clock.setTime(start, { silent: true }); sceneTime(target);
      $('.f1-check').hidden = false; $('.f1-nextq').hidden = true; $('.f1-words').hidden = true; setFeed('');
      renderQ(); later(() => speakQ(), 300);
    }
    function renderQ() {
      if (!P) return; const e = EVENTS[P.i], target = times[e.id];
      $('.f1-line').textContent = t('say.myday.' + e.id);
      $('.f1-evbadge').innerHTML = `<span class="f1-evico">${iconSvg(e.icon)}</span>${dayBadge(target)}`;
      $('.f1-dots').innerHTML = EVENTS.map((x, k) => `<i class="${P.results[k] === 1 ? 'done' : P.results[k] === 0 ? 'miss' : ''}${k === P.i ? ' now' : ''}"></i>`).join('');
      $('.f1-dots').setAttribute('aria-label', t('myday.n', { n: P.i + 1, total: EVENTS.length }));
      $('.f1-nextq .f1-nl').textContent = t(P.i >= EVENTS.length - 1 ? 'myday.finish' : 'myday.next');
      if (P.done) { $('.f1-words').innerHTML = wordsHtml(target); }
    }
    function setFeed(text, kind = '') { const f = $('.f1-feed'); if (f) { f.textContent = text; f.className = 'f1-feed ' + kind; } }
    function speakQ() { if (P) voice.sayKey('say.myday.' + EVENTS[P.i].id); }
    function check() {
      if (!P || P.done) return; const idx0 = P.i, e = EVENTS[P.i], target = times[e.id], cls = Q.classifySet(clock.getTime(), target);
      if (cls === 'correct') {
        P.done = true; const st = P.misses === 0 ? 1 : 0; P.stars += st; P.results[P.i] = st; sfx.correct(st ? 2 : 0);
        clock.setInteractive(false); clock.highlight('both'); later(() => clock && clock.highlight(null), 1200);
        $('.f1-words').hidden = false; $('.f1-words').innerHTML = wordsHtml(target); P.run = st ? (P.run || 0) + 1 : 0; const pr = praise.give({ streak: P.run, first: !!st, helped: !st }, { speak: false }); setFeed(pr.text + (st ? ' ★' : ''), 'good');
        $('.f1-check').hidden = true; const nx = $('.f1-nextq'); nx.hidden = false; nx.classList.add('pulse'); renderQ(); nx.focus({ preventScroll: true });
        voice.sayKey(pr.key, { onEnd: () => { if (P && P.i === idx0) voice.sayTime(target); } }); return;
      }
      P.misses++; sfx.wrong(); setFeed(t(cls === 'swapped' ? 'myday.swapped' : 'myday.try'), 'bad');
      const tk = $('.f1-tik'); tk.classList.remove('f1-tilt'); void tk.offsetWidth; tk.classList.add('f1-tilt');
      voice.sayKey(P.misses === 1 ? 'say.try1' : 'say.try2');
      if (P.misses === 2) clock.setGhost(target);
      if (P.misses >= 3) {
        P.done = true; P.results[P.i] = 0; clock.setGhost(target); clock.setInteractive(false); clock.setTime(target, { animate: true, silent: true });
        setFeed(t('myday.show'), 'hint'); $('.f1-words').hidden = false; $('.f1-words').innerHTML = wordsHtml(target); $('.f1-check').hidden = true; const nx = $('.f1-nextq'); nx.hidden = false; renderQ();
        voice.say([{ key: 'say.showme' }, { time: target }]);
      }
    }
    function nextQ() {
      if (!P) return; voice.stop();
      if (P.i < EVENTS.length - 1) { P.i++; return question(); }
      finish();
    }
    function finish() {
      const stars = P.stars; if (stars) awardStars(stars); sfx.fanfare(); if (stars >= 4 && !lessMotion()) confetti(main, 70);
      store.update('myday.plays', (n) => (n || 0) + 1);
      main.className = 'f1-body f1-myday f1-results';
      main.innerHTML = `<div class="f1-resultcard card"><div class="f1-tik f1-bigtik">${tikSvg({ mood: 'wow', cls: 'hop' })}</div><h2>${t('myday.done')}</h2>
        <p class="f1-won">${stars ? t('myday.stars', { n: stars }) + ' ' + '★'.repeat(Math.min(stars, 8)) : t('myday.nostars')}</p>
        <div class="f1-nav f1-endnav"><button type="button" class="btn f1-me">${t('myday.edit')}</button><button type="button" class="btn primary f1-pa">${t('myday.again')}</button></div></div>`;
      if (clock) { clock.destroy(); clock = null; } offs.forEach((f) => f()); offs = [];
      main.querySelector('.f1-me').addEventListener('click', edit); main.querySelector('.f1-pa').addEventListener('click', startPlay);
      voice.sayKey(stars >= 5 ? 'say.levelup' : 'say.correct1'); view = 'play';
    }

    self._cleanup = () => { alive = false; teardownPlay(); };
    edit();
  },
  unmount() { if (this._cleanup) this._cleanup(); },
});
