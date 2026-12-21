/* voice.js - the ONE speech API for every screen. Order of preference per language:
 *   recorded clips (en, af; and every say.* key that has a ui_* clip)  ->  device voice (speechSynthesis)  ->  none (text only).
 *
 * Time phrases come from the language pack (js/lang/<code>.js, time()), so text on screen and speech always agree.
 *
 * API (object `voice`; every `lang` is a code from LANGS, e.g. 'en', 'af', 'zh'):
 *   voice.bind({langs: () => ['en','af'], style: () => 'clock'})   main.js does this once; the defaults below come from it
 *   voice.sayTime(total, {lang?, style?, onPart?, onEnd?, onStart?})
 *        total 0..1439. lang: one code or an array (default: the chosen main language, then the second language if set).
 *        Phrases are spoken one after the other, main first. onPart(index, role, info) fires as each part starts:
 *        index counts across the whole utterance (both languages), role 'hour'|'minute'|'both'|'other',
 *        info = {lang, seg} (seg = index inside that language's phrase; -1 = the whole phrase, used when a device voice
 *        gives no word boundaries; then role is 'both'). onEnd() fires once at the very end (not when cancelled).
 *   voice.sayKey(key, {lang?, vars?, onEnd?})       a say.* string key, or any string key. Main language only unless lang given.
 *        say.X uses the recorded clip ui_X when the language has one (en, af); otherwise the text is spoken by a device voice.
 *   voice.say(parts, {lang?, onPart?, onEnd?})       a sequence: parts = [{key, vars?} | {time: total, style?}]
 *        e.g. voice.say([{key:'say.setclock'}, {time: 195}]).  Keys are spoken in the main language, times in all languages.
 *   voice.sayCount5({lang, onPart?, onEnd?})         "count in fives": onPart(0) = the intro, onPart(1..11) = 5, 10 ... 55
 *   voice.stop()                  cancel everything that is playing (a new say* also cancels the previous one)
 *   voice.isSpeaking()
 *   voice.canSpeak(lang) -> 'recorded' | 'device' | 'none'
 *   voice.phrase(lang, style, total) -> [{text, role, reading?, clip?}]   segments (English if the pack is missing or broken)
 *   voice.joiner(lang) -> string          what goes between segments on screen
 *   voice.phraseText(lang, style, total) -> string                   plain text
 *   voice.wordsHtml(lang, style, total, {tag?}) -> html string (tag:true adds a small code label, used when two languages are shown)   <div class="wline" data-lang lang dir> <span class="w r-role" data-i>text<small class="rd">reading</small></span> ... </div>
 *   voice.lightWords(root, index, role, info)   onPart helper: marks the spoken word .now and the earlier ones .done inside root
 *   voice.clearLit(root)
 *   voice.langs() -> [main, second?]   the codes currently chosen (from bind)
 *   voice.warm(langs?)            preload common clips / wake the device voice list
 *   voice.setVolume(v)            0..1 (recorded clips and device voice)
 *   voice.voices() -> SpeechSynthesisVoice[]   what the device offers right now (for the Language check tab)
 *   voice.pickVoice(lang) -> SpeechSynthesisVoice|null
 *   voice.resetNote()             main.js calls this on every screen change: the "No voice" note shows once per screen
 */
import { audio } from './audio.js';
import { getPack, langInfo, tIn, t } from './i18n.js';
import { words as twWords } from './timewords.js';

let cfg = { langs: () => ['en'], style: () => 'clock' };
let vol = 1, token = 0, speaking = false, noted = false, curUtt = null, noteEl = null, noteTimer = 0;
const ss = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voiceList = [];
function refreshVoices() { try { voiceList = ss ? ss.getVoices() : []; } catch (e) { voiceList = []; } }
if (ss) { refreshVoices(); try { ss.addEventListener('voiceschanged', refreshVoices); } catch (e) { ss.onvoiceschanged = refreshVoices; } }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s || '').replace('_', '-').toLowerCase();
const asList = (l) => (Array.isArray(l) ? l : l ? [l] : null);
const mainLang = () => cfg.langs()[0] || 'en';
const timeLangs = (lang) => asList(lang) || cfg.langs();

