/* sayit.js - Say it yourself. Registers screen 'sayit' (Games card in games.js, mic button in Play's header: go('sayit', {time})).
 * A time is shown on a clock with its words. The child HOLDS the big mic button and says it; letting go stops. Then three buttons:
 * Tik (the recorded or device voice), Me (the child's recording) and "Tik, then me" (one after the other).
 * Privacy: the microphone is asked for ONLY when the child first presses the mic button. The recording is kept in memory (a Blob),
 * never uploaded, never saved, and is dropped when a new one is made or the screen is left; the microphone stream is stopped when
 * the screen is left or the page is hidden. If there is no microphone, MediaRecorder is missing, or access is refused, a kind
 * message shows and the Tik button keeps working.
 * Params: {time?: totalMinutes} start with this time (Play passes its current time); otherwise a friendly random one.
 */
import { registerScreen, settings, makeHeader } from './main.js';
import { createClock } from './clock.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';

addStrings({
  'sy.prompt': { en: 'Say this time out loud.', af: 'Sê hierdie tyd hardop.' },
  'sy.hold': { en: 'Hold and talk', af: 'Hou vas en praat' },
  'sy.holding': { en: 'I am listening...', af: 'Ek luister...' },
  'sy.short': { en: 'Hold the button the whole time you talk.', af: 'Hou die knoppie vas die hele tyd terwyl jy praat.' },
  'sy.ready': { en: 'The microphone is ready. Now hold the button and say the time.', af: 'Die mikrofoon is gereed. Hou nou die knoppie vas en sê die tyd.' },
  'sy.refused': { en: 'Tik cannot hear you yet. Ask a grown-up to allow the microphone, then try again. You can still listen to Tik.', af: 'Tik kan jou nog nie hoor nie. Vra \'n grootmens om die mikrofoon toe te laat en probeer dan weer. Jy kan nog na Tik luister.' },
  'sy.nomic': { en: 'This device cannot record your voice. You can still listen to Tik.', af: 'Hierdie toestel kan nie jou stem opneem nie. Jy kan nog na Tik luister.' },
  'sy.error': { en: 'The recording did not work. Try again.', af: 'Die opname het nie gewerk nie. Probeer weer.' },
  'sy.done': { en: 'Nice! Now listen to Tik and to you.', af: 'Mooi so! Luister nou na Tik en na jou.' },
  'sy.tik': { en: 'Tik', af: 'Tik' },
  'sy.me': { en: 'Me', af: 'Ek' },
  'sy.both': { en: 'Tik, then me', af: 'Tik, dan ek' },
  'sy.next': { en: 'Another time', af: '\'n Ander tyd' },
  'sy.privacy': { en: 'Your voice is not saved. It stays on this device and is gone when you leave.', af: 'Jou stem word nie bewaar nie. Dit bly op hierdie toestel en is weg as jy die bladsy verlaat.' },
});
const rand = (n) => Math.floor(Math.random() * n);
const friendly = () => { const h = rand(24), r = Math.random(); const m = r < 0.4 ? [0, 15, 30, 45][rand(4)] : r < 0.8 ? 5 * rand(12) : rand(60); return h * 60 + m; };
const MAX_MS = 8000, MIN_MS = 350;
const ICO = {
  mic: '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><rect x="17" y="4" width="14" height="25" rx="7"/><path d="M9 22 C9 33 16 38 24 38 C32 38 39 33 39 22 M24 38 V45 M17 45 H31"/></svg>',
  tik: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3.5L12 18V6L7.5 10H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
};

