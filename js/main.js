/* main.js - app shell: screen routing, settings, storage, shared UI helpers.
 *
 * Exports:
 *   registerScreen(name, {mount(el, params), unmount()})   names: home, play, quest, games, stickers, parent
 *   go(screenName, params?)        navigate (unmounts the current screen first). Unknown/unbuilt screens show a placeholder;
 *                                  quest/games/stickers/parent are lazy-imported from js/quest.js, games.js, rewards.js, parent.js
 *   currentScreen()                -> name
 *   settings.get(key) / settings.set(key, value) / settings.all() / settings.on(fn(key,value)) -> unsubscribe
 *        keys: lang ('en'|'af'|'both'), style ('clock'|'digital'), mode24 (bool), view ('classic'|'rings'), helpers (object),
 *              sky (bool), voiceVol, sfxVol (0..1)
 *   store.get(key, default) / store.set(key, value) / store.update(key, fn) / store.all()   progress storage (same localStorage key)
 *   STORAGE_KEY = 'clockquest.v1'
 *   makeHeader({titleKey, backTo='home', onBack}) -> element (back button, title, language switch)
 *   seg(items:[{value, key}], value, onChange, {ariaKey}) -> {el, set(v)}   segmented control
 *   holdButton(el, ms, onDone)     press-and-hold gesture (grown-ups)
 *   sayUi(clipId, {onEnd})         speak a ui_* clip in the chosen language(s)
 *   langSwitch() -> element        EN / AF / Both
 *   uiLang() -> 'en'|'af'          language used for text (Both -> en)
 *   appEl                          the #app element
 */
import { t, setUiLang, applyDom, onUiLang } from './i18n.js';
import { audio } from './audio.js';
import { sfx } from './sfx.js';
import { tikSvg } from './tik.js';

export const STORAGE_KEY = 'clockquest.v1';
const DEFAULTS = {
  lang: 'en', style: 'clock', mode24: false, view: 'classic', sky: true, voiceVol: 1, sfxVol: 0.7,
  helpers: { quarters: true, halves: false, slice: false, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all', handles: true },
};
const OLD_HELPERS = { quarters: true, halves: true, slice: true, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all' };
let data = { settings: {}, progress: {} };
try { const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); if (raw && typeof raw === 'object') data = Object.assign(data, raw); } catch (e) {}
data.settings = Object.assign({}, JSON.parse(JSON.stringify(DEFAULTS)), data.settings || {});
// phase-1 builds saved their all-on defaults on page close; treat that exact set as 'never chosen' unless the child toggled a chip since (helpersChosen)
if (!data.settings.helpersChosen && data.settings.helpers && Object.keys(OLD_HELPERS).every((k) => data.settings.helpers[k] === OLD_HELPERS[k])) delete data.settings.helpers;
data.settings.helpers = Object.assign({}, DEFAULTS.helpers, data.settings.helpers || {});
data.progress = data.progress || {};
let saveTimer = null;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {} }, 150); }
window.addEventListener('pagehide', () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {} });

const setSubs = [];
export const settings = {
  get: (k) => data.settings[k],
  all: () => data.settings,
  set(k, v) { data.settings[k] = v; save(); applySetting(k, v); setSubs.slice().forEach((f) => f(k, v)); },
  on(fn) { setSubs.push(fn); return () => { const i = setSubs.indexOf(fn); if (i >= 0) setSubs.splice(i, 1); }; },
};
export const store = {
  get: (k, d) => (k in data.progress ? data.progress[k] : d),
  set(k, v) { data.progress[k] = v; save(); },
  update(k, fn) { data.progress[k] = fn(k in data.progress ? data.progress[k] : undefined); save(); return data.progress[k]; },
  all: () => data.progress,
};
export const uiLang = () => (data.settings.lang === 'af' ? 'af' : 'en');
function applySetting(k, v) {
  if (k === 'lang') { setUiLang(v === 'af' ? 'af' : 'en'); applyDom(appEl); }
  if (k === 'voiceVol') audio.setVolume(v);
  if (k === 'sfxVol') sfx.setVolume(v);
}

export const appEl = document.getElementById('app');
const screens = {}; let current = null, currentName = null;
const LAZY = { quest: './quest.js', games: './games.js', stickers: './rewards.js', parent: './parent.js' };
export function registerScreen(name, def) { screens[name] = def; }
export const currentScreen = () => currentName;
let navToken = 0;
export async function go(name, params) {
  const my = ++navToken;
  if (!screens[name] && LAZY[name]) { try { await import(LAZY[name]); } catch (e) { /* not built yet: placeholder */ } }
  if (my !== navToken) return;
  if (current && current.unmount) { try { current.unmount(); } catch (e) { console.error(e); } }
  audio.stop();
  appEl.innerHTML = '';
  const def = screens[name] || screens.placeholder;
  const el = document.createElement('div'); el.className = 'screen screen-' + name; appEl.appendChild(el);
  current = def; currentName = name;
  def.mount(el, Object.assign({ name }, params));
  applyDom(el); window.scrollTo(0, 0);
  try { location.hash = name === 'home' ? '' : name; } catch (e) {}
}
export function sayUi(id, { onEnd } = {}) { return audio.sayClip(id, { lang: data.settings.lang, onEnd }); }