// ---------- phrases
function valid(segs) { return Array.isArray(segs) && segs.length > 0 && segs.every((s) => s && typeof s.text === 'string' && s.text !== ''); }
function phraseFor(lang, style, total) {
  const h24 = Math.floor(total / 60) % 24, m = total % 60, h12 = h24 % 12 || 12;
  for (const code of lang === 'en' ? ['en'] : [lang, 'en']) {
    const p = getPack(code);
    if (p && typeof p.time === 'function') {
      try { const segs = p.time(h12, m, style, h24); if (valid(segs)) return { lang: code, segs: segs.map((s) => Object.assign({}, s)), joiner: p.joiner != null ? p.joiner : ' ' }; } catch (e) { /* fall through to English */ }
    }
  }
  // last resort: the old clip rules (English)
  const segs = twWords('en', style, h12, m, audio.clipsIndex).map((w) => ({ text: w.text, role: w.role, clip: w.clip }));
  return { lang: 'en', segs, joiner: ' ' };
}
const joinText = (segs, joiner) => segs.map((s) => s.text).join(joiner);

// ---------- device voices
function pickVoice(lang) {
  if (!voiceList.length) refreshVoices();
  const p = getPack(lang), tags = (p && Array.isArray(p.speech) && p.speech.length ? p.speech : langInfo(lang).speech) || [];
  const best = (a) => a.find((v) => v.localService) || a[0];
  for (const tag of tags) {
    const tg = norm(tag);
    const exact = voiceList.filter((v) => norm(v.lang) === tg); if (exact.length) return best(exact);
    if (!tg.includes('-')) { const pre = voiceList.filter((v) => norm(v.lang).split('-')[0] === tg); if (pre.length) return best(pre); }
  }
  return null;
}
function canSpeak(lang) {
  if (lang === 'en' || lang === 'af' || audio.langs().includes(lang)) return 'recorded';
  return ss && pickVoice(lang) ? 'device' : 'none';
}

// ---------- the "no voice" note (once per screen)
function noVoiceNote() {
  if (noted) return; noted = true;
  if (!noteEl) { noteEl = document.createElement('div'); noteEl.className = 'voice-note'; noteEl.setAttribute('role', 'status'); document.body.appendChild(noteEl); }
  noteEl.textContent = t('voice.none'); noteEl.classList.add('show');
  clearTimeout(noteTimer); noteTimer = setTimeout(() => noteEl && noteEl.classList.remove('show'), 5500);
}

// ---------- building units
// unit: {mode:'rec', items:[{lang,id,cb}]} | {mode:'dev', lang, text, marks:[{start,end,ref}]|null, refs} | {mode:'none', refs:[ref], lang}
// ref: {index, role, lang, seg}
function fire(opts, ref) { if (opts.onPart && ref) { try { opts.onPart(ref.index, ref.role, { lang: ref.lang, seg: ref.seg }); } catch (e) { console.error(e); } } }
function timeUnit(reqLang, style, total, opts, state) {
  const ph = phraseFor(reqLang, style, total);
  const refs = ph.segs.map((s, i) => ({ index: state.n + i, role: s.role || 'other', lang: reqLang, seg: i }));
  state.n += ph.segs.length;
  // en/af segments name their clip; the other languages are looked up by the words themselves (reading || text)
  const ids = ph.segs.map((s) => (s.clip && audio.hasClip(ph.lang, s.clip) ? s.clip : audio.clipForText(ph.lang, s.reading || s.text)));
  if (ids.every(Boolean)) {
    return { mode: 'rec', items: ph.segs.map((s, i) => ({ lang: ph.lang, id: ids[i], cb: () => fire(opts, refs[i]) })) };
  }
  if (ss && pickVoice(ph.lang)) {
    let pos = 0; const marks = ph.segs.map((s, i) => { const start = pos; pos += s.text.length + ph.joiner.length; return { start, end: start + s.text.length, ref: refs[i] }; });
    return { mode: 'dev', lang: ph.lang, text: joinText(ph.segs, ph.joiner), marks, refs };
  }
  return { mode: 'none', lang: reqLang, refs };
}
function keyUnit(lang, key, vars, opts) {
  const clip = key.startsWith('say.') ? 'ui_' + key.slice(4) : null;
  if (clip && audio.hasClip(lang, clip)) return { mode: 'rec', items: [{ lang, id: clip }] };
  if (ss && pickVoice(lang)) return { mode: 'dev', lang, text: tIn(lang, key, vars), marks: null, refs: [] };
  return { mode: 'none', lang, refs: [], silent: true };
}

