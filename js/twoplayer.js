/* twoplayer.js - Two players, pass and play. Registers screen 'twoplayer' (Home tile; route in main.js LAZY).
 * Round: player A sets any time on the analog clock and presses "Hide and pass". A cover asks to pass the device to B.
 * B sees the analog clock only (not touchable) and types the time with the digital up/down arrows, then presses Check.
 * Right first time = 1 point for B. Then the roles swap. First to 5 points wins (confetti); Play again.
 * Names: with two or more children the active child is player 1 and the next child player 2 (a pair of pickers shows when there are
 * more than two); otherwise "Player 1" / "Player 2". "Easier" limits times and arrows to 5-minute steps (saved per child).
 * The answer is compared on the 12-hour face (3:10 pm counts as 3:10 am), like the Quest does for the clock face.
 * Nothing is stored except the Easier switch. Stars are not awarded here.
 */
import { registerScreen, settings, store, profiles, makeHeader } from './main.js';
import { createClock } from './clock.js';
import { createDigital } from './digital.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import * as praise from './praise.js';
import { tikSvg } from './tik.js';
import { confetti } from './rewards.js';
import { avatarSvg } from './profiles.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';

addStrings({
  'two.easier': { en: 'Easier: five-minute steps', af: 'Makliker: vyf-minuut-stappies' },
  'two.firstto': { en: 'First to {n} points wins.', af: 'Eerste met {n} punte wen.' },
  'two.who': { en: 'Who is playing?', af: 'Wie speel?' },
  'two.start': { en: 'Start', af: 'Begin' },
  'two.set': { en: '{name}, set a time on the clock. {other}, look away!', af: '{name}, stel \'n tyd op die horlosie. {other}, kyk weg!' },
  'two.hide': { en: 'Hide and pass', af: 'Versteek en gee aan' },
  'two.pass': { en: 'Pass the device to {name}.', af: 'Gee die toestel vir {name}.' },
  'two.ready': { en: 'I am {name}', af: 'Ek is {name}' },
  'two.guess': { en: '{name}, what time is it? Use the arrows.', af: '{name}, hoe laat is dit? Gebruik die pyltjies.' },
  'two.check': { en: 'Check', af: 'Kontroleer' },
  'two.right': { en: 'Right! {name} gets a point.', af: 'Reg! {name} kry \'n punt.' },
  'two.wrong': { en: 'Not this time. The time was:', af: 'Nie hierdie keer nie. Die tyd was:' },
  'two.next': { en: 'Next', af: 'Volgende' },
  'two.wins': { en: '{name} wins!', af: '{name} wen!' },
  'two.again': { en: 'Play again', af: 'Speel weer' },
  'two.points': { en: '{name}: {n} of {max} points', af: '{name}: {n} van {max} punte' },
});
const WIN = 5;
const rand = (n) => Math.floor(Math.random() * n);
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

