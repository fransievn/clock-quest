/* quest.js - the Quest: level map, question engine, feedback, scoring. Registers screen 'quest'.
 * Pure logic (levels table, question making, answer classification, stars) lives in qlogic.js.
 * Stored progress: 'quest.levels' (rewards.js), 'quest.mistakes' {swapped,hour,minute,toTimes}.
 */
import { registerScreen, go, settings, store, makeHeader, uiLang, langs } from './main.js';
import { createClock } from './clock.js';
import { createDigital } from './digital.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import { tikSvg } from './tik.js';
import './cert-lock.js';   // strings for the certificate offer on the level-8 summary
import * as Q from './qlogic.js';
import { explainMistake } from './explain.js';
import * as praise from './praise.js';
import { awardStars, awardSticker, confetti, levelState, isUnlocked, highestUnlocked, saveLevelResult, stickerSvg } from './rewards.js';

addStrings({
  'q.title': { en: 'Quest', af: 'Soektog' },
  'q.map.hint': { en: 'Win 15 of 24 stars to open the next level.', af: 'Wen 15 van 24 sterre om die volgende vlak oop te maak.' },
  'q.level': { en: 'Level {n}', af: 'Vlak {n}' },
  'q.locked': { en: 'Win 15 stars on level {n} to open this one.', af: 'Wen 15 sterre op vlak {n} om hierdie een oop te maak.' },
  'q.go': { en: 'Go!', af: 'Kom ons gaan!' },
  'q.cancel': { en: 'Not now', af: 'Nie nou nie' },
  'q.practice': { en: 'Practise my tricky ones', af: 'Oefen my moeilike vrae' },
  'q.practice.sub': { en: 'Questions about what you miss most', af: 'Vrae oor wat jy die meeste mis' },
  'q.practice.title': { en: 'Tricky ones', af: 'Moeilike vrae' },
  'q.lv1.d': { en: "Set the clock to o'clock times. Shadow hands show you where to go.", af: 'Stel die horlosie op heel ure. Skadu-wysers wys jou waarheen.' },
  'q.lv2.d': { en: 'Now half past too. The shadow hands help on the first two.', af: 'Nou ook half-ure. Die skadu-wysers help met die eerste twee.' },
  'q.lv3.d': { en: 'Quarter past and quarter to. You will also read clocks!', af: 'Kwart oor en kwart voor. Jy lees ook horlosies!' },
  'q.lv4.d': { en: 'Counting in fives. The digital clock hides until you check.', af: 'Tel in vywe. Die digitale horlosie kruip weg tot jy toets.' },
  'q.lv5.d': { en: 'Any minute! Watch out for tricky wrong answers.', af: 'Enige minuut! Pasop vir skelm verkeerde antwoorde.' },
  'q.lv6.d': { en: 'Mostly "to" times. Sometimes you only listen!', af: 'Meestal "voor"-tye. Soms luister jy net!' },
  'q.lv7.d': { en: 'No minute numbers any more. Use the tick marks.', af: 'Geen minuutgetalle meer nie. Gebruik die merkies.' },
  'q.lv8.d': { en: 'Only 12, 3, 6 and 9, with the 24-hour clock. Can you work out what time it will be later?', af: 'Net 12, 3, 6 en 9, met die 24-uur-horlosie. Kan jy uitwerk hoe laat dit later sal wees?' },
  'q.lv9': { en: 'Roman Ruins', af: 'Romeinse Ruïnes' },
  'q.lv10': { en: 'Blank Peak', af: 'Leë Piek' },
  'q.lv9.d': { en: 'The hour numbers are Roman numerals now: I, II, III, IV... Can you still read the time?', af: 'Die uurgetalle is nou Romeinse syfers: I, II, III, IV... Kan jy nog die tyd lees?' },
  'q.lv10.d': { en: 'No numbers at all! Only the tick marks. Count carefully.', af: 'Glad geen getalle nie! Net die merkies. Tel mooi.' },
  'q.bonus': { en: 'Bonus islands', af: 'Bonus-eilande' },
  'q.bonus.locked': { en: 'Pass level 8 to open the bonus islands.', af: 'Slaag vlak 8 om die bonus-eilande oop te maak.' },
  'q.set': { en: 'Set the clock to', af: 'Stel die horlosie op' },
  'q.read': { en: 'What time is it?', af: 'Hoe laat is dit?' },
  'q.match': { en: 'Which words match the clock?', af: 'Watter woorde pas by die horlosie?' },
  'q.listen': { en: 'Listen, then set the clock.', af: 'Luister, stel dan die horlosie.' },
  'q.future': { en: 'It is {time}. What time will it be in {n} minutes?', af: 'Dit is {time}. Hoe laat sal dit oor {n} minute wees?' },
  'q.replay': { en: 'Hear it again', af: 'Hoor weer' },
  'q.check': { en: 'Check', af: 'Is dit reg?' },
  'q.hint': { en: 'Hint', af: 'Wenk' },
  'q.next': { en: 'Next', af: 'Volgende' },
  'q.counter': { en: 'Question {n} of {total}', af: 'Vraag {n} van {total}' },
  'q.combo': { en: 'Combo x{n}', af: 'Kombo x{n}' },
  'q.good': { en: 'Well done!', af: 'Mooi so!' },
  'q.f.swapped': { en: 'Oops, the hands are swapped. The short hand shows the hour.', af: 'Oeps, die wysers is omgeruil. Die kort wyser wys die uur.' },
  'q.f.minuteRight': { en: 'The long hand is right. Now fix the short hand.', af: 'Die lang wyser is reg. Maak nou die kort wyser reg.' },
  'q.f.hourRight': { en: 'The short hand is right. Now fix the long hand.', af: 'Die kort wyser is reg. Maak nou die lang wyser reg.' },
  'q.f.try1': { en: 'Try again.', af: 'Probeer weer.' },
  'q.f.try2': { en: 'Almost! Have another go.', af: 'Amper! Probeer nog een keer.' },
  'q.f.show': { en: 'Let me show you.', af: 'Laat ek jou wys.' },
  'q.f.readSwapped': { en: 'Careful: the short hand shows the hour, the long hand shows the minutes.', af: 'Pasop: die kort wyser wys die uur, die lang wyser wys die minute.' },
  'q.f.readHour': { en: "Look at the short hand: which hour has it reached?", af: 'Kyk na die kort wyser: by watter uur is dit?' },
  'q.f.readTo': { en: 'Careful with "to" times: the short hand has not reached the next hour yet.', af: 'Pasop met "voor"-tye: die kort wyser het die volgende uur nog nie bereik nie.' },
  'q.f.readMin': { en: 'Look at the long hand and count the minutes.', af: 'Kyk na die lang wyser en tel die minute.' },
  'q.f.futureHour': { en: 'Check the hour: did the minutes pass 60?', af: 'Kyk na die uur: het die minute verby 60 gegaan?' },
  'q.hint.on': { en: 'The helpers are back on for this one.', af: 'Die helpers is weer aan vir hierdie een.' },
  'q.sum.title': { en: 'Round finished!', af: 'Rondte klaar!' },
  'q.sum.stars': { en: '{n} of {max} stars', af: '{n} van {max} sterre' },
  'q.sum.open': { en: 'You opened the next level!', af: 'Jy het die volgende vlak oopgemaak!' },
  'q.sum.done': { en: 'Level complete!', af: 'Vlak voltooi!' },
  'q.sum.more': { en: 'Almost there! You need {need} stars to pass. Try again!', af: 'Amper daar! Jy het {need} sterre nodig. Probeer weer!' },
  'q.sum.record': { en: 'New best!', af: 'Nuwe beste!' },
  'q.sum.again': { en: 'Play again', af: 'Speel weer' },
  'q.sum.map': { en: 'Map', af: 'Kaart' },
  'q.sum.next': { en: 'Next level', af: 'Volgende vlak' },
  'q.leave': { en: 'Map', af: 'Kaart' },
  'q.vol': { en: 'Question', af: 'Vraag' },
});

