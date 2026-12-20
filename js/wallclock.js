/* wallclock.js - the talking wall clock. Registers screen 'wallclock' (Home tile "Wall clock").
 * A big live clock on the real time, the words and the digital time under it. Tap the clock (or the Say button) to hear the time now.
 * Announcements (chime, then the voice says "It is ..." + the time via voice.say) every hour / half hour / quarter hour / never,
 * and by default not between 19:00 and 07:00. Optional ticking second hand (off, and not offered, when "less movement" is on).
 * Uses the Screen Wake Lock API when the browser has it (re-requested when the tab comes back, released on leaving).
 * Settings (shared by all children, kept in settings.*): wallAnnounce 'hour'|'half'|'quarter'|'never' (default 'hour'),
 *   wallQuiet true|false (default true), wallSeconds true|false (default false).
 * Exports: shouldAnnounce(total, mode, quiet) -> bool (pure).  While the screen is open window.clockQuestWall = {announce(total?), now()} exists for testing.
 * Strings: wall.*  (the spoken "It is" is the existing recorded clip say.itis).
 */
import { registerScreen, settings, makeHeader } from './main.js';
import { createClock } from './clock.js';
import { createDigital } from './digital.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import { clockLabels, wordsHtml, iconSvg, lessMotion, skyStops } from './f1util.js';

addStrings({
  'wall.say': { en: 'Say the time', af: 'Sê die tyd' },
  'wall.tap': { en: 'Tap the clock to hear the time.', af: 'Tik op die horlosie om die tyd te hoor.' },
  'wall.ann.title': { en: 'Say the time by itself', af: 'Sê self die tyd' },
  'wall.ann.hour': { en: 'Every hour', af: 'Elke uur' },
  'wall.ann.half': { en: 'Every half hour', af: 'Elke halfuur' },
  'wall.ann.quarter': { en: 'Every quarter hour', af: 'Elke kwartier' },
  'wall.ann.never': { en: 'Never', af: 'Nooit' },
  'wall.quiet': { en: 'Quiet from 19:00 to 07:00', af: 'Stil van 19:00 tot 07:00' },
  'wall.seconds': { en: 'Ticking second hand', af: 'Tikkende sekondewyser' },
  'wall.seconds.off': { en: 'Off while less movement is on', af: 'Af terwyl minder beweging aan is' },
  'wall.awake': { en: 'The screen stays awake while this page is open.', af: 'Die skerm bly wakker terwyl hierdie bladsy oop is.' },
});

export function shouldAnnounce(total, mode, quiet) {
  const h = Math.floor(total / 60) % 24, m = total % 60;
  if (quiet && (h >= 19 || h < 7)) return false;
  if (mode === 'hour') return m === 0; if (mode === 'half') return m % 30 === 0; if (mode === 'quarter') return m % 15 === 0;
  return false;
}
const nowTotal = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const MODES = ['hour', 'half', 'quarter', 'never'];

