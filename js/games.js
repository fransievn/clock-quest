/* games.js - games menu and three mini-games. Registers screen 'games'.
 *   Beat the clock (60 s, set as many clocks as you can), Time match (memory cards), Stop the clock (hands sweep, hit STOP).
 * Difficulty follows the highest unlocked Quest level (rewards.highestUnlocked()). Scores in store keys games.beat / games.match / games.stop.
 */
import { registerScreen, go, settings, store, makeHeader, uiLang, seg } from './main.js';
import { createClock } from './clock.js';
import { handArt } from './themes.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import * as Q from './qlogic.js';
import { explainMistake } from './explain.js';
import * as praise from './praise.js';
import { awardStars, awardSticker, confetti, highestUnlocked } from './rewards.js';

addStrings({
  'g.title': { en: 'Games', af: 'Speletjies' },
  'g.beat': { en: 'Beat the clock', af: 'Klop die horlosie' },
  'g.beat.d': { en: 'Set as many clocks as you can in 60 seconds!', af: 'Stel soveel horlosies as wat jy kan in 60 sekondes!' },
  'g.match': { en: 'Time match', af: 'Tyd-pare' },
  'g.match.d': { en: 'Find the clock and the time that belong together.', af: 'Vind die horlosie en die tyd wat bymekaar hoort.' },
  'g.stop': { en: 'Stop the clock', af: 'Stop die horlosie' },
  'g.stop.d': { en: 'The hands spin. Press STOP on the right time!', af: 'Die wysers draai. Druk STOP by die regte tyd!' },
  'g.best': { en: 'Best: {n}', af: 'Beste: {n}' },
  'g.new': { en: 'Not played yet', af: 'Nog nie gespeel nie' },
  'g.start': { en: 'Start', af: 'Begin' }, 'g.again': { en: 'Play again', af: 'Speel weer' }, 'g.menu': { en: 'Games', af: 'Speletjies' },
  'g.score': { en: 'Score', af: 'Punte' }, 'g.time': { en: 'Time', af: 'Tyd' },
  'g.skip': { en: 'Skip', af: 'Slaan oor' },
  'g.beat.set': { en: 'Set the clock to', af: 'Stel die horlosie op' },
  'g.beat.result': { en: 'You set {n} clocks!', af: 'Jy het {n} horlosies gestel!' },
  'g.record': { en: 'A new high score!', af: "'n Nuwe hoogste telling!" },
  'g.stars': { en: '{n} stars won', af: '{n} sterre gewen' },
  'g.stopbtn': { en: 'STOP', af: 'STOP' },
  'g.round': { en: 'Round {n} of {total}', af: 'Rondte {n} van {total}' },
  'g.stop.target': { en: 'Stop at', af: 'Stop by' },
  'g.stop.perfect': { en: 'Perfect! {n} points', af: 'Perfek! {n} punte' },
  'g.stop.off': { en: '{d} minutes off: {n} points', af: '{d} minute weg: {n} punte' },
  'g.stop.late': { en: 'Too late! 0 points', af: 'Te laat! 0 punte' },
  'g.stop.total': { en: 'Total: {n} of 500', af: 'Totaal: {n} van 500' },
  'g.pairs': { en: '{n} pairs', af: '{n} pare' },
  'g.moves': { en: 'Moves: {n}', af: 'Beurte: {n}' },
  'g.pairsleft': { en: 'Pairs: {a} of {b}', af: 'Pare: {a} van {b}' },
  'g.match.done': { en: 'All pairs found in {n} moves!', af: 'Alle pare gevind in {n} beurte!' },
  'g.match.lock': { en: 'Finish 6 pairs first', af: 'Voltooi eers 6 pare' },
  'g.card': { en: 'Card', af: 'Kaart' },
  'g.count3': { en: '3', af: '3' },
});
// Games that live in their own screen. soon:true shows a disabled "Coming soon" card; the feature agent sets soon:false
// (and the card then opens go(route)). Order here = order on the menu after the three built-in games.
const ROUTED = [
  { id: 'howlong', route: 'howlong', cls: 'g4', soon: false },
  { id: 'sayit', route: 'sayit', cls: 'g5', soon: false },
];
const rnd = Math.random;
const mod = (a, n) => ((a % n) + n) % n;
const lvl = () => Math.min(8, highestUnlocked());
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mode24 = (L) => L.mode24 || !!settings.get('mode24');
const wordsTxt = (total) => voice.phraseText(uiLang(), settings.get('style'), total);
const ICON = {
  howlong: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="30" cy="34" r="22" fill="#fff" stroke="currentColor" stroke-width="5"/><path d="M30 34 V20 M30 34 L38 40" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M50 8 A26 26 0 0 1 58 24 M58 24 L51 22 M58 24 L60 17" stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
  sayit: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="22" y="6" width="20" height="34" rx="10" fill="#fff" stroke="currentColor" stroke-width="5"/><path d="M12 30 C12 44 20 50 32 50 C44 50 52 44 52 30 M32 50 V60 M22 60 H42" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/></svg>',
  beat: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="36" r="22" fill="#fff" stroke="currentColor" stroke-width="5"/><path d="M32 36 V22 M32 36 L42 42 M24 8 h16" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
  match: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="12" width="24" height="34" rx="6" fill="#fff" stroke="currentColor" stroke-width="5"/><rect x="34" y="18" width="24" height="34" rx="6" fill="currentColor" stroke="currentColor" stroke-width="5"/><circle cx="18" cy="29" r="7" fill="none" stroke="currentColor" stroke-width="4"/></svg>',
  stop: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M22 6 H42 L58 22 V42 L42 58 H22 L6 42 V22Z" fill="#fff" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M32 18 V32 L42 38" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/></svg>',
};
function miniClock(total) {
  const m = total % 60, h = (total / 60) % 12;
  const nums = Array.from({ length: 12 }, (_, i) => { const a = (i + 1) * Math.PI / 6, x = Math.sin(a) * 33, y = -Math.cos(a) * 33; return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" dy=".36em">${i + 1}</text>`; }).join('');
  const ticks = Array.from({ length: 60 }, (_, i) => { const a = i * Math.PI / 30, r1 = i % 5 === 0 ? 41 : 43; return `<line x1="${(Math.sin(a) * r1).toFixed(1)}" y1="${(-Math.cos(a) * r1).toFixed(1)}" x2="${(Math.sin(a) * 46).toFixed(1)}" y2="${(-Math.cos(a) * 46).toFixed(1)}"/>`; }).join('');
  return `<svg class="mini" viewBox="-52 -52 104 104" aria-hidden="true"><circle r="49" fill="#FFFDF5" stroke="#1F2A55" stroke-width="4"/><g class="mt">${ticks}</g><g class="mnum">${nums}</g>` +
    `<g transform="rotate(${h * 30})"><line class="mh" x1="0" y1="3" x2="0" y2="-24" stroke="#FF5A5F" stroke-width="6" stroke-linecap="round"/><g class="swd mw-h">${handArt('round', 24, 0.11)}</g></g><g transform="rotate(${m * 6})"><line class="mh" x1="0" y1="4" x2="0" y2="-35" stroke="#2F6BFF" stroke-width="4" stroke-linecap="round"/><g class="swd mw-m">${handArt('point', 35, 0.11)}</g></g>` +
    `<circle r="4" fill="#1F2A55"/></svg>`;
}

registerScreen('games', {
  mount(el) {
    let view = 'menu', stop = null, alive = true, offUi = null;
    const self = this;
    el.appendChild(makeHeader({ titleKey: 'g.title', onBack: () => { if (view === 'menu') go('home'); else { endGame(); menu(); } } }));
    const main = document.createElement('main'); main.className = 'games'; el.appendChild(main);
    const $ = (s) => main.querySelector(s);
    function endGame() { if (stop) { stop(); stop = null; } voice.stop(); }

    // ================= MENU =================
    function menu() {
      view = 'menu'; el.classList.remove('fit'); main.className = 'games gmenu';
      const b = store.get('games.beat', {}), m = store.get('games.match', {}), s = store.get('games.stop', {});
      const card = (id, cls, best) => `<button type="button" class="btn gcard ${cls}" data-g="${id}">${ICON[id]}<span class="gc-t" data-i18n="g.${id}"></span><span class="gc-d" data-i18n="g.${id}.d"></span><span class="gc-b">${best ? t('g.best', { n: best }) : t('g.new')}</span></button>`;
      const routed = (x) => `<button type="button" class="btn gcard ${x.cls}${x.soon ? ' soon' : ''}" data-g="${x.id}" data-route="${x.route}" ${x.soon ? 'disabled' : ''}>${ICON[x.id]}<span class="gc-t" data-i18n="g.${x.id}"></span><span class="gc-d" data-i18n="g.${x.id}.d"></span><span class="gc-b">${x.soon ? t('g.soon') : (store.get('games.' + x.id, {}).best ? t('g.best', { n: store.get('games.' + x.id, {}).best }) : t('g.new'))}</span></button>`;
      main.innerHTML = card('beat', 'g1', b.best) + card('match', 'g2', m.p6 && m.p6.best ? m.p6.best + ' / ' + (m.p8 && m.p8.best ? m.p8.best : '-') : 0) + card('stop', 'g3', s.best) + ROUTED.map(routed).join('');
      main.querySelectorAll('.gcard').forEach((c) => c.addEventListener('click', () => { const f = { beat, match: matchMenu, stop: stopGame }[c.dataset.g]; if (f) f(); else if (c.dataset.route) go(c.dataset.route); }));
      applyDom(main);
    }

    // ================= BEAT THE CLOCK =================
    function beat() {
      view = 'beat'; el.classList.add('fit'); main.className = 'games gplay'; const n = lvl(), L = Q.LEVELS[n - 1];
      main.innerHTML = `<div class="gbar"><div class="gscore">${t('g.score')}: <b class="sc">0</b></div><div class="gtimer"><i></i></div><div class="gtime"><b class="tm">60</b>s</div></div>
        <div class="qgrid"><section class="qstage"><div class="qclockbox"><div class="qclockslot"></div></div></section>
        <section class="qsidebar"><div class="qprompt"><div class="qp-label">${t('g.beat.set')}</div><div class="bigdig">--:--</div></div><div class="gcount"></div><div class="qbtns"><button type="button" class="btn qskip">${t('g.skip')}</button></div></section></div>`;
      const clock = createClock($('.qclockslot'), { view: settings.get('view') });
      clock.setHelpers(Object.assign({}, L.helpers, { handles: true })); clock.setSnap(L.snap); clock.setLocked({ minute: !!L.lockMinute });
      clock.setLabels({ quarters: [t('clock.q1'), t('clock.q2'), t('clock.q3'), t('clock.q4')], past: t('clock.past'), to: t('clock.to') });
      let score = 0, streak = 0, target = 0, running = false, raf = 0, t0 = 0, used = new Set(), iv = 0, startT = 0, wrongN = 0, lastWrong = -1, explained = false, xp = null, loopFn = null;
      const sc = $('.sc'), tm = $('.tm'), bar = $('.gtimer i'), big = $('.bigdig'), cnt = $('.gcount');
      clock.setInteractive(false);
      const newTarget = () => {
        if (used.size > 30) used.clear(); target = Q.pickTime(L, rnd, used); used.add(target % 720);
        startT = Q.startTimeFor(L, target, rnd); wrongN = 0; lastWrong = -1; explained = false; clock.setHelpers(Object.assign({}, L.helpers, { handles: true })); clock.setGhost(null); clock.setTime(startT, { silent: true }); big.textContent = Q.fmtDigital(target, mode24(L));
      };
      const unsub = clock.on('settle', () => {
        if (!running) return;
        const cur = clock.getTime();
        if (Q.classifySet(cur, target) === 'correct') { score++; streak++; sc.textContent = score; sfx.correct(streak); { const sp = streak === 3 || streak % 5 === 0, pr = praise.give({ streak, first: false }, { speak: sp }); cnt.textContent = pr.text; cnt.classList.add('gpraise'); clearTimeout(cnt._t); cnt._t = setTimeout(() => { cnt.textContent = ''; cnt.classList.remove('gpraise'); }, 1100); } big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); newTarget(); }
        else if (Q.explainsAt(n) && !explained && cur % 720 !== lastWrong) { lastWrong = cur % 720; if (++wrongN >= 3) explainNow(cur); }   // the same clock wrong three times (levels 1-4)
      });
      // pause the 60 seconds, explain, then give the child one more go with every helper on (the point still counts, the streak does not)
      function explainNow(cur) {
        explained = true; running = false; cancelAnimationFrame(raf); const paused = performance.now(); clock.setInteractive(false); streak = 0;
        xp = explainMistake({ target, answer: cur, type: 'set', style: settings.get('style'), onClose: () => {
          xp = null; if (!alive || view !== 'beat') return;
          t0 += performance.now() - paused; running = true; clock.setInteractive(true);
          clock.setHelpers({ quarters: true, halves: true, slice: true, hourZone: true, minuteNumbers: 'all', hourNumbers: 'all', fives: L.snap >= 5, handles: true }); clock.setGhost(target); clock.setTime(startT, { silent: true });
          raf = requestAnimationFrame(loopFn);
        } });
      }
      $('.qskip').addEventListener('click', () => { if (running) { streak = 0; newTarget(); } });
      cnt.innerHTML = `<button type="button" class="btn btn-big gstart">${t('g.start')}</button>`;
      cnt.querySelector('.gstart').addEventListener('click', () => {
        cnt.innerHTML = ''; voice.sayKey('say.go'); let c = 3; cnt.innerHTML = '<div class="bignum">3</div>'; sfx.tock();
        iv = setInterval(() => { if (!alive) return clearInterval(iv); c--; if (c > 0) { cnt.firstChild.textContent = c; sfx.tock(); } else { clearInterval(iv); cnt.innerHTML = ''; go_(); } }, 700);
      });
      function go_() {
        running = true; clock.setInteractive(true); newTarget(); t0 = performance.now(); sfx.bell();
        loopFn = () => { if (!running) return; const left = Math.max(0, 60 - (performance.now() - t0) / 1000); tm.textContent = Math.ceil(left); bar.style.width = (left / 60 * 100) + '%'; bar.classList.toggle('low', left < 10); if (left <= 0) return end(); raf = requestAnimationFrame(loopFn); };
        raf = requestAnimationFrame(loopFn);
      }
      function end() {
        running = false; clock.setInteractive(false); sfx.fanfare(); voice.sayKey('say.timeup');
        const old = store.get('games.beat', {}), rec = score > (old.best || 0) && score > 0; store.set('games.beat', { best: Math.max(old.best || 0, score), last: score, plays: (old.plays || 0) + 1 });
        const st = Math.min(5, Math.ceil(score / 3)); awardStars(st); awardSticker('boat'); if (score >= 10) awardSticker('kite');
        cnt.innerHTML = `<div class="gres"><h2>${t('g.beat.result', { n: score })}</h2>${rec ? `<div class="sum-rec">${t('g.record')}</div>` : ''}<p>${t('g.stars', { n: st })}</p><div class="sum-b"><button class="btn gm" type="button">${t('g.menu')}</button><button class="btn btn-big ga" type="button">${t('g.again')}</button></div></div>`;
        if (rec) { confetti(main, 70); setTimeout(() => voice.sayKey('say.newrecord'), 1400); }
        cnt.querySelector('.gm').addEventListener('click', () => { endGame(); menu(); }); cnt.querySelector('.ga').addEventListener('click', () => { endGame(); beat(); });
      }
      stop = () => { running = false; cancelAnimationFrame(raf); clearInterval(iv); unsub(); if (xp) { xp.close(); xp = null; } clock.destroy(); };
    }

    // ================= TIME MATCH =================
    function matchMenu() {
      view = 'matchmenu'; el.classList.remove('fit'); main.className = 'games gmenu';
      const m = store.get('games.match', {}), ok8 = !!(m.p6 && m.p6.done);
      main.innerHTML = `<button type="button" class="btn gcard g2 p6">${ICON.match}<span class="gc-t">${t('g.pairs', { n: 6 })}</span><span class="gc-b">${m.p6 && m.p6.best ? t('g.best', { n: m.p6.best }) : t('g.new')}</span></button>
        <button type="button" class="btn gcard g2 p8" ${ok8 ? '' : 'disabled'}>${ICON.match}<span class="gc-t">${t('g.pairs', { n: 8 })}</span><span class="gc-b">${ok8 ? (m.p8 && m.p8.best ? t('g.best', { n: m.p8.best }) : t('g.new')) : t('g.match.lock')}</span></button>`;
      main.querySelector('.p6').addEventListener('click', () => match(6)); main.querySelector('.p8').addEventListener('click', () => match(8));
    }
    function match(pairs) {
      view = 'match'; el.classList.add('fit'); main.className = 'games gplay gmatch'; const n = Math.min(lvl(), 6), L = Q.LEVELS[n - 1], used = new Set();
      const times = []; while (times.length < pairs) { const tt = Q.pickTime(L, rnd, used); used.add(tt % 720); times.push(tt); }
      const cards = shuffle(times.flatMap((tt, i) => [{ pair: i, kind: 'clock', total: tt }, { pair: i, kind: rnd() < 0.5 ? 'digital' : 'words', total: tt }]));
      main.innerHTML = `<div class="gbar"><div>${t('g.moves', { n: 0 }).replace('0', '<b class="mv">0</b>')}</div><div>${t('g.pairsleft', { a: 0, b: pairs }).replace('0', '<b class="pl">0</b>')}</div></div><div class="mgrid p${pairs}"></div><div class="gcount"></div>`;
      const grid = $('.mgrid'), face = (c) => (c.kind === 'clock' ? miniClock(c.total) : c.kind === 'digital' ? `<span class="mdig">${Q.fmtDigital(c.total, mode24(L))}</span>` : `<span class="mwords">${wordsTxt(c.total)}</span>`);
      grid.innerHTML = cards.map((c, i) => `<button type="button" class="mcard" data-i="${i}" aria-label="${t('g.card')} ${i + 1}"><span class="mfront"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" stroke-width="4"/><path d="M20 20V11M20 20l6 3" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></span><span class="mback ${c.kind}">${face(c)}</span></button>`).join('');
      let open = [], found = 0, moves = 0, busy = false, streak = 0, wrongOf = {}, xpM = null;
      stop = () => { if (xpM) { xpM.close(); xpM = null; } }; const mv = $('.mv'), pl = $('.pl'); pl.textContent = 0;
      grid.addEventListener('click', (ev) => {
        const b = ev.target.closest('.mcard'); if (!b || busy || b.classList.contains('up') || b.classList.contains('gone')) return;
        b.classList.add('up'); sfx.pop(); open.push(+b.dataset.i);
        if (open.length < 2) return;
        moves++; mv.textContent = moves; busy = true; const [a, c] = open.map((i) => cards[i]); const ba = grid.children[open[0]], bc = grid.children[open[1]]; open = [];
        if (a.pair === c.pair) {
          streak++; found++; pl.textContent = found; setTimeout(() => { ba.classList.add('gone'); bc.classList.add('gone'); sfx.correct(streak); voice.sayTime(a.total, { style: settings.get('style') }); busy = false; if (found === pairs) win(); }, 450);
        } else {
          streak = 0; const ia = +ba.dataset.i, ic = +bc.dataset.i; wrongOf[ia] = (wrongOf[ia] || 0) + 1; wrongOf[ic] = (wrongOf[ic] || 0) + 1;
          setTimeout(() => {
            sfx.wrong(); ba.classList.remove('up'); bc.classList.remove('up');
            // the same card in a wrong pair three times (levels 1-4): look at its time together, then carry on
            const hit = wrongOf[ia] >= 3 ? ia : wrongOf[ic] >= 3 ? ic : -1;
            if (hit >= 0 && Q.explainsAt(n)) { wrongOf[ia] = wrongOf[ic] = 0; xpM = explainMistake({ target: cards[hit].total, answer: cards[hit].total, type: 'read', style: settings.get('style'), onClose: () => { xpM = null; busy = false; } }); }
            else busy = false;
          }, 1000);
        }
      });
      function win() {
        const lim = pairs === 6 ? [9, 13] : [13, 19], st = moves <= lim[0] ? 3 : moves <= lim[1] ? 2 : 1, key = 'p' + pairs;
        store.update('games.match', (m) => { m = m || {}; const o = m[key] || {}; m[key] = { done: true, best: o.best ? Math.min(o.best, moves) : moves }; return m; });
        awardStars(st); awardSticker('boat'); if (pairs === 8) awardSticker('cat'); sfx.fanfare(); confetti(main, 70);
        $('.gcount').innerHTML = `<div class="gres"><h2>${t('g.match.done', { n: moves })}</h2><p>${'★'.repeat(st)}</p><div class="sum-b"><button class="btn gm" type="button">${t('g.menu')}</button><button class="btn btn-big ga" type="button">${t('g.again')}</button></div></div>`;
        $('.gm').addEventListener('click', menu); $('.ga').addEventListener('click', () => (pairs === 6 && st === 3 && (store.get('games.match', {}).p6 || {}).done ? matchMenu() : match(pairs)));
      }
    }

    // ================= STOP THE CLOCK =================
    function stopGame() {
      view = 'stop'; el.classList.add('fit'); main.className = 'games gplay'; const n = lvl(), L = Q.LEVELS[n - 1], ROUNDS = 5, SPEED = [8, 11, 14, 18, 22];
      main.innerHTML = `<div class="gbar"><div class="rd"></div><div class="gscore">${t('g.score')}: <b class="sc">0</b></div></div>
        <div class="qgrid"><section class="qstage"><div class="qclockbox"><div class="qclockslot"></div></div></section>
        <section class="qsidebar"><div class="qprompt"><div class="qp-label">${t('g.stop.target')}</div><div class="bigdig">--:--</div></div><div class="qfeed empty"><div class="qfeed-t"></div></div>
        <button type="button" class="stopbtn" disabled>${t('g.stopbtn')}</button><div class="gcount"></div></section></div>`;
      const clock = createClock($('.qclockslot'), { view: settings.get('view') });
      clock.setHelpers(Object.assign({}, L.helpers, { handles: false })); clock.setInteractive(false);
      let r = 0, total = 0, raf = 0, pos = 0, target = 0, speed = 8, last = 0, running = false, lastTick = -1;
      const btn = $('.stopbtn'), feedEl = $('.qfeed-t'), big = $('.bigdig'), used = new Set();
      function round() {
        if (r >= ROUNDS) return finish();
        speed = SPEED[r]; target = Q.pickTime(Object.assign({}, L, { minutes: L.snap >= 5 ? L.minutes : Array.from({ length: 12 }, (_, i) => i * 5).concat([7, 13, 22, 38, 47, 53]) }), rnd, used); used.add(target % 720);
        pos = target - speed * 3; $('.rd').textContent = t('g.round', { n: r + 1, total: ROUNDS }); big.textContent = Q.fmtDigital(target, mode24(L));
        feedEl.textContent = ''; $('.qfeed').classList.add('empty'); clock.setTime(Math.round(pos), { silent: true }); btn.disabled = true; $('.gcount').innerHTML = '';
        let c = 2; const cd = document.createElement('div'); cd.className = 'bignum'; cd.textContent = '2'; $('.gcount').appendChild(cd); sfx.tock();
        const iv = setInterval(() => { if (!alive) return clearInterval(iv); c--; if (c > 0) { cd.textContent = c; sfx.tock(); } else { clearInterval(iv); cd.remove(); begin(); } }, 600); stopIv = iv;
      }
      let stopIv = 0;
      function begin() { running = true; btn.disabled = false; last = performance.now(); raf = requestAnimationFrame(tick); btn.focus(); }
      function tick(now) {
        if (!running) return; pos += speed * (now - last) / 1000; last = now;
        const p = Math.round(pos); clock.setTime(p, { silent: true }); if (Math.floor(pos / 5) !== lastTick) { lastTick = Math.floor(pos / 5); sfx.tick(); }
        if (pos > target + 90) return halt(true); raf = requestAnimationFrame(tick);
      }
      function halt(late) {
        if (!running) return; running = false; cancelAnimationFrame(raf); btn.disabled = true;
        const d = Math.abs(Math.round(pos) - target), pts = late ? 0 : Math.max(0, 100 - d * 8); total += pts; $('.sc').textContent = total;
        $('.qfeed').classList.remove('empty'); $('.qfeed').className = 'qfeed ' + (pts >= 80 ? 'good' : 'bad');
        feedEl.textContent = late ? t('g.stop.late') : d === 0 ? t('g.stop.perfect', { n: pts }) : t('g.stop.off', { d, n: pts });
        if (pts >= 80) sfx.correct(d === 0 ? 3 : 1); else sfx.wrong();
        r++; setTimeout(() => { if (alive && view === 'stop') round(); }, 1700);
      }
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); halt(false); });
      btn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); halt(false); } });
      function finish() {
        const old = store.get('games.stop', {}), rec = total > (old.best || 0); store.set('games.stop', { best: Math.max(old.best || 0, total), last: total, plays: (old.plays || 0) + 1 });
        const st = total >= 350 ? 3 : total >= 250 ? 2 : 1; awardStars(st); awardSticker('boat'); if (total >= 400) awardSticker('cactus'); sfx.fanfare();
        $('.gcount').innerHTML = `<div class="gres"><h2>${t('g.stop.total', { n: total })}</h2>${rec ? `<div class="sum-rec">${t('g.record')}</div>` : ''}<p>${t('g.stars', { n: st })}</p><div class="sum-b"><button class="btn gm" type="button">${t('g.menu')}</button><button class="btn btn-big ga" type="button">${t('g.again')}</button></div></div>`;
        if (rec) confetti(main, 60);
        $('.gm').addEventListener('click', () => { endGame(); menu(); }); $('.ga').addEventListener('click', () => { endGame(); stopGame(); });
      }
      stop = () => { running = false; cancelAnimationFrame(raf); clearInterval(stopIv); clock.destroy(); };
      round();
    }

    offUi = onUiLang(() => { if (view === 'menu') menu(); });
    self._cleanup = () => { alive = false; endGame(); if (offUi) offUi(); };
    menu();
  },
  unmount() { if (this._cleanup) this._cleanup(); },
});