// ---------- shared UI
export function seg(items, value, onChange, { ariaKey } = {}) {
  const el = document.createElement('div'); el.className = 'seg'; el.setAttribute('role', 'radiogroup');
  if (ariaKey) el.dataset.i18nAria = ariaKey;
  items.forEach((it) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.value = it.value; b.dataset.i18n = it.key;
    b.addEventListener('click', () => { api.set(it.value); onChange(it.value); }); el.appendChild(b);
  });
  const api = { el, set(v) { value = v; el.querySelectorAll('button').forEach((b) => { const on = b.dataset.value === String(v); b.setAttribute('aria-checked', on); b.classList.toggle('on', on); }); } };
  api.set(value); return api;
}
export function langSwitch() {
  const s = seg([{ value: 'en', key: 'lang.en' }, { value: 'af', key: 'lang.af' }, { value: 'both', key: 'lang.both' }], data.settings.lang, (v) => settings.set('lang', v), { ariaKey: 'lang.label' });
  s.el.classList.add('seg-lang'); settings.on((k, v) => { if (k === 'lang') s.set(v); });
  // short labels (EN / AF / EN+AF) below 900 px wide, full words above
  const mq = window.matchMedia('(max-width: 899px)');
  const relabel = () => s.el.querySelectorAll('button').forEach((b) => { const base = b.dataset.i18n.replace(/\.s$/, ''); b.dataset.i18n = mq.matches ? base + '.s' : base; b.textContent = t(b.dataset.i18n); });
  mq.addEventListener('change', relabel); relabel(); return s.el;
}
export function makeHeader({ titleKey, backTo = 'home', onBack } = {}) {
  const h = document.createElement('header'); h.className = 'topbar';
  h.innerHTML = `<button type="button" class="hbtn back" data-i18n-aria="nav.back" data-i18n-title="nav.back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span class="lbl" data-i18n="nav.back"></span></button>` +
    `<h1 class="ptitle" ${titleKey ? `data-i18n="${titleKey}"` : ''}></h1><div class="hslot"></div>`;
  h.querySelector('.back').addEventListener('click', () => { if (onBack) onBack(); else go(backTo); });
  h.querySelector('.hslot').appendChild(langSwitch());
  return h;
}
export function holdButton(el, ms, onDone) {
  let timer = null, t0 = 0, raf = 0;
  const bar = () => { const k = Math.min(1, (performance.now() - t0) / ms); el.style.setProperty('--hold', k); if (k < 1 && timer) raf = requestAnimationFrame(bar); };
  const start = (ev) => { ev.preventDefault(); if (timer) return; t0 = performance.now(); el.classList.add('holding'); raf = requestAnimationFrame(bar); timer = setTimeout(() => { cancel(); onDone(); }, ms); };
  const cancel = () => { clearTimeout(timer); timer = null; cancelAnimationFrame(raf); el.classList.remove('holding'); el.style.setProperty('--hold', 0); };
  el.addEventListener('pointerdown', start); ['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => el.addEventListener(e, cancel));
  el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') start(ev); }); el.addEventListener('keyup', cancel);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
// button pop sound for every chunky control
document.addEventListener('click', (ev) => { if (ev.target.closest && ev.target.closest('.btn, .hbtn, .seg button, .chip')) sfx.pop(); }, true);
onUiLang(() => document.title = t('app.title'));

// ---------- placeholder screen (also used for screens that are not built yet)
registerScreen('placeholder', {
  mount(el, params) {
    el.appendChild(makeHeader({ titleKey: 'home.' + (params.name === 'parent' ? 'grownups' : params.name) }));
    const m = document.createElement('main'); m.className = 'placeholder';
    m.innerHTML = tikSvg({ mood: 'think' }) + `<h2 data-i18n="soon.title"></h2><p data-i18n="soon.text"></p><button class="btn btn-big" data-i18n="nav.home"></button>`;
    m.querySelector('button').addEventListener('click', () => go('home')); el.appendChild(m);
  }, unmount() {},
});

// ---------- boot
setUiLang(data.settings.lang === 'af' ? 'af' : 'en'); document.title = t('app.title');
audio.setVolume(data.settings.voiceVol); sfx.setVolume(data.settings.sfxVol);
Promise.all([import('./home.js'), import('./play.js'), import('./rewards.js')]).then(() => {
  const first = (location.hash || '').replace('#', '');
  go(first === 'play' ? 'play' : 'home');
});
