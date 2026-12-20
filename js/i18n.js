/* i18n.js - UI strings, the language table and language packs (22 languages).
 * API:
 *   LANGS                [{code, name (native), english, dir:'ltr'|'rtl', script, speech:[device voice tags]}]  the 22 languages, table order
 *   MAIN_LANGS           ['en','de','nl','ja','es','pt','af']  the seven main languages (LANGS rows also carry main:true)
 *   ORDERED_LANGS        LANGS reordered: the main seven first, then the other 15 in table order (picker, second-language row, Language check)
 *   langInfo(code)       -> the LANGS row (or the English row)
 *   t(key, vars?)        -> string in the UI language, else English, else the key. '{name}' placeholders filled from vars
 *   tIn(code, key, vars?)-> same, in a given language (used by the picker, Language check, voice.sayKey)
 *   setUiLang(code)      -> Promise. Loads the pack, then sets <html lang dir>, class "script-<script> lang-<code>", notifies onUiLang.
 *                           Never throws; a missing/broken pack falls back to English text.
 *   getUiLang(), onUiLang(fn) -> unsubscribe  (fn(code) after every UI language change)
 *   loadPack(code)       -> Promise<pack|null>. import('./lang/<code>.js'), cached. null when the file is missing or throws.
 *   getPack(code)        -> pack already loaded or null (sync).  packStatus(code) -> 'ok'|'missing'|'error'|'loading'|'unloaded', packError(code)
 *   applyDom(root)       fills data-i18n (textContent), data-i18n-aria (aria-label), data-i18n-title (title)
 *   addStrings({key:{en, af, ...}})  register keys; en and af come from code and win over js/lang/en.js / af.js
 *   STRINGS              the en/af source table (read-only use; lang-src/all.json is generated from it by tools/list-strings.mjs)
 * Pack contract: see PLAN-ROUND2.md R1.1.
 */
export const LANGS = [
  { code: 'en', name: 'English', english: 'English', dir: 'ltr', script: 'latn', speech: ['en-GB', 'en-US', 'en-ZA', 'en'] },
  { code: 'af', name: 'Afrikaans', english: 'Afrikaans', dir: 'ltr', script: 'latn', speech: ['af-ZA', 'af'] },
  { code: 'zh', name: '\u4e2d\u6587', english: 'Mandarin Chinese', dir: 'ltr', script: 'hans', speech: ['zh-CN', 'cmn-CN', 'zh'] },
  { code: 'hi', name: '\u0939\u093f\u0928\u094d\u0926\u0940', english: 'Hindi', dir: 'ltr', script: 'deva', speech: ['hi-IN', 'hi'] },
  { code: 'es', name: 'Espa\u00f1ol', english: 'Spanish', dir: 'ltr', script: 'latn', speech: ['es-ES', 'es-MX', 'es-US', 'es'] },
  { code: 'ar', name: '\u0627\u0644\u0639\u0631\u0628\u064a\u0629', english: 'Standard Arabic', dir: 'rtl', script: 'arab', speech: ['ar-SA', 'ar-001', 'ar'] },
  { code: 'fr', name: 'Fran\u00e7ais', english: 'French', dir: 'ltr', script: 'latn', speech: ['fr-FR', 'fr-CA', 'fr'] },
  { code: 'bn', name: '\u09ac\u09be\u0982\u09b2\u09be', english: 'Bengali', dir: 'ltr', script: 'beng', speech: ['bn-IN', 'bn-BD', 'bn'] },
  { code: 'pt', name: 'Portugu\u00eas', english: 'Portuguese (Brazil)', dir: 'ltr', script: 'latn', speech: ['pt-BR', 'pt-PT', 'pt'] },
  { code: 'ru', name: '\u0420\u0443\u0441\u0441\u043a\u0438\u0439', english: 'Russian', dir: 'ltr', script: 'cyrl', speech: ['ru-RU', 'ru'] },
  { code: 'id', name: 'Bahasa Indonesia', english: 'Indonesian', dir: 'ltr', script: 'latn', speech: ['id-ID', 'id'] },
  { code: 'ur', name: '\u0627\u0631\u062f\u0648', english: 'Urdu', dir: 'rtl', script: 'arab', speech: ['ur-PK', 'ur-IN', 'ur'] },
  { code: 'de', name: 'Deutsch', english: 'German', dir: 'ltr', script: 'latn', speech: ['de-DE', 'de'] },
  { code: 'ja', name: '\u65e5\u672c\u8a9e', english: 'Japanese', dir: 'ltr', script: 'jpan', speech: ['ja-JP', 'ja'] },
  { code: 'pcm', name: 'Naij\u00e1', english: 'Nigerian Pidgin', dir: 'ltr', script: 'latn', speech: ['pcm-NG', 'en-NG', 'en-GB', 'en'] },
  { code: 'arz', name: '\u0645\u0635\u0631\u064a', english: 'Egyptian Arabic', dir: 'rtl', script: 'arab', speech: ['ar-EG', 'ar'] },
  { code: 'mr', name: '\u092e\u0930\u093e\u0920\u0940', english: 'Marathi', dir: 'ltr', script: 'deva', speech: ['mr-IN', 'mr'] },
  { code: 'vi', name: 'Ti\u1ebfng Vi\u1ec7t', english: 'Vietnamese', dir: 'ltr', script: 'latn', speech: ['vi-VN', 'vi'] },
  { code: 'te', name: '\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41', english: 'Telugu', dir: 'ltr', script: 'telu', speech: ['te-IN', 'te'] },
  { code: 'ha', name: 'Hausa', english: 'Hausa', dir: 'ltr', script: 'latn', speech: ['ha-NG', 'ha'] },
  { code: 'tr', name: 'T\u00fcrk\u00e7e', english: 'Turkish', dir: 'ltr', script: 'latn', speech: ['tr-TR', 'tr'] },
  { code: 'nl', name: 'Nederlands', english: 'Dutch', dir: 'ltr', script: 'latn', speech: ['nl-NL', 'nl-BE', 'nl'] },
];
// the seven "main" languages, in the order the picker shows them; the rest follow in table order
export const MAIN_LANGS = ['en', 'de', 'nl', 'ja', 'es', 'pt', 'af'];
LANGS.forEach((l) => { l.main = MAIN_LANGS.includes(l.code); });
export const ORDERED_LANGS = MAIN_LANGS.map((c) => LANGS.find((l) => l.code === c)).concat(LANGS.filter((l) => !l.main));
export const langInfo = (code) => LANGS.find((l) => l.code === code) || LANGS[0];
const known = (code) => LANGS.some((l) => l.code === code);