registerScreen('wallclock', {
  mount(el) {
    const self = this; let alive = true, clock = null, digital = null, timer = 0, last = -1, secAngle = 0, secEl = null, secInit = false, lock = null, offs = [], endTimer = 0, sheetOpen = false, lastFocus = null;
    el.classList.add('f1');
    const S = settings;
    const mode = () => (MODES.includes(S.get('wallAnnounce')) ? S.get('wallAnnounce') : 'hour');
    const quiet = () => S.get('wallQuiet') !== false;
    const secOn = () => !!S.get('wallSeconds') && !lessMotion();
    el.appendChild(makeHeader({ titleKey: 'home.wallclock' }));
    const main = document.createElement('main'); main.className = 'f1-body f1-wall'; el.appendChild(main);
    main.innerHTML = `<section class="f1-stage"><div class="f1-clockbox f1-wallbox" role="button" tabindex="-1" data-i18n-aria="wall.say"><div class="f1-clockslot"></div></div></section>
      <section class="f1-panel">
        <div class="f1-words plaque f1-wallwords" aria-live="off"></div>
        <div class="dpanel f1-dig f1-walldig"><div class="digslot"></div></div>
        <div class="f1-nav"><button type="button" class="btn primary f1-saynow">${iconSvg('speaker')}<span data-i18n="wall.say"></span></button><button type="button" class="btn f1-gear" data-i18n-aria="play.settings" data-i18n-title="play.settings">${iconSvg('gear')}</button></div>
        <p class="f1-hint f1-awake" hidden data-i18n="wall.awake"></p>
      </section>`;
    const $ = (s) => el.querySelector(s);
    clock = createClock($('.f1-clockslot'), { view: S.get('view'), ariaLabel: t('clock.aria') });
    clockLabels(clock); clock.setInteractive(false); clock.setHelpers({ handles: false, quarters: true, halves: false, slice: false, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all' });
    digital = createDigital($('.digslot'), { mode: S.get('mode24') ? '24' : '12', editable: false, labels: { am: t('dig.am'), pm: t('dig.pm'), sr: t('dig.label') } });
    const box = $('.f1-wallbox'), wordsEl = $('.f1-wallwords');

    // second hand: one extra line inside the clock's own SVG, turned once a second
    const root = clock.el.querySelector('.root');
    if (root) {
      secEl = document.createElementNS('http://www.w3.org/2000/svg', 'g'); secEl.setAttribute('class', 'f1-sec');
      secEl.innerHTML = '<line x1="0" y1="55" x2="0" y2="-385"/><circle r="12"/>';
      const cap = root.querySelector('.cap'); if (cap && cap.parentNode) cap.parentNode.insertBefore(secEl, cap); else root.appendChild(secEl);
    }
    function setSecond(sec, snap) { if (!secEl) return; secEl.style.display = secOn() ? '' : 'none'; if (snap) secAngle = sec * 6; else secAngle += 6; secEl.style.transform = `rotate(${secAngle}deg)`; }

    function paint(total) {
      clock.setTime(total, { silent: true }); digital.setTime(total); wordsEl.innerHTML = wordsHtml(total);
      const [a, b] = skyStops(total); box.style.setProperty('--f1-sky-a', a); box.style.setProperty('--f1-sky-b', b);
    }
    function announce(total) {
      if (!alive) return; if (total === undefined) total = nowTotal();
      voice.stop(); if (total % 60 === 0) sfx.bell(); else sfx.chime();
      clearTimeout(endTimer);
      endTimer = setTimeout(() => {
        if (!alive) return;
        voice.say([{ key: 'say.itis' }, { time: total }], { onPart: (i, role, info) => { voice.lightWords(wordsEl, i, role, info); clock.highlight(role); }, onEnd: () => { voice.clearLit(wordsEl); clock.highlight(null); } });
      }, 900);
    }
    function sayNow() { const total = nowTotal(); voice.sayTime(total, { onPart: (i, role, info) => { voice.lightWords(wordsEl, i, role, info); clock.highlight(role); }, onEnd: () => { voice.clearLit(wordsEl); clock.highlight(null); } }); }

    function tick() {
      if (!alive) return; const d = new Date(), total = d.getHours() * 60 + d.getMinutes();
      if (total !== last) {
        const first = last < 0; last = total; paint(total);
        if (!first && shouldAnnounce(total, mode(), quiet())) announce(total);
      }
      setSecond(d.getSeconds(), !secInit); secInit = true;
      timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 8);
    }

    box.addEventListener('click', sayNow);
    clock.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sayNow(); } });
    $('.f1-saynow').addEventListener('click', sayNow);
    offs.push(onUiLang(() => { clockLabels(clock); wordsEl.innerHTML = wordsHtml(last); applyDom(el); }));
    offs.push(S.on((k) => { if (k === 'lang' || k === 'lang2' || k === 'style') wordsEl.innerHTML = wordsHtml(last); }));

    // ---- wake lock
    async function acquire() {
      try { if (navigator.wakeLock && document.visibilityState === 'visible' && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); const n = $('.f1-awake'); if (n && alive) n.hidden = false; } } catch (e) { lock = null; }
    }
    const onVis = () => { if (document.visibilityState === 'visible' && alive) acquire(); };
    document.addEventListener('visibilitychange', onVis);

    // ---- settings sheet
    const sheet = document.createElement('div'); sheet.className = 'f1-sheetwrap'; sheet.hidden = true;
    sheet.innerHTML = `<div class="f1-scrim"></div><div class="f1-sheet card" role="dialog" aria-modal="true" data-i18n-aria="play.settings">
      <div class="f1-sheethead"><h2 data-i18n="play.settings"></h2><button type="button" class="btn f1-sheetclose" data-i18n-aria="nav.close" data-i18n-title="nav.close">${iconSvg('close')}</button></div>
      <div class="f1-sgroup" role="radiogroup" data-i18n-aria="wall.ann.title"><h3 data-i18n="wall.ann.title"></h3>${MODES.map((m) => `<button type="button" role="radio" class="btn f1-opt f1-annopt" data-m="${m}" data-i18n="wall.ann.${m}"></button>`).join('')}</div>
      <div class="f1-sgroup"><button type="button" class="btn f1-toggle f1-quiet" role="switch" data-i18n="wall.quiet"></button>
        <button type="button" class="btn f1-toggle f1-secs" role="switch"><span data-i18n="wall.seconds"></span><small class="f1-secnote" hidden data-i18n="wall.seconds.off"></small></button></div></div>`;
    el.appendChild(sheet);
    function syncSheet() {
      sheet.querySelectorAll('.f1-annopt').forEach((b) => { const on = b.dataset.m === mode(); b.setAttribute('aria-checked', on); b.classList.toggle('on', on); });
      const q = sheet.querySelector('.f1-quiet'); q.setAttribute('aria-checked', quiet()); q.classList.toggle('on', quiet());
      const sc = sheet.querySelector('.f1-secs'), lm = lessMotion(); sc.disabled = lm; sc.setAttribute('aria-checked', secOn()); sc.classList.toggle('on', secOn()); sheet.querySelector('.f1-secnote').hidden = !lm;
      setSecond(new Date().getSeconds(), true);
    }
    function openSheet() { lastFocus = document.activeElement; sheetOpen = true; sheet.hidden = false; syncSheet(); applyDom(sheet); sheet.querySelector('.f1-sheetclose').focus(); }
    function closeSheet() { sheetOpen = false; sheet.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
    sheet.querySelectorAll('.f1-annopt').forEach((b) => b.addEventListener('click', () => { S.set('wallAnnounce', b.dataset.m); syncSheet(); }));
    sheet.querySelector('.f1-quiet').addEventListener('click', () => { S.set('wallQuiet', !quiet()); syncSheet(); });
    sheet.querySelector('.f1-secs').addEventListener('click', () => { S.set('wallSeconds', !S.get('wallSeconds')); syncSheet(); });
    sheet.querySelector('.f1-sheetclose').addEventListener('click', closeSheet); sheet.querySelector('.f1-scrim').addEventListener('click', closeSheet);
    $('.f1-gear').addEventListener('click', openSheet);
    const onKey = (e) => {
      if (!sheetOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
      if (e.key !== 'Tab') return;
      const f = Array.from(sheet.querySelectorAll('button:not(:disabled)')); if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('keydown', onKey);

    window.clockQuestWall = { announce, now: nowTotal };
    applyDom(el); acquire(); tick();
    self._cleanup = () => {
      alive = false; clearTimeout(timer); clearTimeout(endTimer); voice.stop(); offs.forEach((f) => f()); document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis);
      if (lock) { try { lock.release(); } catch (e) {} lock = null; } if (clock) clock.destroy(); if (digital) digital.destroy(); delete window.clockQuestWall;
    };
  },
  unmount() { if (this._cleanup) this._cleanup(); },
});