registerScreen('sayit', {
  mount(el, params) {
    el.appendChild(makeHeader({ titleKey: 'home.sayit' }));
    const main = document.createElement('main'); main.className = 'sy'; el.appendChild(main);
    main.innerHTML = `<section class="sy-stage"><div class="sy-box"><div class="sy-clock"></div></div></section>
      <section class="sy-panel"><p class="sy-prompt" data-i18n="sy.prompt"></p><div class="plaque sy-words" aria-live="polite"></div>
        <button type="button" class="btn sy-mic" aria-describedby="sy-msg">${ICO.mic}<span class="sy-mic-t" data-i18n="sy.hold"></span></button>
        <p class="sy-msg" id="sy-msg" role="status"></p>
        <div class="sy-play"><button type="button" class="btn sy-tik">${ICO.tik}<span data-i18n="sy.tik"></span></button><button type="button" class="btn sy-me" disabled>${ICO.tik}<span data-i18n="sy.me"></span></button><button type="button" class="btn primary sy-both" disabled data-i18n="sy.both"></button></div>
        <div class="sy-foot"><button type="button" class="btn sy-next" data-i18n="sy.next"></button><p class="sy-priv" data-i18n="sy.privacy"></p></div></section>`;
    const $ = (s) => main.querySelector(s);
    const mic = $('.sy-mic'), msgEl = $('.sy-msg'), wordsEl = $('.sy-words');
    const canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
    let total = typeof (params && params.time) === 'number' ? params.time : friendly();
    let stream = null, rec = null, chunks = [], blob = null, url = '', held = false, t0 = 0, autoStop = 0, msgKey = '', msgVars = null;
    let audioEl = null, alive = true;

    const clock = createClock($('.sy-clock'), { view: settings.get('view') });
    clock.setHelpers(Object.assign({}, settings.get('helpers'), { handles: false }));
    clock.setLabels({ quarters: [t('clock.q1'), t('clock.q2'), t('clock.q3'), t('clock.q4')], past: t('clock.past'), to: t('clock.to') });
    clock.setInteractive(false);

    const msg = (key, vars) => { msgKey = key || ''; msgVars = vars || null; msgEl.textContent = key ? t(key, vars) : ''; };
    function show() {
      clock.setTime(total, { silent: true });
      const L = [settings.get('lang'), settings.get('lang2')].filter(Boolean);
      wordsEl.innerHTML = L.map((l) => voice.wordsHtml(l, settings.get('style'), total, { tag: L.length > 1 })).join('');
    }
    function sayTik(onEnd) {
      stopMe(); voice.stop();
      voice.sayTime(total, { style: settings.get('style'), onPart: (i, role, info) => { voice.lightWords(wordsEl, i, role, info); clock.highlight(role); }, onEnd: () => { voice.clearLit(wordsEl); clock.highlight(null); if (onEnd) onEnd(); } });
    }
    function stopMe() { if (audioEl) { audioEl.pause(); audioEl = null; } $('.sy-me').classList.remove('on'); }
    function playMe(onEnd) {
      if (!url) return; voice.stop(); stopMe();
      audioEl = new Audio(url); audioEl.volume = Math.max(0.2, settings.get('voiceVol') || 1);
      $('.sy-me').classList.add('on');
      audioEl.onended = () => { $('.sy-me').classList.remove('on'); audioEl = null; if (onEnd) onEnd(); };
      audioEl.play().catch(() => { $('.sy-me').classList.remove('on'); msg('sy.error'); });
    }
    function dropRecording() { stopMe(); if (url) URL.revokeObjectURL(url); url = ''; blob = null; chunks = []; $('.sy-me').disabled = true; $('.sy-both').disabled = true; }
    function releaseMic() { if (stream) { stream.getTracks().forEach((tr) => tr.stop()); stream = null; } }

    // ---------- recording
    async function startRec() {
      if (!canRecord) { msg('sy.nomic'); return; }
      if (!stream) {
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
        catch (e) { msg(e && (e.name === 'NotFoundError' || e.name === 'NotSupportedError') ? 'sy.nomic' : 'sy.refused'); mic.classList.remove('rec'); return; }
        if (!alive) { releaseMic(); return; }
        if (!held) { msg('sy.ready'); return; }          // the prompt took long: the finger is already up
      }
      try {
        dropRecording(); voice.stop();
        rec = new MediaRecorder(stream);
        rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
        rec.onstop = () => {
          clearTimeout(autoStop); mic.classList.remove('rec'); mic.querySelector('.sy-mic-t').dataset.i18n = 'sy.hold'; mic.querySelector('.sy-mic-t').textContent = t('sy.hold');
          const tooShort = performance.now() - t0 < MIN_MS, mine = rec; rec = null;
          if (!alive) return;
          if (tooShort || !chunks.length) { chunks = []; msg('sy.short'); return; }
          blob = new Blob(chunks, { type: (mine && mine.mimeType) || 'audio/webm' }); chunks = [];
          url = URL.createObjectURL(blob); $('.sy-me').disabled = false; $('.sy-both').disabled = false; msg('sy.done'); sfx.sparkle();
        };
        t0 = performance.now(); rec.start(); mic.classList.add('rec');
        const lab = mic.querySelector('.sy-mic-t'); lab.dataset.i18n = 'sy.holding'; lab.textContent = t('sy.holding'); msg('');
        autoStop = setTimeout(() => endRec(), MAX_MS);
      } catch (e) { rec = null; mic.classList.remove('rec'); msg('sy.error'); }
    }
    function endRec() { if (rec && rec.state === 'recording') { try { rec.stop(); } catch (e) { msg('sy.error'); } } }
    const down = () => { if (held) return; held = true; if (!rec) startRec(); };
    const up = () => { if (!held) return; held = false; endRec(); };
    mic.addEventListener('pointerdown', (e) => { e.preventDefault(); try { mic.setPointerCapture(e.pointerId); } catch (x) {} down(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => mic.addEventListener(ev, up));
    mic.addEventListener('contextmenu', (e) => e.preventDefault());
    mic.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); down(); } });
    mic.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up(); } });
    mic.addEventListener('blur', up);
    if (!canRecord) { mic.disabled = true; msg('sy.nomic'); }

    $('.sy-tik').addEventListener('click', () => sayTik());
    $('.sy-me').addEventListener('click', () => playMe());
    $('.sy-both').addEventListener('click', () => sayTik(() => setTimeout(() => { if (alive) playMe(); }, 250)));
    $('.sy-next').addEventListener('click', () => { dropRecording(); msg(''); total = friendly(); show(); sayTik(); });
    const onHide = () => { if (document.hidden) { up(); releaseMic(); } };
    document.addEventListener('visibilitychange', onHide);

    show();
    this._off = onUiLang(() => { show(); if (msgKey) msg(msgKey, msgVars); applyDom(main); });
    this._cleanup = () => { alive = false; clearTimeout(autoStop); held = false; endRec(); document.removeEventListener('visibilitychange', onHide); dropRecording(); releaseMic(); voice.stop(); clock.destroy(); };
    applyDom(el);
    setTimeout(() => { if (alive) sayTik(); }, 350);
  },
  unmount() { if (this._off) this._off(); if (this._cleanup) this._cleanup(); },
});
