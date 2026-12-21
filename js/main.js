/* main.js - app shell: screen routing, settings, storage, shared UI helpers.
 *
 * Exports:
 *   registerScreen(name, {mount(el, params), unmount()})   names: home, play, quest, games, stickers, parent, lessons, myday,
 *                                  wallclock, twoplayer, sayit, howlong, certificate, profiles
 *   go(screenName, params?)        navigate (unmounts the current screen first). Unknown/unbuilt screens show a placeholder;
 *                                  every name in LAZY below is lazy-imported from its module the first time it is opened
 *                                  (a stub module js/<name>.js exists for each new screen and registers a "coming soon" page).
 *   LAZY                           {screenName: './file.js'}  add a line here to add a route
 *   currentScreen()                -> name
 *   settings.get(key) / settings.set(key, value) / settings.all() / settings.on(fn(key,value)) -> unsubscribe
 *        keys: lang (code from LANGS: main language), lang2 (code or '' = second language; times shown/spoken in both),
 *              style ('clock'|'digital'), mode24 (bool), view ('classic'|'rings'), helpers (object), sky (bool), voiceVol, sfxVol (0..1)
 *        An old saved lang:'both' becomes lang:'en', lang2:'af'. Setting lang/lang2 loads the pack first, then notifies.
 *        also easyRead, cbSafe (bool) and lessMotion (bool; unset = follows the system's reduced-motion preference): they set the
 *        classes easy-read / cb-safe / less-motion on <html> (applyA11y(), at start-up and on change)
 *   store.get(key, default) / store.set(key, value) / store.update(key, fn) / store.all()   progress storage of the ACTIVE child
 *   STORAGE_KEY = 'clockquest.v1'   saved as {settings, profiles:[{id,name,avatar,progress}], active}; old {settings, progress} is migrated (pstore.js)
 *   profiles.list() / active() / displayName(id?) / add({name,avatar}) / rename(id,name) / setAvatar(id,a) / remove(id) / switchTo(id) (goes Home)
 *            / on(fn('switch'|'change')) -> unsubscribe / max / nameMax / avatars.  Pictures and the "Who is playing?" screen: profiles.js
 *   cloudBridge                    what the optional account sync (sync.js) needs, kept apart from the children's own API: dump() / link(id, cloudId) /
 *                                  unlink(ids) / importChild(c) / apply(id, c) / removeLocal(id) / removeLinked() / onChange(fn). Profiles carry
 *                                  optional cloudId and updatedAt (ms of the last change; store.set/update and profile edits keep it; 'play.time' does not count).
 *   applyA11y()                    re-apply the three html classes
 *   look.get() / look.set(id) / look.ids   the picture theme (look): 'default' (Islands) | 'heroes' | 'princess' | 'space' | 'custom' (My own pictures, imgstore.js; store key 'customPics' = which slots exist). Saved per child in the
 *                                  progress (store key 'look'); sets html.theme-heroes / theme-princess / theme-space (none = Islands), fires the
 *                                  'clockquest:look' event on document (scene.js redraws live) and notifies settings.on('look', id). Applied at boot and on profile switch.
 *   makeHeader({titleKey, backTo='home', onBack}) -> element (back button, title, language button)
 *   seg(items:[{value, key}], value, onChange, {ariaKey}) -> {el, set(v)}   segmented control
 *   holdButton(el, ms, onDone)     press-and-hold gesture (grown-ups)
 *   mountSoon(el, titleKey)        fills a screen with the standard header + "Coming soon" (used by the stub modules)
 *   sayUi(clipId, {onEnd})         DEPRECATED shim: use voice.sayKey('say.x'). ui_x clip ids map to say.x keys
 *   langSwitch() -> element        the language button (globe + name; opens the picker dialog). Same as langButton() in langpicker.js
 *   uiLang() -> code               main language code (text language)
 *   langs() -> [main, second?]     the chosen language codes, main first
 *   whenLangReady() -> Promise     resolves when the pack(s) of the chosen language(s) are loaded
 *   appEl                          the #app element
 */
