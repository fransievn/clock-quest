/* i18n.js - every UI string, English and Afrikaans.
 * API: t(key, vars?) -> string in the current UI language ('{name}' placeholders filled from vars)
 *      setUiLang('en'|'af'), getUiLang(), onUiLang(fn) -> unsubscribe
 *      applyDom(root)   fills elements with data-i18n="key" (textContent), data-i18n-aria="key" (aria-label), data-i18n-title
 *      STRINGS          the table {key:{en,af}}  (the Quest/Games/Parent agent may add with addStrings({...}))
 *      addStrings(obj)  merge more keys: {'key': {en:'..', af:'..'}}
 */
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
  'lang.en': { en: 'English', af: 'English' },
  'lang.af': { en: 'Afrikaans', af: 'Afrikaans' },
  'lang.en.s': { en: 'EN', af: 'EN' }, 'lang.af.s': { en: 'AF', af: 'AF' }, 'lang.both.s': { en: 'EN+AF', af: 'EN+AF' },
  'lang.both': { en: 'Both', af: 'Albei' },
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
};
let ui = 'en'; const subs = [];
export function addStrings(obj) { Object.assign(STRINGS, obj); }
export function t(key, vars) {
  const e = STRINGS[key]; let s = e ? (e[ui] || e.en) : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}
export function setUiLang(l) { if (l !== 'en' && l !== 'af') l = 'en'; if (l === ui) return; ui = l; document.documentElement.lang = l; subs.slice().forEach((f) => f(l)); }
export function getUiLang() { return ui; }
export function onUiLang(fn) { subs.push(fn); return () => { const i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; }
export function applyDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((e) => { e.textContent = t(e.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.i18nAria)));
  root.querySelectorAll('[data-i18n-title]').forEach((e) => e.setAttribute('title', t(e.dataset.i18nTitle)));
}