export const STRINGS = {

  'app.title': { en: 'Clock Quest', af: 'Klok-Avontuur' },
  'home.start': { en: 'Start', af: 'Begin' },
  'home.tagline': { en: "Let's learn to tell the time!", af: 'Kom ons leer klok lees!' },
  'home.play': { en: 'Play', af: 'Speel' },
  'home.quest': { en: 'Quest', af: 'Soektog' },
  'home.games': { en: 'Games', af: 'Speletjies' },
  'home.stickers': { en: 'Stickers', af: 'Plakkers' },
  'home.grownups': { en: 'Grown-ups', af: 'Grootmense' },
  'home.hold': { en: 'Hold for 2 seconds', af: 'Hou vir 2 sekondes vas' },
  'nav.back': { en: 'Back', af: 'Terug' },
  'nav.close': { en: 'Close', af: 'Sluit' },
  'nav.home': { en: 'Home', af: 'Tuis' },
  'soon.title': { en: 'Coming soon!', af: 'Kom binnekort!' },
  'soon.text': { en: 'Tik is still building this part.', af: 'Tik bou nog aan hierdie deel.' },
  'play.title': { en: 'Play with the clock', af: 'Speel met die horlosie' },
  'play.hint': { en: 'Drag the long blue hand or the short red hand. Tap a number!', af: 'Sleep die lang blou wyser of die kort rooi wyser. Tik op \'n getal!' },
  'play.sayit': { en: 'Say it', af: 'Sê dit' },
  'play.surprise': { en: 'Surprise me', af: 'Verras my' },
  'play.now': { en: 'Now', af: 'Nou' },
  'play.count5': { en: 'Count in fives', af: 'Tel in vywe' },
  'play.stop': { en: 'Stop', af: 'Stop' },
  'play.itis': { en: 'The time is', af: 'Dit is' },
  'play.settings': { en: 'Settings', af: 'Instellings' },
  'view.label': { en: 'Clock view', af: 'Horlosie-aansig' },
  'view.classic': { en: 'Classic', af: 'Klassiek' },
  'view.rings': { en: 'Two rings', af: 'Twee ringe' },
  'lang.label': { en: 'Language', af: 'Taal' },
  'style.label': { en: 'How to say it', af: 'Hoe om dit te sê' },
  'style.clock': { en: 'Clock talk', af: 'Horlosie-praat' },
  'style.digital': { en: 'Digital talk', af: 'Digitale praat' },
  'hours.label': { en: 'Hours', af: 'Ure' },
  'hours.12': { en: '12 hour', af: '12 uur' },
  'hours.24': { en: '24 hour', af: '24 uur' },
  'help.label': { en: 'Helpers', af: 'Helpers' },
  'help.quarters': { en: 'Quarters', af: 'Kwarte' },
  'help.halves': { en: 'Past / To', af: 'Oor / Voor' },
  'help.slice': { en: 'Pizza slice', af: 'Pizza-skyfie' },
  'help.zone': { en: 'Hour zone', af: 'Uur-sone' },
  'help.handles': { en: 'Handles', af: 'Handvatsels' },
  'help.fives': { en: 'Fives', af: 'Vywe' },
  'help.minnums': { en: 'Minute numbers', af: 'Minuutgetalle' },
  'help.hournums': { en: 'Hour numbers', af: 'Uurgetalle' },
  'help.sky': { en: 'Day and night', af: 'Dag en nag' },
  'hn.all': { en: 'All', af: 'Alles' },
  'hn.quarters': { en: '12 3 6 9', af: '12 3 6 9' },
  'hn.none': { en: 'None', af: 'Geen' },
  'sound.label': { en: 'Sound', af: 'Klank' },
  'sound.voice': { en: 'Voice', af: 'Stem' },
  'sound.fx': { en: 'Effects', af: 'Effekte' },
  'dig.label': { en: 'Digital clock', af: 'Digitale horlosie' },
  'dig.hourUp': { en: 'Hour up', af: 'Uur op' },
  'dig.hourDown': { en: 'Hour down', af: 'Uur af' },
  'dig.minUp': { en: 'Minute up', af: 'Minuut op' },
  'dig.minDown': { en: 'Minute down', af: 'Minuut af' },
  'dig.am': { en: 'AM', af: 'VM' },
  'dig.pm': { en: 'PM', af: 'NM' },
  'clock.aria': { en: 'Clock', af: 'Horlosie' },
  'clock.q1': { en: 'quarter past', af: 'kwart oor' },
  'clock.q2': { en: 'half past', af: 'half' },
  'clock.q3': { en: 'quarter to', af: 'kwart voor' },
  'clock.q4': { en: "o'clock", af: 'uur' },
  'clock.past': { en: 'PAST', af: 'OOR' },
  'clock.to': { en: 'TO', af: 'VOOR' },
  'hand.long': { en: 'long hand', af: 'lang wyser' },
  'hand.short': { en: 'short hand', af: 'kort wyser' },
  'sky.day': { en: 'Day', af: 'Dag' },
  'sky.night': { en: 'Night', af: 'Nag' },
  // language names for the Grown-ups sound check (clip languages)
  'lang.en': { en: 'English', af: 'English' }, 'lang.af': { en: 'Afrikaans', af: 'Afrikaans' },
  // language picker
  'lang.btn': { en: 'Language', af: 'Taal' },
  'lang.pick.title': { en: 'Choose a language', af: "Kies 'n taal" },
  'lang.more': { en: 'More languages', af: 'Meer tale' },
  'lang.second': { en: 'Second language', af: 'Tweede taal' },
  'lang.second.hint': { en: 'Times are shown and spoken in both languages.', af: 'Tye word in albei tale gewys en gesê.' },
  'lang.none': { en: 'None', af: 'Geen' },
  'lang.current': { en: 'chosen', af: 'gekies' },
  'lang.done': { en: 'Done', af: 'Klaar' },
  'voice.none': { en: 'No voice for this language on this device. You can still read the words.', af: 'Geen stem vir hierdie taal op hierdie toestel nie. Jy kan nog die woorde lees.' },
  // new screens (Home tiles, headers)
  'home.lessons': { en: 'Lessons', af: 'Lesse' },
  'home.myday': { en: 'My day', af: 'My dag' },
  'home.wallclock': { en: 'Wall clock', af: 'Muurhorlosie' },
  'home.twoplayer': { en: 'Two players', af: 'Twee spelers' },
  'home.sayit': { en: 'Say it yourself', af: 'Sê dit self' },
  'home.howlong': { en: 'How long until...?', af: 'Hoe lank tot...?' },
  'home.certificate': { en: 'Certificate', af: 'Sertifikaat' },
  'home.profiles': { en: 'Who is playing?', af: 'Wie speel?' },
  'home.more': { en: 'More to explore', af: 'Meer om te ontdek' },
  'g.howlong': { en: 'How long until...?', af: 'Hoe lank tot...?' },
  'g.howlong.d': { en: 'How many minutes until the time shown?', af: 'Hoeveel minute tot die tyd wat gewys word?' },
  'g.sayit': { en: 'Say it yourself', af: 'Sê dit self' },
  'g.sayit.d': { en: 'Say the time out loud and listen to yourself.', af: 'Sê die tyd hardop en luister na jouself.' },
  'g.soon': { en: 'Coming soon', af: 'Kom binnekort' }
};