import { t, setUiLang, applyDom, onUiLang, loadPack, addStrings, LANGS } from './i18n.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { tikSvg } from './tik.js';
import { langButton } from './langpicker.js';
import * as pst from './pstore.js';
import { migrate } from './pstore.js';
import { LOOKS, LOOK_IDS } from './themes.js';
import { imgs } from './imgstore.js';
import './cloud.js';   // first of all: takes a sign-in from the e-mail link out of the address BEFORE the #route below is read
import './pwa.js';

export const STORAGE_KEY = 'clockquest.v1';
const DEFAULTS = {
  lang: 'en', lang2: '', style: 'clock', mode24: false, view: 'classic', sky: true, voiceVol: 1, sfxVol: 0.7, easyRead: false, cbSafe: false,   // lessMotion is left unset = follows the system's reduced-motion preference
  helpers: { quarters: true, halves: false, slice: false, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all', handles: true },
};
const OLD_HELPERS = { quarters: true, halves: true, slice: true, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all' };
// storage: {settings, profiles:[{id,name,avatar,progress}], active}; the old {settings, progress} is migrated once (see pstore.js)
let data = null;
try { data = migrate(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')); } catch (e) { data = migrate(null); }
data.settings = Object.assign({}, JSON.parse(JSON.stringify(DEFAULTS)), data.settings || {});
// phase-1 builds saved their all-on defaults on page close; treat that exact set as 'never chosen' unless the child toggled a chip since (helpersChosen)
if (!data.settings.helpersChosen && data.settings.helpers && Object.keys(OLD_HELPERS).every((k) => data.settings.helpers[k] === OLD_HELPERS[k])) delete data.settings.helpers;
data.settings.helpers = Object.assign({}, DEFAULTS.helpers, data.settings.helpers || {});
// language migration: the old 'both' switch became a main + second language
const isLang = (c) => LANGS.some((l) => l.code === c);
if (data.settings.lang === 'both') { data.settings.lang = 'en'; data.settings.lang2 = 'af'; }
if (!isLang(data.settings.lang)) data.settings.lang = 'en';
if (!isLang(data.settings.lang2) || data.settings.lang2 === data.settings.lang) data.settings.lang2 = '';
const prog = () => pst.activeProfile(data).progress;   // the active child's progress object
let saveTimer = null;
function flush() { clearTimeout(saveTimer); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {} }
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 150); }
window.addEventListener('pagehide', flush);

const setSubs = [];
const notify = (k, v) => setSubs.slice().forEach((f) => { try { f(k, v); } catch (e) { console.error(e); } });
let langReady = Promise.resolve();
export const whenLangReady = () => langReady;
export const settings = {
  get: (k) => (k === 'lessMotion' && data.settings.lessMotion === undefined ? sysReduce() : data.settings[k]),
  all: () => data.settings,
  set(k, v) {
    if (k === 'lang' && !isLang(v)) v = 'en';
    if (k === 'lang2' && (!isLang(v) || v === data.settings.lang)) v = '';
    let cleared = false;
    if (k === 'lang') { data.settings.lang = v; if (data.settings.lang2 === v) { data.settings.lang2 = ''; cleared = true; } }
    else data.settings[k] = v;
    save();
    if (k === 'lang' || k === 'lang2') {
      // load the pack(s) first so that nothing flashes in English, then tell everyone
      langReady = Promise.all([setUiLang(data.settings.lang), loadPack(data.settings.lang), data.settings.lang2 ? loadPack(data.settings.lang2) : null]).then(() => {
        voice.warm(langs()); applyDom(appEl); notify(k, v); if (cleared) notify('lang2', '');
      });
      return;
    }
    applySetting(k, v); notify(k, v);
  },
  on(fn) { setSubs.push(fn); return () => { const i = setSubs.indexOf(fn); if (i >= 0) setSubs.splice(i, 1); }; },
};
// store.* always reads and writes the ACTIVE child's progress
export const store = {
  get: (k, d) => { const p = prog(); return k in p ? p[k] : d; },
  set(k, v) { prog()[k] = v; save(); if (k !== 'play.time') touch(); },
  update(k, fn) { const p = prog(); p[k] = fn(k in p ? p[k] : undefined); save(); if (k !== 'play.time') touch(); return p[k]; },
  all: () => prog(),
};
// the children. Changing the active child saves at once, tells everyone with profiles.on(fn('switch'|'change')) and goes Home.
const localSubs = [];
function touch(p) { p = p || pst.activeProfile(data); p.updatedAt = Math.max(Date.now(), (p.updatedAt || 0) + 1); localSubs.slice().forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }
const profSubs = [];
const profNotify = (kind) => profSubs.slice().forEach((f) => { try { f(kind); } catch (e) { console.error(e); } });
export const profiles = {
  max: pst.MAX_PROFILES, nameMax: pst.NAME_MAX, avatars: pst.AVATARS,
  list: () => data.profiles.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar })),
  active: () => { const p = pst.activeProfile(data); return { id: p.id, name: p.name, avatar: p.avatar }; },
  index: (id) => data.profiles.findIndex((p) => p.id === id),
  // the name to show: the typed name, else "Player n"
  displayName: (id) => { const i = id ? data.profiles.findIndex((p) => p.id === id) : data.profiles.indexOf(pst.activeProfile(data)); const p = data.profiles[Math.max(0, i)]; return p.name || t('prof.player', { n: Math.max(0, i) + 1 }); },
  add(o) { const p = pst.addProfile(data, o); if (p) { touch(p); flush(); profNotify('change'); } return p ? p.id : null; },
  rename(id, name) { const ok = pst.renameProfile(data, id, name); if (ok) { touch(data.profiles.find((x) => x.id === id)); flush(); profNotify('change'); } return ok; },
  setAvatar(id, a) { const ok = pst.setAvatar(data, id, a); if (ok) { touch(data.profiles.find((x) => x.id === id)); flush(); profNotify('change'); } return ok; },
  cloudIdOf: (id) => (data.profiles.find((p) => p.id === id) || {}).cloudId || '',
  remove(id) { const was = pst.activeProfile(data).id, ok = pst.removeProfile(data, id); if (ok) { imgs.removeProfile(id); flush(); profNotify(was === id ? 'switch' : 'change'); } return ok; },
  progressOf: (id) => (data.profiles.find((p) => p.id === id) || { progress: {} }).progress,
  switchTo(id) { if (id === pst.activeProfile(data).id) { go('home'); return true; } if (!pst.switchTo(data, id)) return false; flush(); profNotify('switch'); go('home'); return true; },
  on(fn) { profSubs.push(fn); return () => { const i = profSubs.indexOf(fn); if (i >= 0) profSubs.splice(i, 1); }; },
};
// the account sync's view of the children (sync.js). Nothing here runs unless an account is signed in.
const clone = (o) => JSON.parse(JSON.stringify(o));
export const cloudBridge = {
  dump: () => data.profiles.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, cloudId: p.cloudId || '', updatedAt: p.updatedAt || 0, progress: clone(p.progress) })),
  link(id, cloudId) { const p = data.profiles.find((x) => x.id === id); if (p && pst.isCloudId(cloudId)) { p.cloudId = cloudId.toLowerCase(); flush(); } },
  unlink(ids) { data.profiles.forEach((p) => { if (!ids || ids.includes(p.id)) delete p.cloudId; }); flush(); },
  // an account child new on this device (checked through migrate(), the same repair path as local data)
  importChild(c) {
    if (data.profiles.length >= pst.MAX_PROFILES) return null;
    const m = pst.migrate({ profiles: [{ name: c.name, avatar: c.avatar, progress: c.progress, cloudId: c.cloudId, updatedAt: c.updatedAt }] });
    const p = m.profiles[0]; let id = p.id; while (data.profiles.some((x) => x.id === id)) id = id + 'x'; p.id = id;
    data.profiles.push(p); flush(); profNotify('change'); return id;
  },
  // new content for a child that is already here (progress is replaced IN PLACE so code holding the object keeps working)
  apply(id, c) {
    const p = data.profiles.find((x) => x.id === id); if (!p) return false;
    const m = pst.migrate({ profiles: [{ id: p.id, name: c.name, avatar: c.avatar, progress: clone(c.progress), cloudId: c.cloudId || p.cloudId, updatedAt: c.updatedAt }] }).profiles[0];
    p.name = m.name; p.avatar = m.avatar; if (m.cloudId) p.cloudId = m.cloudId; if (m.updatedAt) p.updatedAt = m.updatedAt;
    Object.keys(p.progress).forEach((k) => delete p.progress[k]); Object.assign(p.progress, m.progress);
    flush(); profNotify(p.id === pst.activeProfile(data).id ? 'switch' : 'change'); return true;
  },
  removeLocal(id) { const was = pst.activeProfile(data).id, ok = pst.removeProfile(data, id); if (ok) { imgs.removeProfile(id); flush(); profNotify(was === id ? 'switch' : 'change'); } return ok; },
  // sign out and "remove from this device": every child that is in an account goes; at least one (empty) child stays
  removeLinked() {
    const was = pst.activeProfile(data).id, gone = data.profiles.filter((p) => p.cloudId).map((p) => p.id);
    if (!gone.length) return 0;
    if (gone.length === data.profiles.length) {      // all of them: the first one stays, as a new empty child
      const keep = data.profiles[0]; keep.name = ''; Object.keys(keep.progress).forEach((k) => delete keep.progress[k]); delete keep.cloudId; delete keep.updatedAt; imgs.removeProfile(keep.id); gone.shift();
    }
    gone.forEach((id) => { pst.removeProfile(data, id); imgs.removeProfile(id); });
    flush(); profNotify(gone.includes(was) ? 'switch' : 'change'); return gone.length;
  },
  onChange(fn) { localSubs.push(fn); return () => { const i = localSubs.indexOf(fn); if (i >= 0) localSubs.splice(i, 1); }; },
};
export const uiLang = () => data.settings.lang;
export const langs = () => (data.settings.lang2 ? [data.settings.lang, data.settings.lang2] : [data.settings.lang]);
voice.bind({ langs, style: () => data.settings.style });
function applySetting(k, v) {
  if (k === 'easyRead' || k === 'cbSafe' || k === 'lessMotion') applyA11y();
  if (k === 'voiceVol') voice.setVolume(v);
  if (k === 'sfxVol') sfx.setVolume(v);
}