const CAT_MIN = 3; // total recorded mistakes before "Practise my tricky ones" appears
const rnd = Math.random;
export const getMistakes = () => store.get('quest.mistakes', {});
function addMistake(cat) { store.update('quest.mistakes', (m) => { m = m || {}; m[cat] = (m[cat] || 0) + 1; return m; }); }
const totalMistakes = () => Object.values(getMistakes()).reduce((s, v) => s + v, 0);
const perRound = () => Math.max(4, Math.min(12, +settings.get('perRound') || 8));
const BONUS = [9, 10];   // bonus islands: open once level 8 is passed; they do not count for the certificate
const bonusOpen = () => (((levelState()[8] || {}).medal) || 0) >= 1;
const NODES = [[22, 90], [70, 80], [28, 67], [72, 55], [27, 43], [71, 32], [30, 21], [60, 9]];

const SK = (clip) => clip.replace(/^ui_/, 'say.');   // recorded-clip id -> string key
// the words for a time, one line per chosen language (main first)
function wordsHtml(total) { const L = langs(); return L.map((l) => voice.wordsHtml(l, settings.get('style'), total, { tag: L.length > 1 })).join(''); }
const wordsText = (total) => voice.phraseText(uiLang(), settings.get('style'), total);

registerScreen('quest', {
  mount(el, params) {
    const self = this; let view = 'map', R = null, offUi = null, advTimer = null, alive = true;
    el.appendChild(makeHeader({ titleKey: 'q.title', onBack: () => { if (view === 'map') go('home'); else leaveRound(); } }));
    const main = document.createElement('main'); main.className = 'quest'; el.appendChild(main);
    const mode24 = (L) => L.mode24 || !!settings.get('mode24');

    function leaveRound() { teardownRound(); showMap(); }
    function teardownRound() { clearTimeout(advTimer); voice.stop(); if (R && R.xp) { R.xp.close(); R.xp = null; } if (R) { R.clock && R.clock.destroy(); R.digital && R.digital.destroy(); R.offs && R.offs.forEach((f) => f()); } }

    // ================= MAP =================
    function showMap() {
      view = 'map'; R = null; el.classList.remove('fit'); main.className = 'quest qmapview';
      const lv = levelState(), best = highestUnlocked(), pts = NODES.map(([x, y]) => [x * 6, y * 7.6]);
      let d = `M${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], my = (y0 + y1) / 2; d += ` C${x0} ${my} ${x1} ${my} ${x1} ${y1}`; }
      main.innerHTML = `<section class="qside-map"><div class="qtik">${tikSvg({ mood: 'happy' })}</div><p class="qhint" data-i18n="q.map.hint"></p><div class="qpractice"></div></section>
        <section class="qmap"><svg viewBox="0 0 600 760" aria-hidden="true" preserveAspectRatio="none"><path class="road-bg" d="${d}"/><path class="road" d="${d}"/></svg>${NODES.map(([x, y], i) => {
          const n = i + 1, un = isUnlocked(n), m = (lv[n] || {}).medal || 0;
          return `<button type="button" class="lnode ${un ? 'open' : 'closed'} ${n === best && !m ? 'current' : ''} lv${n}" style="left:${x}%;top:${y}%" data-n="${n}" aria-label="${t('q.level', { n })}: ${t('q.lv' + n)}">` +
            `<span class="ln-c">${un ? n : '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'}</span><span class="ln-t">${t('q.lv' + n)}</span>` +
            `<span class="ln-s">${[1, 2, 3].map((k) => `<i class="${k <= m ? 'on' : ''}"></i>`).join('')}</span></button>`; }).join('')}</section>
        <section class="qbonus"><h3>${t('q.bonus')}</h3><div class="qbonus-row">${BONUS.map((n) => { const un = bonusOpen(), m = (lv[n] || {}).medal || 0;
          return `<button type="button" class="btn qbtn ${un ? 'open' : 'closed'}" data-n="${n}" aria-label="${t('q.bonus')}: ${t('q.lv' + n)}"><b>${t('q.lv' + n)}</b><span class="ln-s">${[1, 2, 3].map((k) => `<i class="${k <= m ? 'on' : ''}"></i>`).join('')}</span></button>`; }).join('')}</div>${bonusOpen() ? '' : `<p class="qbonus-hint">${t('q.bonus.locked')}</p>`}</section>`;
      const pr = main.querySelector('.qpractice');
      if (totalMistakes() >= CAT_MIN) {
        pr.innerHTML = `<button type="button" class="btn btn-big btn-practice"><span data-i18n="q.practice"></span></button><small data-i18n="q.practice.sub"></small>`;
        pr.querySelector('button').addEventListener('click', () => intro(Math.max(1, best), true));
      }
      main.querySelectorAll('.qbtn').forEach((b) => b.addEventListener('click', () => {
        const n = +b.dataset.n;
        if (!bonusOpen()) { sfx.wrong(); flashMsg(t('q.bonus.locked')); return; }
        intro(n, false);
      }));
      main.querySelectorAll('.lnode').forEach((b) => b.addEventListener('click', () => {
        const n = +b.dataset.n;
        if (!isUnlocked(n)) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); sfx.wrong(); flashMsg(t('q.locked', { n: n - 1 })); return; }
        intro(n, false);
      }));
      applyDom(main);
    }
    function flashMsg(msg) {
      let m = main.querySelector('.qflash'); if (!m) { m = document.createElement('div'); m.className = 'qflash'; m.setAttribute('role', 'status'); main.appendChild(m); }
      m.textContent = msg; m.classList.add('show'); clearTimeout(flashMsg.t); flashMsg.t = setTimeout(() => m.classList.remove('show'), 2600);
    }
    function intro(n, practice) {
      const L = Q.LEVELS[n - 1], box = document.createElement('div'); box.className = 'modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
      box.innerHTML = `<div class="modal-card"><div class="mc-n">${practice ? t('q.practice.title') : t('q.level', { n })}</div><h2>${t('q.lv' + n)}</h2><p>${practice ? t('q.practice.sub') : t('q.lv' + n + '.d')}</p>
        <div class="mc-b"><button type="button" class="btn mc-no">${t('q.cancel')}</button><button type="button" class="btn btn-big mc-go">${t('q.go')}</button></div></div>`;
      main.appendChild(box); box.querySelector('.mc-go').focus();
      box.querySelector('.mc-no').addEventListener('click', () => box.remove());
      box.querySelector('.mc-go').addEventListener('click', () => { box.remove(); startRound(n, practice); });
    }

    // ================= ROUND =================
    async function startRound(n, practice) {
      if (!alive) return;
      view = 'round'; el.classList.add('fit'); main.className = 'quest qround'; voice.warm();
      const L = Q.LEVELS[n - 1], N = perRound(), used = new Set(), cats = practice ? Q.weakest(getMistakes(), 2) : [];
      const qs = []; for (let i = 0; i < N; i++) { const q = Q.makeQuestion(L, rnd, { exclude: used, category: practice && cats.length ? cats[i % cats.length] : null }); q.idx = i; qs.push(q); }
      R = { n, L, N, practice, qs, pos: 0, retry: [], stars: 0, combo: 0, cur: null, offs: [], results: Array(N).fill(null), misses: 0, hinted: false, busy: false, hintCls: null };
      main.innerHTML = `<div class="qbar"><div class="qdots" role="progressbar"></div><div class="qcount"></div><div class="qcombo" hidden></div><div class="qstarsum">0 ★</div></div>
        <div class="qgrid"><section class="qstage"><div class="qclockbox"><div class="qclockslot"></div></div></section>
        <section class="qsidebar">
          <div class="qprompt"><div class="qp-label"></div><div class="qp-main"></div><button type="button" class="btn qreplay"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg><span data-i18n="q.replay"></span></button></div>
          <div class="dpanel qdig"><div class="digslot"></div></div>
          <div class="qchoices"></div>
          <div class="qfeed" aria-live="polite"><div class="qfeed-t"></div></div>
          <div class="qbtns"><button type="button" class="btn btn-big qcheck" data-i18n="q.check"></button><button type="button" class="btn qhint" data-i18n="q.hint" hidden></button><button type="button" class="btn btn-big qnext" data-i18n="q.next" hidden></button></div>
        </section></div>`;
      const q = (s) => main.querySelector(s);
      R.clock = createClock(q('.qclockslot'), { view: settings.get('view') });
      R.digital = createDigital(q('.digslot'), { mode: mode24(L) ? '24' : '12', editable: false });
      R.clock.setSnap(L.snap);
      R.offs.push(R.clock.on('settle', onSettle), R.clock.on('change', ({ total }) => { if (R.cur && (R.cur.type === 'set' || R.cur.type === 'listen')) { R.digital.setTime(total); if (!R.busy && R.L.snap < 60) sfx.tick(); } }));
      q('.qcheck').addEventListener('click', onCheck); q('.qhint').addEventListener('click', onHint); q('.qnext').addEventListener('click', advance);
      q('.qreplay').addEventListener('click', () => speakQuestion());
      R.offs.push(onUiLang(() => { if (view === 'round' && R) { renderPrompt(); renderCounter(); applyDom(main); R.clock.setLabels({ quarters: [t('clock.q1'), t('clock.q2'), t('clock.q3'), t('clock.q4')], past: t('clock.past'), to: t('clock.to') }); } }));
      R.offs.push(settings.on((k) => { if (k === 'lang2' && view === 'round' && R) renderPrompt(); }));
      R.clock.setLabels({ quarters: [t('clock.q1'), t('clock.q2'), t('clock.q3'), t('clock.q4')], past: t('clock.past'), to: t('clock.to') });
      applyDom(main); nextQuestion();
    }
    const $ = (s) => main.querySelector(s);

    function renderDots() {
      const box = $('.qdots'); if (!box) return;
      box.innerHTML = R.results.map((r, i) => `<i class="${r === null ? '' : 'done s' + r} ${R.cur && R.cur.idx === i ? 'now' : ''}"></i>`).join('');
      box.setAttribute('aria-valuenow', R.results.filter((r) => r !== null).length); box.setAttribute('aria-valuemax', R.N);
      $('.qstarsum').textContent = R.stars + ' ★';
      const cb = $('.qcombo'); cb.hidden = R.combo < 2; cb.textContent = t('q.combo', { n: R.combo });
    }
    function renderCounter() { if (R && R.cur) $('.qcount').textContent = t('q.counter', { n: Math.min(R.cur.idx + 1, R.N), total: R.N }); }
    function feed(text, kind = '') { const f = $('.qfeed'); f.className = 'qfeed ' + kind; $('.qfeed-t').textContent = text || ''; f.classList.toggle('empty', !text); }

    function nextQuestion() {
      if (!alive || !R) return;
      let q = null; if (R.pos < R.qs.length) q = R.qs[R.pos++]; else if (R.retry.length) q = R.retry.shift();
      if (!q) return finish();
      startQuestion(q);
    }
    function startQuestion(q) {
      const L = R.L, clock = R.clock; R.cur = q; R.misses = 0; R.hinted = false; R.busy = false; R.hintCls = null; R.digitalSeen = false;
      clearTimeout(advTimer); voice.stop(); feed('');
      const isSet = q.type === 'set' || q.type === 'listen';
      clock.setHelpers(Object.assign({}, L.helpers, { handles: true }));
      clock.setSnap(L.snap); clock.setLocked({ minute: !!L.lockMinute }); clock.setInteractive(isSet); clock.highlight(null);
      const ghostOn = isSet && (L.ghost === 'always' || (L.ghost === 'first2' && q.idx < 2));
      clock.setGhost(ghostOn ? q.target : null);
      if (isSet) clock.setTime(q.start, { silent: true }); else clock.setTime(q.type === 'future' ? q.start : q.target, { silent: true });
      const showDig = isSet && !(q.type === 'listen');
      $('.qdig').hidden = !showDig; R.digital.setMode(mode24(L) ? '24' : '12'); R.digital.setTime(isSet ? q.start : q.target);
      R.digital.setHidden(isSet && L.digital === 'hidden');
      $('.qchoices').innerHTML = ''; $('.qchoices').hidden = isSet;
      $('.qcheck').hidden = !isSet; $('.qhint').hidden = true; $('.qhint').classList.remove('glow'); $('.qnext').hidden = true; $('.qnext').classList.remove('pulse');
      if (!isSet) renderChoices();
      renderPrompt(); renderCounter(); renderDots(); applyDom(main);
      setTimeout(() => { if (R && R.cur === q) speakQuestion(); }, 250);
    }
    function renderPrompt() {
      const q = R.cur; if (!q) return; const L = R.L, lab = $('.qp-label'), mn = $('.qp-main');
      lab.textContent = ''; mn.className = 'qp-main';
      if (q.type === 'set') { lab.textContent = t('q.set'); mn.innerHTML = wordsHtml(q.target) + (mode24(L) ? `<div class="qp-dig">${Q.fmtDigital(q.target, true)}</div>` : ''); }
      else if (q.type === 'read') { lab.textContent = t('q.read'); mn.innerHTML = ''; }
      else if (q.type === 'match') { lab.textContent = t('q.match'); mn.innerHTML = ''; }
      else if (q.type === 'listen') { lab.textContent = t('q.listen'); mn.innerHTML = R.busy && R.done ? wordsHtml(q.target) : '<svg class="ear" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9a7 7 0 0 1 14 0c0 4-3 4-3 8a3 3 0 0 1-6 0"/><path d="M9 9a3 3 0 0 1 6 0"/></svg>'; }
      else if (q.type === 'future') { lab.textContent = ''; mn.innerHTML = `<span class="qfut">${t('q.future', { time: `<b>${Q.fmtDigital(q.start, mode24(L))}</b>`, n: `<b>${q.n}</b>` })}</span>`; }
      // re-render choices text in the right language
      if (R.cur.choices && !$('.qchoices').hidden) renderChoices(true);
    }
    function choiceLabel(c) {
      const q = R.cur;
      if (q.type === 'match') return wordsText(c.total);
      return Q.fmtDigital(c.total, mode24(R.L));
    }
    function renderChoices(keep) {
      const q = R.cur, box = $('.qchoices'); const old = keep ? Array.from(box.children).map((b) => ({ dis: b.disabled, cls: b.className })) : [];
      box.className = 'qchoices ' + (q.type === 'match' ? 'words' : 'nums');
      box.innerHTML = q.choices.map((c, i) => `<button type="button" class="btn choice" data-i="${i}">${choiceLabel(c)}</button>`).join('');
      box.querySelectorAll('.choice').forEach((b, i) => { if (old[i]) { b.disabled = old[i].dis; b.className = old[i].cls; } b.addEventListener('click', () => onChoice(+b.dataset.i)); });
    }
    function speakQuestion(cb) {
      const q = R.cur; if (!q) return;
      if (q.type === 'set' || q.type === 'listen') voice.say([{ key: 'say.setclock' }, { time: q.target }], { onEnd: cb });
      else voice.sayKey('say.whattime', { onEnd: cb });
    }

    // ---- answers
    function onSettle() {
      const q = R && R.cur; if (!q || R.busy || !(q.type === 'set' || q.type === 'listen')) return;
      if (R.L.auto && Q.classifySet(R.clock.getTime(), q.target) === 'correct') correct();
    }
    function onCheck() {
      const q = R.cur; if (!q || R.busy) return; R.digital.setHidden(false);
      const cls = Q.classifySet(R.clock.getTime(), q.target);
      if (cls === 'correct') return correct();
      const cats = Q.categoriesOf(cls, q.target); cats.forEach(addMistake);
      const msgs = { swapped: ['q.f.swapped', 'ui_hint_swapped'], hourOnly: ['q.f.minuteRight', 'ui_minute_right'], minuteOnly: ['q.f.hourRight', 'ui_hour_right'] };
      R.hintCls = cls; miss(msgs[cls], R.clock.getTime());
    }
    function onChoice(i) {
      const q = R.cur; if (!q || R.busy) return; const c = q.choices[i], btn = $('.qchoices').children[i];
      if (c.correct) { btn.classList.add('right'); return correct(); }
      addMistake(Q.categoryOfKind(c.kind)); btn.disabled = true; btn.classList.add('wrong');
      const k = c.kind, m = { swapped: ['q.f.readSwapped', 'ui_hint_swapped'], toTimes: ['q.f.readTo', 'ui_hint_hour'], hour: [q.type === 'future' ? 'q.f.futureHour' : 'q.f.readHour', 'ui_hint_hour'], minute: ['q.f.readMin', 'ui_hint_minute'] }[k] || ['q.f.try1', 'ui_try1'];
      R.hintCls = k; miss(m, c.total);
    }
    function miss(msg, wrongTotal) {
      R.misses++; R.combo = 0; sfx.wrong(); renderDots();
      const wrapper = $('.qclockbox'); wrapper.classList.remove('shake'); void wrapper.offsetWidth; wrapper.classList.add('shake');
      // levels 1-4: the same question wrong three times (a 3-choice question: all its wrong choices) -> explain it, once per question
      const cq = R.cur, isSet = cq.type === 'set' || cq.type === 'listen', need = isSet ? 3 : Math.min(3, cq.choices.length - 1);
      if (Q.explainsAt(R.n) && !cq.explained && R.misses >= need && wrongTotal !== undefined) return openExplain(wrongTotal);
      if (R.misses >= 3) return showAnswer();
      let key = msg ? msg[0] : null, clip = msg ? msg[1] : null;
      if (!msg || key === 'q.f.try1') { key = R.misses === 1 ? 'q.f.try1' : 'q.f.try2'; clip = R.misses === 1 ? 'ui_try1' : 'ui_try2'; }
      feed(t(key), 'bad'); voice.sayKey(SK(clip));
      if (R.misses >= 2) { const h = $('.qhint'); h.hidden = false; h.classList.add('glow'); }
    }
    function openExplain(wrongTotal) {
      const q = R.cur; q.explained = true; R.busy = true; R.clock.setInteractive(false); clearTimeout(advTimer); voice.stop(); feed('');
      R.xp = explainMistake({ target: q.target, answer: wrongTotal, type: q.type, style: settings.get('style'), onClose: () => {
        R.xp = null; if (!R || R.cur !== q) return;
        R.busy = false; R.misses = 2;               // one more go; a wrong answer now shows the answer (as before)
        if (q.type === 'set' || q.type === 'listen') { R.clock.setTime(q.start, { silent: true }); R.digital.setTime(q.start); R.clock.setInteractive(true); }
        else { $('.qchoices').querySelectorAll('.choice').forEach((b) => { b.disabled = false; b.classList.remove('wrong'); }); }
        onHint();       // all helpers on: counts as a helped answer (1 star), exactly like the Hint button
      } });
    }
    function onHint() {
      if (R.busy || R.hinted) return; R.hinted = true; const h = $('.qhint'); h.classList.remove('glow'); h.disabled = true;
      const q = R.cur;
      R.clock.setHelpers({ quarters: true, halves: true, slice: true, hourZone: true, minuteNumbers: 'all', hourNumbers: 'all', fives: R.L.snap >= 5, handles: true });
      if (q.type === 'set' || q.type === 'listen') R.clock.setGhost(q.target);
      else { const wrong = Array.from($('.qchoices').children).filter((b, i) => !q.choices[i].correct && !b.disabled); if (wrong.length) { const b = wrong[Math.floor(rnd() * wrong.length)]; b.disabled = true; b.classList.add('wrong'); } }
      const cls = R.hintCls; const clip = cls === 'swapped' ? 'ui_hint_swapped' : (cls === 'hourOnly' || cls === 'hour' || cls === 'toTimes') ? 'ui_hint_hour' : 'ui_hint_minute';
      R.clock.highlight(clip === 'ui_hint_hour' ? 'hour' : 'minute'); setTimeout(() => R && R.clock && R.clock.highlight(null), 2500);
      feed(t('q.hint.on'), 'hint'); voice.sayKey(SK(clip));
    }
    function lockInput() {
      R.busy = true; R.clock.setInteractive(false); $('.qcheck').hidden = true; $('.qhint').hidden = true;
      $('.qchoices').querySelectorAll('button').forEach((b) => { b.disabled = true; });
    }
    function correct() {
      const q = R.cur; lockInput(); R.done = true;
      const first = R.misses === 0 && !R.hinted; R.combo = first ? R.combo + 1 : 0;
      let st = Q.starsFor({ tries: R.misses + 1, hinted: R.hinted }); if (q.retry) st = Math.min(1, st);
      R.stars += st; R.results[q.idx] = st; sfx.correct(R.combo);
      R.clock.setTime(q.target, { silent: true }); R.digital.setHidden(false); R.digital.setTime(q.target);
      if (q.type === 'listen') renderPrompt();
      R.clock.highlight('both'); setTimeout(() => R && R.clock && R.clock.highlight(null), 1400);
      const pr = praise.give({ streak: R.combo, first, helped: !first && (R.hinted || !!q.explained) }, { speak: false });
      feed(pr.text + ' ' + '★'.repeat(st), 'good'); renderDots(); popStars(st);
      const nx = $('.qnext'); nx.hidden = false; nx.classList.add('pulse');
      voice.sayKey(pr.key, { onEnd: () => { if (!R || R.cur !== q) return; voice.sayTime(q.target, { style: settings.get('style'), onEnd: () => { advTimer = setTimeout(() => { if (R && R.cur === q) advance(); }, 700); } }); } });
    }
    function popStars(n) {
      const box = $('.qclockbox'), p = document.createElement('div'); p.className = 'starpop'; p.textContent = '★'.repeat(n); box.appendChild(p); setTimeout(() => p.remove(), 1400);
    }
    function showAnswer() {
      const q = R.cur; lockInput(); R.results[q.idx] = 0;
      if (!q.retry) { R.retry.push(Object.assign({}, q, { retry: true })); }
      feed(t('q.f.show'), 'hint');
      R.clock.setHelpers({ quarters: true, minuteNumbers: 'all', hourNumbers: 'all', slice: true, hourZone: true });
      if (q.type === 'set' || q.type === 'listen') { R.clock.setGhost(q.target); R.clock.setTime(q.target, { animate: true, silent: true }); R.digital.setHidden(false); R.digital.setTime(q.target); }
      else { const i = q.choices.findIndex((c) => c.correct); $('.qchoices').children[i].classList.add('right'); }
      R.clock.highlight('both'); renderDots();
      const nx = $('.qnext'); nx.hidden = false; nx.classList.add('pulse');
      voice.sayKey('say.showme', { onEnd: () => { if (R && R.cur === q) voice.sayTime(q.target, { style: settings.get('style') }); } });
    }
    function advance() { clearTimeout(advTimer); voice.stop(); R.done = false; nextQuestion(); }

    // ---- end of round
    function finish() {
      view = 'summary'; const { n, N, stars, practice } = R, max = 3 * N, pass = Q.passMark(N);
      teardownRound(); R.clock = R.digital = null; el.classList.remove('fit'); main.className = 'quest qsummary';
      let info = { medal: Q.mapStars(stars, N), isNew: false, firstPass: false };
      if (!practice) info = saveLevelResult(n, stars, N);
      awardStars(stars);
      if (!practice && info.firstPass && n <= 8) awardSticker('level' + n);
      if (stars >= max) awardSticker('star'); if (practice) awardSticker('house');
      const passed = !practice && info.medal >= 1, nextOpen = passed && n < 8;
      main.innerHTML = `<div class="sum-card"><div class="sum-tik">${tikSvg({ mood: passed || practice ? 'wow' : 'happy' })}</div><h2>${t(practice ? 'q.practice.title' : 'q.lv' + n)}</h2>
        <div class="sum-stars">${[1, 2, 3].map((k) => `<svg viewBox="0 0 48 48" class="big-star ${k <= (practice ? Q.mapStars(stars, N) || (stars > 0 ? 0 : 0) : info.medal) ? 'on' : ''}" style="animation-delay:${k * 0.25}s"><path d="M24 4 L30 17 L44 18 L33 28 L37 42 L24 34 L11 42 L15 28 L4 18 L18 17 Z"/></svg>`).join('')}</div>
        <p class="sum-n">${t('q.sum.stars', { n: stars, max })}</p>
        <p class="sum-m">${practice ? t('q.sum.done') : passed ? (nextOpen && info.firstPass ? t('q.sum.open') : t('q.sum.done')) : t('q.sum.more', { need: pass })}</p>
        ${info.isNew && !practice ? `<div class="sum-rec">${t('q.sum.record')}</div>` : ''}
        ${passed && n === 8 ? `<p class="sum-cert">${t('cert.won')}</p>` : ''}
        <div class="sum-b"><button class="btn sb-map" type="button">${t('q.sum.map')}</button>${passed && n === 8 ? `<button class="btn primary sb-cert" type="button">${t('cert.see')}</button>` : ''}<button class="btn sb-again" type="button">${t('q.sum.again')}</button>${nextOpen ? `<button class="btn btn-big sb-next" type="button">${t('q.sum.next')}</button>` : ''}</div></div>`;
      if (stars >= pass || practice) { sfx.fanfare(); confetti(main, 80); voice.sayKey(passed ? 'say.levelup' : 'say.praise.level'); } else sfx.chime();
      main.querySelector('.sb-map').addEventListener('click', showMap);
      main.querySelector('.sb-again').addEventListener('click', () => startRound(n, practice));
      const nb = main.querySelector('.sb-next'); if (nb) nb.addEventListener('click', () => startRound(n + 1, false));
      const cb = main.querySelector('.sb-cert'); if (cb) cb.addEventListener('click', () => go('certificate'));
      R = null;
    }

    offUi = onUiLang(() => { if (view === 'map') showMap(); });
    self._cleanup = () => { alive = false; clearTimeout(advTimer); if (offUi) offUi(); teardownRound(); };
    showMap();
    if (params && params.level) intro(params.level, false);
  },
  unmount() { if (this._cleanup) this._cleanup(); },
});