// ---------- registry: STR[code][key]. en/af come from STRINGS + addStrings (and win over their pack), others from packs.
const STR = { en: {}, af: {} };
const packs = {};     // code -> pack
const status = {};    // code -> 'loading'|'ok'|'missing'|'error'
const errors = {};
const loading = {};   // code -> Promise
let ui = 'en', uiToken = 0; const subs = [];
export function addStrings(obj) {
  for (const [key, v] of Object.entries(obj)) {
    for (const code of Object.keys(v)) { (STR[code] || (STR[code] = {}))[key] = v[code]; }
    STRINGS[key] = Object.assign(STRINGS[key] || {}, v);
  }
}
addStrings(STRINGS);

function mergePack(code, pack) {
  const own = STR[code] || {};
  // en and af: strings registered in code win over the generated pack; other languages: the pack is the source
  STR[code] = (code === 'en' || code === 'af') ? Object.assign({}, pack.strings || {}, own) : Object.assign({}, own, pack.strings || {});
}
export function loadPack(code) {
  if (!known(code)) return Promise.resolve(null);
  if (loading[code]) return loading[code];
  status[code] = 'loading';
  loading[code] = import('./lang/' + code + '.js').then((m) => {
    const p = m && m.default;
    if (!p || typeof p !== 'object') throw new Error('no default export');
    packs[code] = p; status[code] = 'ok'; mergePack(code, p); return p;
  }).catch((e) => {
    const missing = /Failed to fetch|Failed to load|error loading|404|Cannot find|not found|Importing a module script failed/i.test(String(e && e.message));
    status[code] = missing ? 'missing' : 'error'; errors[code] = String((e && e.message) || e); return null;
  });
  return loading[code];
}
export const getPack = (code) => packs[code] || null;
export const packStatus = (code) => status[code] || 'unloaded';
export const packError = (code) => errors[code] || '';