// ---------- the engine
function hardStop() { audio.stop(); try { if (ss) ss.cancel(); } catch (e) {} curUtt = null; }
function speakDevice(u, my, opts, next) {
  let done = false, boundary = false, last = -2, guard = 0, fail = 0;
  const end = () => { if (done) return; done = true; clearTimeout(guard); clearTimeout(fail); if (my === token) next(); };
  const ut = new SpeechSynthesisUtterance(u.text); curUtt = ut;
  const v = pickVoice(u.lang); if (v) { ut.voice = v; ut.lang = v.lang; } else ut.lang = (langInfo(u.lang).speech || [])[0] || u.lang;
  ut.rate = 0.9; ut.volume = vol;
  ut.onboundary = (e) => {
    if (!u.marks || my !== token) return; boundary = true; clearTimeout(guard);
    const c = e.charIndex || 0; let k = u.marks.findIndex((m) => c >= m.start && c < m.end + 1); if (k < 0) return;
    if (k !== last) { last = k; fire(opts, u.marks[k].ref); }
  };
  ut.onend = end; ut.onerror = end;
  fail = setTimeout(end, 5000 + u.text.length * 220);
  if (u.marks) guard = setTimeout(() => { if (!boundary && !done && my === token && u.refs.length) fire(opts, { index: u.refs[0].index, role: 'both', lang: u.refs[0].lang, seg: -1 }); }, 450);
  try { ss.speak(ut); } catch (e) { end(); }
}
function speakNone(u, my, opts, next) {
  noVoiceNote();
  const refs = u.refs || []; let i = 0;
  const step = () => { if (my !== token) return; if (i >= refs.length) return next(); fire(opts, refs[i++]); setTimeout(step, 650); };
  if (!refs.length) return next();
  step();
}
function run(units, opts, my) {
  hardStop(); speaking = true;
  return new Promise((resolve) => {
    let i = 0;
    const finish = () => { if (my !== token) return resolve(); speaking = false; if (opts.onEnd) { try { opts.onEnd(); } catch (e) { console.error(e); } } resolve(); };
    const next = () => {
      if (my !== token) return resolve();
      if (i >= units.length) return finish();
      if (units[i].mode === 'rec') {
        const items = []; while (i < units.length && units[i].mode === 'rec') items.push(...units[i++].items);
        audio.playClips(items, { onEnd: next }); return;
      }
      const u = units[i++];
      if (u.mode === 'dev') speakDevice(u, my, opts, next); else speakNone(u, my, opts, next);
    };
    if (opts.onStart) { try { opts.onStart(); } catch (e) { console.error(e); } }
    next();
  });
}
async function build(parts, opts) {
  await audio.ready;
  const state = { n: 0 }, units = [], langs = timeLangs(opts.lang), keyLang = asList(opts.lang) ? asList(opts.lang)[0] : mainLang();
  for (const p of parts) {
    if (p.key) units.push(keyUnit(keyLang, p.key, p.vars, opts));
    else if (p.time != null) for (const l of langs) units.push(timeUnit(l, p.style || opts.style || cfg.style(), p.time, opts, state));
  }
  return units;
}