export const appEl = document.getElementById('app');
const screens = {}; let current = null, currentName = null;
export const LAZY = {
  quest: './quest.js', games: './games.js', stickers: './rewards.js', parent: './parent.js',
  lessons: './lessons.js', myday: './myday.js', wallclock: './wallclock.js', twoplayer: './twoplayer.js',
  sayit: './sayit.js', howlong: './howlong.js', certificate: './certificate.js', profiles: './profiles.js',
};
export function registerScreen(name, def) { screens[name] = def; }
export const currentScreen = () => currentName;
let navToken = 0;
export async function go(name, params) {
  const my = ++navToken;
  if (!screens[name] && LAZY[name]) { try { await import(LAZY[name]); } catch (e) { /* not built yet: placeholder */ } }
  if (my !== navToken) return;
  if (current && current.unmount) { try { current.unmount(); } catch (e) { console.error(e); } }
  voice.stop(); voice.resetNote();
  appEl.innerHTML = '';
  const def = screens[name] || screens.placeholder;
  const el = document.createElement('div'); el.className = 'screen screen-' + name; appEl.appendChild(el);
  current = def; currentName = name;
  def.mount(el, Object.assign({ name }, params));
  applyDom(el); window.scrollTo(0, 0);
  try { location.hash = name === 'home' ? '' : name; } catch (e) {}
}
export function sayUi(id, { onEnd } = {}) { return voice.sayKey(id.replace(/^ui_/, 'say.'), { onEnd }); }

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
export function langSwitch() { return langButton(); }
export function makeHeader({ titleKey, backTo = 'home', onBack } = {}) {
  const h = document.createElement('header'); h.className = 'topbar';
  h.innerHTML = `<button type="button" class="hbtn back" data-i18n-aria="nav.back" data-i18n-title="nav.back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span class="lbl" data-i18n="nav.back"></span></button>` +
    `<h1 class="ptitle" ${titleKey ? `data-i18n="${titleKey}"` : ''}></h1><div class="hslot"></div>`;
  h.querySelector('.back').addEventListener('click', () => { if (onBack) onBack(); else go(backTo); });
  h.querySelector('.hslot').appendChild(langButton());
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
export function mountSoon(el, titleKey) {
  el.appendChild(makeHeader({ titleKey }));
  const m = document.createElement('main'); m.className = 'placeholder';
  m.innerHTML = tikSvg({ mood: 'think' }) + `<h2 data-i18n="soon.title"></h2><p data-i18n="soon.text"></p><button class="btn btn-big" data-i18n="nav.home"></button>`;
  m.querySelector('button').addEventListener('click', () => go('home')); el.appendChild(m);
}
registerScreen('placeholder', { mount(el, params) { mountSoon(el, 'home.' + (params.name === 'parent' ? 'grownups' : params.name)); }, unmount() {} });

// ---------- reading, colour and movement switches: classes on <html> (css/f2.css and the design agent's styles read them)
addStrings({ 'prof.player': { en: 'Player {n}', af: 'Speler {n}' } });
function sysReduce() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
export function applyA11y() {
  const c = document.documentElement.classList;
  c.toggle('easy-read', !!data.settings.easyRead); c.toggle('cb-safe', !!data.settings.cbSafe); c.toggle('less-motion', !!settings.get('lessMotion'));
}
try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => { if (data.settings.lessMotion === undefined) { applyA11y(); notify('lessMotion', settings.get('lessMotion')); } }); } catch (e) {}
applyA11y();
// ---------- the look (theme), per child
export const look = {
  ids: LOOK_IDS,
  get: () => { const v = store.get('look', 'default'); return LOOK_IDS.includes(v) ? v : 'default'; },
  set(id) { if (!LOOK_IDS.includes(id)) id = 'default'; store.set('look', id); applyLook(); notify('look', id); },
};
let picsFor = null;   // the child whose own pictures (imgstore.js) are loaded
export function applyLook() {
  const id = look.get(), c = document.documentElement.classList, pid = pst.activeProfile(data).id;
  if (picsFor !== pid) { picsFor = pid; imgs.load(pid); }
  LOOKS.forEach((l) => { if (l.cls) c.toggle(l.cls, l.id === id); });
  document.dispatchEvent(new CustomEvent('clockquest:look', { detail: { id } }));
}
applyLook();
profiles.on((k) => { if (k === 'switch') { applyLook(); notify('look', look.get()); } });

// ---------- boot
document.title = t('app.title');
voice.setVolume(data.settings.voiceVol); sfx.setVolume(data.settings.sfxVol);
langReady = Promise.all([setUiLang(data.settings.lang), loadPack(data.settings.lang), data.settings.lang2 ? loadPack(data.settings.lang2) : null]).then(() => { document.title = t('app.title'); });
langReady.then(() => Promise.all([import('./home.js'), import('./play.js'), import('./rewards.js')])).then(() => {
  const first = (location.hash || '').replace('#', '');
  go(first === 'play' ? 'play' : 'home');
  // signed in to a parent account: bring the children up to date (only then is the sync code loaded at all)
  import('./cloud.js').then((c) => { if (c.enabled() && c.session()) import('./sync.js').then((m) => m.init()); }).catch(() => {});
});