function fill(s, vars) { return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s; }
export function tIn(code, key, vars) {
  const own = STR[code] && STR[code][key];
  const s = own != null && own !== '' ? own : (STR.en[key] != null ? STR.en[key] : key);
  return fill(s, vars);
}
export const t = (key, vars) => tIn(ui, key, vars);

const htmlLangOf = (code) => (code === 'zh' ? 'zh-Hans' : code);
function applyHtml(code) {
  const info = langInfo(code), root = document.documentElement, pack = packs[code];
  const dir = (pack && pack.dir) || info.dir, script = (pack && pack.script) || info.script;
  root.lang = htmlLangOf(code); root.dir = dir;
  Array.from(root.classList).filter((c) => c.startsWith('script-') || c.startsWith('lang-')).forEach((c) => root.classList.remove(c));
  root.classList.add('script-' + script, 'lang-' + code);
}
export async function setUiLang(code) {
  if (!known(code)) code = 'en';
  const my = ++uiToken;
  await loadPack('en'); await loadPack(code);   // English is the fallback and is always loaded
  if (my !== uiToken) return;
  const changed = code !== ui; ui = code; applyHtml(code);
  if (changed) subs.slice().forEach((f) => { try { f(code); } catch (e) { console.error(e); } });
}
export const getUiLang = () => ui;
export function onUiLang(fn) { subs.push(fn); return () => { const i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; }
export function applyDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((e) => { e.textContent = t(e.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.i18nAria)));
  root.querySelectorAll('[data-i18n-title]').forEach((e) => e.setAttribute('title', t(e.dataset.i18nTitle)));
}