export const voice = {
  bind(c) { cfg = Object.assign({}, cfg, c); },
  langs: () => cfg.langs().slice(),
  async say(parts, opts = {}) {
    const my = ++token; hardStop();          // a new request cancels the previous one at once
    const units = await build(parts, opts);
    if (my !== token) return;                // a newer say() or stop() came in while loading
    return run(units, opts, my);
  },
  sayTime(total, opts = {}) { return voice.say([{ time: total, style: opts.style }], opts); },
  sayKey(key, opts = {}) { return voice.say([{ key, vars: opts.vars }], opts); },
  async sayCount5({ lang, onPart, onEnd } = {}) {
    const my = ++token; hardStop(); await audio.ready; if (my !== token) return; lang = lang || mainLang(); const opts = { onPart, onEnd };
    const ids = ['ui_count5']; for (let k = 1; k <= 11; k++) ids.push('m_' + String(k * 5).padStart(2, '0'));
    const ref = (i, role) => ({ index: i, role, lang, seg: i });
    if (ids.every((id) => audio.hasClip(lang, id))) {
      return run([{ mode: 'rec', items: ids.map((id, i) => ({ lang, id, cb: () => fire(opts, ref(i, i ? 'minute' : 'other')) })) }], opts, my);
    }
    const units = [], hasDev = ss && pickVoice(lang);
    const mk = (text, i, role) => (hasDev ? { mode: 'dev', lang, text, marks: null, refs: [], pre: ref(i, role) } : { mode: 'none', lang, refs: [ref(i, role)] });
    units.push(mk(tIn(lang, 'say.count5'), 0, 'other'));
    for (let k = 1; k <= 11; k++) { const ph = phraseFor(lang, 'digital', 12 * 60 + k * 5); units.push(mk(joinText(ph.segs.filter((s) => s.role === 'minute').length ? ph.segs.filter((s) => s.role === 'minute') : ph.segs.slice(-1), ph.joiner), k, 'minute')); }
    // device units with a "pre" ref announce themselves when they start
    const wrapped = units.map((u) => (u.mode === 'dev' ? Object.assign({}, u, { marks: [{ start: 0, end: 1e6, ref: u.pre }], refs: [u.pre] }) : u));
    return run(wrapped, opts, my);
  },
  stop() { token++; speaking = false; hardStop(); },
  isSpeaking: () => speaking,
  canSpeak,
  pickVoice,
  voices: () => { if (!voiceList.length) refreshVoices(); return voiceList.slice(); },
  setVolume(v) { vol = v; audio.setVolume(v); },
  warm(langs) {
    refreshVoices();
    (asList(langs) || cfg.langs()).forEach((l) => { if (canSpeak(l) === 'recorded') audio.warm(l); });
  },
  resetNote() { noted = false; if (noteEl) noteEl.classList.remove('show'); },
  phrase: (lang, style, total) => phraseFor(lang, style, total).segs,
  joiner: (lang) => phraseFor(lang, 'clock', 0).joiner,
  phraseText(lang, style, total) { const ph = phraseFor(lang, style, total); return joinText(ph.segs, ph.joiner); },
  wordsHtml(lang, style, total, { tag = false } = {}) {
    const ph = phraseFor(lang, style, total), info = langInfo(lang), pack = getPack(lang);
    const dir = (pack && pack.dir) || info.dir;
    const inner = ph.segs.map((s, i) => `<span class="w r-${s.role || 'other'}" data-i="${i}"><span class="wt">${esc(s.text)}</span>${s.reading ? `<small class="rd">${esc(s.reading)}</small>` : ''}</span>`).join(ph.joiner === '' ? '' : (ph.joiner === ' ' ? ' ' : esc(ph.joiner)));
    return `<div class="wline" data-lang="${lang}" lang="${lang === 'zh' ? 'zh-Hans' : lang}" dir="${dir}">${tag ? `<span class="ltag" dir="ltr">${lang.toUpperCase()}</span>` : ''}${inner}</div>`;
  },
  lightWords(root, index, role, info) {
    if (!root || !info) return;
    const line = root.querySelector(`.wline[data-lang="${info.lang}"]`) || root;
    line.querySelectorAll('.now').forEach((e) => { e.classList.remove('now'); e.classList.add('done'); });
    if (info.seg < 0) line.querySelectorAll('.w').forEach((w) => w.classList.add('now'));
    else { const w = line.querySelector(`.w[data-i="${info.seg}"]`); if (w) w.classList.add('now'); }
  },
  clearLit(root) { if (root) root.querySelectorAll('.now,.done').forEach((e) => e.classList.remove('now', 'done')); },
};
export default voice;
