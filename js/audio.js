/* audio.js - recorded voice clips (Web Audio). Missing files are silent (words still show).
 * API (object `audio`):
 *   audio.ready  Promise that resolves when audio/clips.json has loaded (words need it)
 *   setClips(clipsJson) / loadManifest() -> Promise   loads audio/clips.json
 *   clipsIndex            {en:{id:clip}, af:{id:clip}}
 *   sayTime(totalMinutes, {lang:'en'|'af'|'both', style:'clock'|'digital', onClip(index, role, lang, clipId), onEnd, onStart})
 *       'both' = English then Afrikaans; index counts across the whole utterance.
 *   sayClip(id, {lang, onEnd}), saySequence([ids], {lang, onClip, onEnd})
 *   stop(), setVolume(v), warm(lang), isSpeaking()
 *   hasClip(lang, id) -> bool    the manifest lists this clip (false until audio.ready has resolved)
 *   playClips([{lang, id, cb(i)}], {onEnd, onStart})   generic back-to-back player used by voice.js
 *   langs()  -> codes that have recorded clips in the manifest
 * A new request cancels the previous one.
 * Screens should not call this directly any more: use voice.js (js/voice.js), which picks recorded clip / device voice / text only.
 */
import { getCtx, bus, setBusVolume } from './actx.js';
import { speak, buildIndex } from './timewords.js';
const GAP = 0.06;
const cache = {}; // "lang/id" -> Promise<AudioBuffer|null>
let clipsIndex = { en: {}, af: {} };
let token = 0, sources = [], timers = [];
let speaking = false;

let textIndex = {};   // lang -> spoken piece (as the language pack's time() returns it) -> clip id, for languages recorded by text ("w_" clips)
export function setClips(json) {
  clipsIndex = buildIndex(json); audio.clipsIndex = clipsIndex; textIndex = {};
  for (const lang of Object.keys(clipsIndex)) for (const c of Object.values(clipsIndex[lang])) if (c.group === 'w' && c.text) (textIndex[lang] || (textIndex[lang] = {}))[c.text] = c.id;
}
async function loadManifest() {
  try { const r = await fetch('audio/clips.json', { cache: 'no-cache' }); setClips(await r.json()); } catch (e) { /* offline manifest missing */ }
}
function fileFor(lang, id) { const c = clipsIndex[lang] && clipsIndex[lang][id]; return c ? c.file : `audio/${lang}/${id}.mp3`; }
function load(lang, id) {
  const k = lang + '/' + id;
  if (!cache[k]) {
    cache[k] = (async () => {
      const c = getCtx(); if (!c) return null;
      try {
        const r = await fetch(fileFor(lang, id)); if (!r.ok) return null;
        const ab = await r.arrayBuffer(); return await c.decodeAudioData(ab);
      } catch (e) { return null; }
    })();
  }
  return cache[k];
}
function cancel() {
  token++; speaking = false;
  sources.forEach((s) => { try { s.onended = null; s.stop(); } catch (e) {} }); sources = [];
  timers.forEach(clearTimeout); timers = [];
}
// items: [{lang, id, role, cb}] ; plays back to back
async function play(items, { onEnd, onStart } = {}) {
  cancel(); const my = token; speaking = true;
  const c = getCtx();
  const bufs = await Promise.all(items.map((it) => load(it.lang, it.id)));
  if (my !== token) return;
  if (!c) { items.forEach((it, i) => it.cb && it.cb(i)); speaking = false; onEnd && onEnd(); return; }
  if (c.state === 'suspended') { try { await c.resume(); } catch (e) {} }
  if (my !== token) return;
  let t = c.currentTime + 0.05; const t0 = t;
  if (onStart) onStart();
  items.forEach((it, i) => {
    const b = bufs[i]; const startAt = t;
    const delay = Math.max(0, (startAt - c.currentTime) * 1000);
    timers.push(setTimeout(() => { if (my === token && it.cb) it.cb(i); }, delay));
    if (b) {
      const s = c.createBufferSource(); s.buffer = b; s.connect(bus('voice')); s.start(startAt); sources.push(s);
      t += b.duration + GAP;
    } else t += 0.55; // missing clip: keep the word highlight moving, stay silent
  });
  timers.push(setTimeout(() => { if (my === token) { speaking = false; onEnd && onEnd(); } }, Math.max(0, (t - c.currentTime) * 1000)));
}
export const audio = {
  clipsIndex, setClips, loadManifest,
  sayTime(total, { lang = 'en', style = 'clock', onClip, onEnd, onStart } = {}) {
    const h24 = Math.floor(total / 60) % 24, m = total % 60, h12 = h24 % 12 || 12;
    const langs = lang === 'both' ? ['en', 'af'] : [lang];
    const items = []; 
    for (const l of langs) for (const s of speak(l, style, h12, m)) items.push({ lang: l, id: s.clip, role: s.role });
    items.forEach((it) => { it.cb = (i) => onClip && onClip(i, it.role, it.lang, it.id); });
    return play(items, { onEnd, onStart });
  },
  sayClip(id, { lang = 'en', onEnd } = {}) { return play((lang === 'both' ? ['en', 'af'] : [lang]).map((l) => ({ lang: l, id })), { onEnd }); },
  saySequence(ids, { lang = 'en', onClip, onEnd } = {}) {
    const items = ids.map((id) => ({ lang: lang === 'both' ? 'en' : lang, id, cb: (i) => onClip && onClip(i, id) }));
    return play(items, { onEnd });
  },
  hasClip(lang, id) { return !!(clipsIndex[lang] && clipsIndex[lang][id]); },
  clipForText(lang, text) { const t = textIndex[lang]; return (t && t[String(text || '').trim()]) || null; },
  langs() { return Object.keys(clipsIndex).filter((l) => Object.keys(clipsIndex[l]).length); },
  playClips(items, opts) { return play(items, opts); },
  stop() { cancel(); },
  isSpeaking() { return speaking; },
  setVolume(v) { setBusVolume('voice', v); },
  warm(lang) { // preload the commonly used clips
    const ids = []; for (let h = 1; h <= 12; h++) ids.push('h_' + h, 'oclock_' + h);
    for (const m of [5, 10, 15, 20, 25, 30]) ids.push('past_' + m, 'to_' + m);
    (audio.ready || Promise.resolve()).then(() => (lang === 'both' ? ['en', 'af'] : [lang]).forEach((l) => { const have = clipsIndex[l] || {}; ids.forEach((id) => { if (have[id]) load(l, id); }); }));
  },
};
audio.ready = audio.loadManifest();
export default audio;