registerScreen('twoplayer', {
  mount(el) {
    el.appendChild(makeHeader({ titleKey: 'home.twoplayer' }));
    const main = document.createElement('main'); main.className = 'tp'; el.appendChild(main);
    main.innerHTML = `<div class="tp-score"></div><section class="tp-stage"><div class="tp-box"></div></section><section class="tp-panel"></section>`;
    const $ = (s) => main.querySelector(s);
    const kids = profiles.list(), act = profiles.active().id;
    const first = kids.find((k) => k.id === act) || kids[0];
    const P = [kids.length > 1 ? first : null, kids.length > 1 ? (kids.find((k) => k.id !== first.id)) : null];
    const pick = [P[0] && P[0].id, P[1] && P[1].id];                 // chosen profile ids (or null = Player n)
    const who = (i) => {
      const k = kids.find((x) => x.id === pick[i]);
      return k ? { name: profiles.displayName(k.id), avatar: k.avatar } : { name: t('prof.player', { n: i + 1 }), avatar: i ? 'cat' : 'owl' };
    };
    let easier = !!store.get('two.easier', false);
    let st = { phase: 'setup', pts: [0, 0], setter: 0, target: 0, guess: 0, ok: false, setTime: 0 };
    let clock = null, digital = null, offDig = [], timers = [];
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const killClocks = () => { offDig.forEach((f) => f()); offDig = []; if (clock) { clock.destroy(); clock = null; } if (digital) { digital.destroy(); digital = null; } };

    function score() {
      const box = $('.tp-score');
      box.innerHTML = [0, 1].map((i) => {
        const w = who(i), cur = st.phase !== 'setup' && ((st.phase === 'set' || st.phase === 'pass') ? st.setter === i : st.setter !== i);
        const pips = Array.from({ length: WIN }, (_, k) => `<i class="${k < st.pts[i] ? 'on' : ''}"></i>`).join('');
        return `<div class="tp-p ${cur ? 'cur' : ''}" role="img" aria-label="${esc(t('two.points', { name: w.name, n: st.pts[i], max: WIN }))}">${avatarSvg(w.avatar, { cls: 'av-sm' })}<span class="pn">${esc(w.name)}</span><span class="pips" aria-hidden="true">${pips}</span></div>`;
      }).join('');
    }
    const labels = () => ({ quarters: [t('clock.q1'), t('clock.q2'), t('clock.q3'), t('clock.q4')], past: t('clock.past'), to: t('clock.to') });
    function makeClock(time, interactive) {
      const box = $('.tp-box'); box.innerHTML = '<div class="tp-clock"></div>';
      clock = createClock($('.tp-clock'), { view: settings.get('view') });
      clock.setHelpers(Object.assign({}, settings.get('helpers'), { handles: true }));
      clock.setSnap(easier ? 5 : 1); clock.setLabels(labels());
      clock.setTime(time, { silent: true }); clock.setInteractive(interactive);
    }
    const panel = (html) => { const p = $('.tp-panel'); p.innerHTML = html; return p; };
    const bind = (sel, fn) => { const b = $('.tp-panel ' + sel); if (b) b.addEventListener('click', fn); return b; };

    // ---------- phases
    function setup() {
      st.phase = 'setup'; killClocks(); score();
      $('.tp-box').innerHTML = `<div class="tp-tik">${tikSvg({ mood: 'happy', cls: 'tik-med' })}</div>`;
      const sel = kids.length > 2 ? `<div class="tp-pick"><label><span>${esc(t('prof.player', { n: 1 }))}</span><select data-i="0">${kids.map((k) => `<option value="${k.id}" ${k.id === pick[0] ? 'selected' : ''}>${esc(profiles.displayName(k.id))}</option>`).join('')}</select></label><label><span>${esc(t('prof.player', { n: 2 }))}</span><select data-i="1">${kids.map((k) => `<option value="${k.id}" ${k.id === pick[1] ? 'selected' : ''}>${esc(profiles.displayName(k.id))}</option>`).join('')}</select></label></div>` : '';
      panel(`<p class="tp-msg">${esc(t('two.firstto', { n: WIN }))}</p>${sel}<button type="button" class="f2-sw tp-easy ${easier ? 'on' : ''}" role="switch" aria-checked="${easier}"><span class="f2-sw-t"><b>${esc(t('two.easier'))}</b></span><i class="f2-sw-k" aria-hidden="true"></i></button><button type="button" class="btn primary tp-go">${esc(t('two.start'))}</button>`);
      bind('.tp-easy', (e) => { easier = !easier; store.set('two.easier', easier); e.currentTarget.classList.toggle('on', easier); e.currentTarget.setAttribute('aria-checked', easier); });
      $('.tp-panel').querySelectorAll('select').forEach((s) => s.addEventListener('change', () => {
        const i = +s.dataset.i; pick[i] = s.value;
        if (pick[0] === pick[1]) { const other = kids.find((k) => k.id !== s.value); pick[1 - i] = other.id; $('.tp-panel').querySelector(`select[data-i="${1 - i}"]`).value = other.id; }
        score();
      }));
      bind('.tp-go', () => { st.pts = [0, 0]; st.setter = 0; voice.sayKey('say.go'); setPhase(); });
    }
    function setPhase() {
      st.phase = 'set'; killClocks(); score();
      const a = who(st.setter), b = who(1 - st.setter);
      st.setTime = rand(1440); if (easier) st.setTime -= st.setTime % 5;
      makeClock(st.setTime, true);
      panel(`<p class="tp-msg">${esc(t('two.set', { name: a.name, other: b.name }))}</p><button type="button" class="btn primary tp-hide">${esc(t('two.hide'))}</button>`);
      offDig.push(clock.on('change', ({ total }) => { st.setTime = total; }));
      bind('.tp-hide', () => { st.target = clock.getTime(); sfx.whoosh(); passPhase(); });
    }
    function passPhase() {
      st.phase = 'pass'; killClocks(); score();
      const b = who(1 - st.setter);
      $('.tp-box').innerHTML = `<div class="tp-cover card">${avatarSvg(b.avatar, { cls: 'av-lg' })}<p>${esc(t('two.pass', { name: b.name }))}</p></div>`;
      panel(`<button type="button" class="btn primary tp-ready">${esc(t('two.ready', { name: b.name }))}</button>`);
      bind('.tp-ready', () => guessPhase());
    }
    function guessPhase() {
      st.phase = 'guess'; killClocks(); score();
      const b = who(1 - st.setter);
      makeClock(st.target, false);
      st.guess = (st.target + 360 + (easier ? 5 * rand(24) : rand(300))) % 1440;
      if (st.guess % 720 === st.target % 720) st.guess = (st.guess + 60) % 1440;
      if (easier) st.guess -= st.guess % 5;
      panel(`<p class="tp-msg">${esc(t('two.guess', { name: b.name }))}</p><div class="tp-dig"></div><button type="button" class="btn primary tp-check">${esc(t('two.check'))}</button>`);
      digital = createDigital($('.tp-dig'), { mode: settings.get('mode24') ? '24' : '12', snap: easier ? 5 : 1 });
      digital.setLabels({ hourUp: t('dig.hourUp'), hourDown: t('dig.hourDown'), minUp: t('dig.minUp'), minDown: t('dig.minDown'), am: t('dig.am'), pm: t('dig.pm'), sr: t('dig.label') });
      digital.setTime(st.guess);
      offDig.push(digital.on('change', ({ total }) => { st.guess = total; }));
      bind('.tp-check', () => { st.ok = st.guess % 720 === st.target % 720; resultPhase(); });
    }
    function resultPhase() {
      st.phase = 'result'; killClocks();
      const b = 1 - st.setter, w = who(b);
      if (st.ok) st.pts[b]++;
      score(); makeClock(st.target, false);
      const done = st.pts[b] >= WIN;
      const words = [settings.get('lang'), settings.get('lang2')].filter(Boolean).map((l) => voice.wordsHtml(l, settings.get('style'), st.target, { tag: !!settings.get('lang2') })).join('');
      const pr = st.ok ? praise.give({}, { speak: false }) : null;   // the praise line is shown AND spoken (same say.* key)
      panel(`<p class="tp-msg ${st.ok ? 'good' : 'bad'}">${esc(st.ok ? t('two.right', { name: w.name }) + ' ' + pr.text : t('two.wrong'))}</p><div class="tp-words" aria-live="polite">${words}</div><button type="button" class="btn primary tp-next">${esc(done ? t('two.wins', { name: w.name }) : t('two.next'))}</button>`);
      const wordsEl = $('.tp-words');
      const sayIt = () => voice.sayTime(st.target, { style: settings.get('style'), onPart: (i, role, info) => voice.lightWords(wordsEl, i, role, info), onEnd: () => voice.clearLit(wordsEl) });
      if (st.ok) { sfx.correct(1); confetti($('.tp-box'), 30); voice.sayKey(pr.key, { onEnd: () => later(sayIt, 150) }); }
      else { sfx.wrong ? sfx.wrong() : sfx.tock(); voice.sayKey('say.try3', { onEnd: () => later(sayIt, 150) }); }
      bind('.tp-next', () => { if (done) winPhase(b); else { st.setter = 1 - st.setter; setPhase(); } });
    }
    function winPhase(i) {
      st.phase = 'win'; killClocks(); score(); const w = who(i);
      $('.tp-box').innerHTML = `<div class="tp-cover card tp-win">${avatarSvg(w.avatar, { cls: 'av-lg' })}<p>${esc(t('two.wins', { name: w.name }))}</p></div>`;
      sfx.fanfare(); confetti($('.tp-box'), 90); voice.sayKey('say.levelup');
      panel(`<button type="button" class="btn primary tp-again">${esc(t('two.again'))}</button>`);
      bind('.tp-again', () => { st.pts = [0, 0]; st.setter = 0; setup(); });
    }
    const redraw = () => {
      // language change: repaint the current phase without losing the state
      const ph = st.phase;
      if (ph === 'setup') setup(); else if (ph === 'set') { const keep = st.setTime; setPhase(); st.setTime = keep; clock.setTime(keep, { silent: true }); }
      else if (ph === 'pass') passPhase(); else if (ph === 'guess') { const g = st.guess; guessPhase(); st.guess = g; digital.setTime(g); }
      else if (ph === 'result') { st.pts[1 - st.setter] -= st.ok ? 1 : 0; resultPhase(); } else winPhase(st.pts[0] >= WIN ? 0 : 1);
      applyDom(el);
    };
    this._off = onUiLang(redraw);
    this._cleanup = () => { timers.forEach(clearTimeout); killClocks(); voice.stop(); };
    setup(); applyDom(el);
  },
  unmount() { if (this._off) this._off(); if (this._cleanup) this._cleanup(); },
});
