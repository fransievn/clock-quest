/* rewards.js - stars, sticker book, trophies, day streak, clock themes. Registers the 'stickers' screen.
 * Exports (for quest.js, games.js, parent.js):
 *   awardStars(n) -> new total      add stars; unlocks milestone stickers
 *   awardSticker(id) -> bool        id from STICKERS (e.g. 'level3', 'boat'); shows a toast the first time
 *   hasSticker(id), getStars(), getStreak() -> {current, best}
 *   levelState() -> {1:{medal,best,plays}}, highestUnlocked(), isUnlocked(n), saveLevelResult(n, stars, perRound) -> {medal, isNew, firstPass}
 *   confetti(parentEl, count), stickerSvg(id), STICKERS, THEMES
 *   getTheme(), setTheme(id), themeUnlocked(id)
 *   recordPlay()                    streak of days played (called once at start-up)
 * Stored under store key 'rewards': {stars, stickers:{id:ts}, theme, lastDay, streak, best}  and 'quest.levels'.
 */
import { registerScreen, go, store, makeHeader, seg, uiLang, profiles } from './main.js';
import { voice } from './voice.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import { sfx } from './sfx.js';
import { fx } from './fx.js';
import { mapStars } from './qlogic.js';
import { certUnlocked } from './cert-lock.js';

const INK = '#1F2A55';
const o = (x) => `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" ${x}`;
const S = {
  sun: () => `<g stroke="#FF9F1C" stroke-width="4" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<line x1="${32 + Math.cos(a) * 17}" y1="${32 + Math.sin(a) * 17}" x2="${32 + Math.cos(a) * 25}" y2="${32 + Math.sin(a) * 25}"/>`; }).join('')}</g><circle cx="32" cy="32" r="12" fill="#FFC93C" ${o('')}/><circle cx="28" cy="30" r="1.8" fill="${INK}"/><circle cx="36" cy="30" r="1.8" fill="${INK}"/><path d="M28 36 q4 4 8 0" fill="none" ${o('')}/>`,
  rainbow: () => `<g fill="none" stroke-width="6" stroke-linecap="butt"><path d="M7 44 A25 25 0 0 1 57 44" stroke="#FF5A5F"/><path d="M13 44 A19 19 0 0 1 51 44" stroke="#FFC93C"/><path d="M19 44 A13 13 0 0 1 45 44" stroke="#3DBE6E"/></g><ellipse cx="9" cy="47" rx="9" ry="6" fill="#fff" ${o('')}/><ellipse cx="55" cy="47" rx="9" ry="6" fill="#fff" ${o('')}/>`,
  tree: () => `<rect x="28" y="38" width="8" height="18" rx="2" fill="#9B5B2A" ${o('')}/><circle cx="32" cy="27" r="16" fill="#3DBE6E" ${o('')}/><circle cx="26" cy="24" r="3" fill="#FF5A5F"/><circle cx="38" cy="30" r="3" fill="#FF5A5F"/>`,
  flower: () => `<path d="M32 36 V58" stroke="#2E9B57" stroke-width="4" stroke-linecap="round"/><path d="M32 50 q10 -2 12 -10 q-10 0 -12 10" fill="#3DBE6E" ${o('')}/>${Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `<circle cx="${32 + Math.cos(a) * 11}" cy="${22 + Math.sin(a) * 11}" r="8" fill="#FF8FB8" ${o('')}/>`; }).join('')}<circle cx="32" cy="22" r="7" fill="#FFC93C" ${o('')}/>`,
  fish: () => `<path d="M10 32 Q24 12 44 28 L58 18 L56 46 L44 36 Q24 52 10 32 Z" fill="#FF9F1C" ${o('')}/><circle cx="21" cy="30" r="3" fill="#fff" ${o('')}/><circle cx="21" cy="30" r="1" fill="${INK}"/><path d="M32 24 q4 8 0 16" fill="none" ${o('')}/>`,
  moon: () => `<path d="M40 8 A24 24 0 1 0 56 42 A19 19 0 0 1 40 8 Z" fill="#FFE08A" ${o('')}/><circle cx="26" cy="30" r="3" fill="#F3C85C"/><circle cx="31" cy="42" r="2" fill="#F3C85C"/><path d="M52 14 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" fill="#FFC93C"/>`,
  rocket: () => `<path d="M32 5 Q46 18 42 42 H22 Q18 18 32 5Z" fill="#fff" ${o('')}/><circle cx="32" cy="24" r="6" fill="#59B4F5" ${o('')}/><path d="M22 34 L12 46 L22 44Z M42 34 L52 46 L42 44Z" fill="#FF5A5F" ${o('')}/><path d="M26 42 Q32 62 38 42Z" fill="#FFC93C" ${o('')}/>`,
  crown: () => `<path d="M10 46 L8 20 L22 32 L32 14 L42 32 L56 20 L54 46 Z" fill="#FFC93C" ${o('')}/><rect x="10" y="46" width="44" height="8" rx="3" fill="#FF9F1C" ${o('')}/><circle cx="8" cy="19" r="3.5" fill="#FF5A5F" ${o('')}/><circle cx="32" cy="13" r="3.5" fill="#59B4F5" ${o('')}/><circle cx="56" cy="19" r="3.5" fill="#3DBE6E" ${o('')}/>`,
  owl: () => `<ellipse cx="32" cy="36" rx="20" ry="22" fill="#B9733A" ${o('')}/><path d="M14 22 L12 8 L26 16Z M50 22 L52 8 L38 16Z" fill="#9B5B2A" ${o('')}/><ellipse cx="32" cy="42" rx="12" ry="14" fill="#FFE8C2"/><circle cx="23" cy="28" r="8" fill="#fff" ${o('')}/><circle cx="41" cy="28" r="8" fill="#fff" ${o('')}/><circle cx="24" cy="29" r="3.5" fill="${INK}"/><circle cx="40" cy="29" r="3.5" fill="${INK}"/><path d="M28 35 L36 35 L32 42Z" fill="#FFB020" ${o('')}/>`,
  butterfly: () => `<path d="M32 30 Q10 6 8 26 Q8 38 32 34Z M32 30 Q54 6 56 26 Q56 38 32 34Z" fill="#B58CFF" ${o('')}/><path d="M32 34 Q14 40 18 54 Q30 54 32 38Z M32 34 Q50 40 46 54 Q34 54 32 38Z" fill="#FF8FB8" ${o('')}/><rect x="29.5" y="20" width="5" height="30" rx="2.5" fill="${INK}"/><path d="M31 21 Q26 12 22 12 M33 21 Q38 12 42 12" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`,
  apple: () => `<path d="M32 18 Q18 10 12 26 Q8 46 22 56 Q32 60 32 56 Q32 60 42 56 Q56 46 52 26 Q46 10 32 18Z" fill="#FF5A5F" ${o('')}/><path d="M32 18 Q32 10 36 6" fill="none" ${o('')}/><path d="M34 12 Q44 4 50 10 Q42 18 34 12Z" fill="#3DBE6E" ${o('')}/><path d="M20 28 q-2 8 2 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`,
  balloon: () => `<ellipse cx="32" cy="26" rx="17" ry="20" fill="#FF5A5F" ${o('')}/><path d="M29 46 L35 46 L32 51Z" fill="#D8353B" ${o('')}/><path d="M32 51 Q26 56 32 60" fill="none" ${o('')}/><path d="M22 18 q2 -6 8 -8" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".75"/>`,
  heart: () => `<path d="M32 56 C8 40 6 22 18 15 C25 11 31 16 32 21 C33 16 39 11 46 15 C58 22 56 40 32 56Z" fill="#FF5A8A" ${o('')}/><path d="M17 24 q1 -5 6 -6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`,
  cupcake: () => `<path d="M14 32 L20 56 H44 L50 32Z" fill="#FFB36B" ${o('')}/><path d="M22 34 L25 54 M32 34 V54 M42 34 L39 54" stroke="#E58A3C" stroke-width="2.5" fill="none"/><path d="M12 32 Q10 20 22 20 Q22 8 32 10 Q44 8 42 20 Q54 20 52 32Z" fill="#FF8FB8" ${o('')}/><circle cx="32" cy="8" r="4.5" fill="#FF5A5F" ${o('')}/>`,
  turtle: () => `<ellipse cx="32" cy="38" rx="21" ry="15" fill="#3DBE6E" ${o('')}/><path d="M20 38 h24 M32 24 v28 M24 28 l-2 20 M40 28 l2 20" stroke="#2E9B57" stroke-width="2.5" fill="none"/><circle cx="57" cy="34" r="6" fill="#7FD99E" ${o('')}/><circle cx="59" cy="33" r="1.4" fill="${INK}"/><rect x="14" y="48" width="9" height="9" rx="3" fill="#7FD99E" ${o('')}/><rect x="40" y="48" width="9" height="9" rx="3" fill="#7FD99E" ${o('')}/>`,
  gem: () => `<path d="M16 12 H48 L58 26 L32 58 L6 26Z" fill="#59D2E8" ${o('')}/><path d="M6 26 H58 M16 12 L24 26 L32 58 L40 26 L48 12 M24 26 L32 12 L40 26" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" opacity=".8"/>`,
  cloud: () => `<path d="M16 46 Q4 46 6 35 Q8 26 18 27 Q20 14 33 15 Q46 14 47 28 Q60 28 58 40 Q57 46 48 46Z" fill="#fff" ${o('')}/><path d="M24 38 q4 4 8 0 M38 38 q0 0 0 0" fill="none" stroke="#9AC4FF" stroke-width="3" stroke-linecap="round"/>`,
  bee: () => `<ellipse cx="22" cy="22" rx="9" ry="12" fill="#DDEBFF" ${o('')} transform="rotate(-25 22 22)"/><ellipse cx="40" cy="20" rx="9" ry="12" fill="#DDEBFF" ${o('')} transform="rotate(25 40 20)"/><ellipse cx="32" cy="38" rx="20" ry="15" fill="#FFC93C" ${o('')}/><path d="M26 25 V51 M36 25 V51" stroke="${INK}" stroke-width="5"/><circle cx="46" cy="36" r="2" fill="${INK}"/><path d="M52 38 l8 2" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
  boat: () => `<path d="M32 6 V40 M32 8 L52 36 H32Z" fill="#fff" ${o('')}/><path d="M32 14 L16 36 H32Z" fill="#FF5A5F" ${o('')}/><path d="M8 42 H56 L48 56 H16Z" fill="#9B5B2A" ${o('')}/><path d="M4 60 q6 -5 12 0 t12 0 t12 0 t12 0 t12 0" fill="none" stroke="#59B4F5" stroke-width="3" stroke-linecap="round"/>`,
  kite: () => `<path d="M32 4 L50 24 L32 46 L14 24Z" fill="#FF8FB8" ${o('')}/><path d="M32 4 V46 M14 24 H50" stroke="#fff" stroke-width="2.5" opacity=".8"/><path d="M32 46 Q24 52 32 56 Q40 60 32 62" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/><path d="M28 54 l-5 2 M36 59 l5 2" stroke="#FFC93C" stroke-width="3" stroke-linecap="round"/>`,
  cat: () => `<path d="M12 28 L10 8 L24 16Z M52 28 L54 8 L40 16Z" fill="#FFB36B" ${o('')}/><ellipse cx="32" cy="36" rx="22" ry="19" fill="#FFB36B" ${o('')}/><circle cx="24" cy="33" r="3.2" fill="${INK}"/><circle cx="40" cy="33" r="3.2" fill="${INK}"/><path d="M29 40 L35 40 L32 44Z" fill="#FF8FB8" ${o('')}/><path d="M32 44 q-4 4 -8 1 M32 44 q4 4 8 1 M8 38 l10 2 M56 38 l-10 2" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,
  house: () => `<rect x="12" y="28" width="40" height="28" rx="2" fill="#FFD3B0" ${o('')}/><path d="M6 30 L32 8 L58 30Z" fill="#FF5A5F" ${o('')}/><rect x="27" y="40" width="11" height="16" rx="2" fill="#9B5B2A" ${o('')}/><rect x="16" y="34" width="8" height="8" fill="#BDECC6" ${o('')}/><rect x="42" y="34" width="6" height="8" fill="#BDECC6" ${o('')}/>`,
  star: () => `<path d="M32 5 L40 24 L60 25 L44 38 L50 58 L32 46 L14 58 L20 38 L4 25 L24 24Z" fill="#FFC93C" ${o('')}/><circle cx="26" cy="30" r="2" fill="${INK}"/><circle cx="38" cy="30" r="2" fill="${INK}"/><path d="M27 37 q5 4 10 0" fill="none" ${o('')}/>`,
  cactus: () => `<rect x="24" y="12" width="16" height="44" rx="8" fill="#3DBE6E" ${o('')}/><path d="M24 34 H16 Q12 34 12 30 V22 M40 28 H48 Q52 28 52 24 V16" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M24 34 H16 Q12 34 12 30 V22 M40 28 H48 Q52 28 52 24 V16" fill="none" stroke="#3DBE6E" stroke-width="4" stroke-linecap="round"/><path d="M30 24 v-3 M34 38 v-3 M31 46 v-3" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><rect x="18" y="54" width="28" height="7" rx="3" fill="#FF8F5A" ${o('')}/>`,
};
const MILESTONES = [['owl', 10], ['butterfly', 25], ['apple', 50], ['balloon', 80], ['heart', 120], ['cupcake', 170], ['turtle', 230], ['gem', 300]];
const LEVEL_ST = ['sun', 'rainbow', 'tree', 'flower', 'fish', 'moon', 'rocket', 'crown'];
const OTHER = [['cloud', 'streak3'], ['bee', 'streak7'], ['boat', 'firstgame'], ['kite', 'beat10'], ['cat', 'match8'], ['cactus', 'stop400'], ['house', 'practice'], ['star', 'perfect']];
export const STICKERS = [
  ...LEVEL_ST.map((id, i) => ({ id, kind: 'level', n: i + 1 })), ...MILESTONES.map(([id, n]) => ({ id, kind: 'stars', n })), ...OTHER.map(([id, why]) => ({ id, kind: 'other', why })),
];
const STICKER_BY = {}; STICKERS.forEach((s) => { STICKER_BY[s.id] = s; });
// 'level3' style ids map to the picture of that level
const resolve = (id) => (/^level\d$/.test(id) ? LEVEL_ST[+id.slice(5) - 1] : id);
export function stickerSvg(id) { return `<svg class="sticker-svg" viewBox="0 0 64 64" aria-hidden="true">${S[resolve(id)]()}</svg>`; }

export const THEMES = [
  { id: 'default', need: 0, vars: {}, swatch: ['#FFFDF5', '#FFE89A', '#BDECC6', '#DCCBFF', '#FFD3B0'] },
  { id: 'space', need: 25, swatch: ['#EEEBFF', '#F4E7A8', '#CFEFE0', '#E4D6FF', '#FFD9C0'],
    vars: { '--clk-face': '#F1EFFF', '--clk-band': '#E0E3FF', '--clk-disc': '#F7F2FF', '--clk-rim': '#2B2F6B', '--clk-rim-r': '#2B2F6B', '--q0': '#F4E7A8', '--q1': '#CFEFE0', '--q2': '#E4D6FF', '--q3': '#FFD9C0',
      '--bg1': '#E3E5FF', '--bg2': '#C9CEFA', '--bg-deco': 'radial-gradient(circle at 20% 30%, #fff 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, #fff 0 1.5px, transparent 2.5px), radial-gradient(circle at 45% 85%, #fff 0 2px, transparent 3px)', '--bg-deco-size': '170px 170px, 230px 230px, 130px 130px' } },
  { id: 'jungle', need: 60, swatch: ['#F6FBEA', '#E6F2A8', '#B9E8C0', '#D9E8B0', '#F7DDA8'],
    vars: { '--clk-face': '#F6FBEA', '--clk-band': '#E4F3D8', '--clk-disc': '#F8F4DC', '--clk-rim': '#25562F', '--clk-rim-r': '#25562F', '--q0': '#E6F2A8', '--q1': '#B9E8C0', '--q2': '#D9E8B0', '--q3': '#F7DDA8',
      '--bg1': '#E1F5D2', '--bg2': '#BFE5A8', '--bg-deco': 'radial-gradient(ellipse 30px 12px at 20% 30%, rgba(46,155,87,.22), transparent), radial-gradient(ellipse 36px 14px at 75% 70%, rgba(46,155,87,.22), transparent)', '--bg-deco-size': '200px 200px, 260px 260px' } },
  { id: 'ocean', need: 110, swatch: ['#F2FCFF', '#FFF1B3', '#B8EFE0', '#E3D3FF', '#FFD5BD'],
    vars: { '--clk-face': '#F2FCFF', '--clk-band': '#D8F1FB', '--clk-disc': '#F2FCFF', '--clk-rim': '#14507A', '--clk-rim-r': '#14507A', '--q0': '#FFF1B3', '--q1': '#B8EFE0', '--q2': '#E3D3FF', '--q3': '#FFD5BD',
      '--bg1': '#DDF4FF', '--bg2': '#B5E3F4', '--bg-deco': 'radial-gradient(circle at 25% 35%, transparent 0 9px, rgba(255,255,255,.7) 10px 12px, transparent 13px), radial-gradient(circle at 70% 70%, transparent 0 6px, rgba(255,255,255,.7) 7px 9px, transparent 10px)', '--bg-deco-size': '210px 210px, 160px 160px' } },
  { id: 'candy', need: 180, swatch: ['#FFF9FC', '#FFF0A6', '#C8F2D2', '#E9D2FF', '#FFD0B8'],
    vars: { '--clk-face': '#FFF9FC', '--clk-band': '#FFE6F1', '--clk-disc': '#FFF9FC', '--clk-rim': '#8A2F66', '--clk-rim-r': '#8A2F66', '--q0': '#FFF0A6', '--q1': '#C8F2D2', '--q2': '#E9D2FF', '--q3': '#FFD0B8',
      '--bg1': '#FFE6F1', '--bg2': '#FFCFE6', '--bg-deco': 'repeating-linear-gradient(45deg, rgba(255,255,255,.35) 0 14px, transparent 14px 28px)', '--bg-deco-size': 'auto' } },
];
const TH = {}; THEMES.forEach((x) => { TH[x.id] = x; });
const THEME_KEYS = ['--clk-face', '--clk-band', '--clk-disc', '--clk-rim', '--clk-rim-r', '--q0', '--q1', '--q2', '--q3', '--bg1', '--bg2', '--bg-deco', '--bg-deco-size'];

// ---------- strings
const str = {
  'r.title': { en: 'Stickers and prizes', af: 'Plakkers en pryse' },
  'r.tab': { en: 'Show', af: 'Wys' },
  'r.stickers': { en: 'Stickers', af: 'Plakkers' }, 'r.trophies': { en: 'Trophies', af: 'Trofeë' }, 'r.themes': { en: 'Clock themes', af: 'Horlosie-temas' },
  'r.stars': { en: 'stars', af: 'sterre' }, 'r.streak': { en: 'day streak', af: 'dae agtereenvolgend' },
  'r.count': { en: '{n} of 24 stickers', af: '{n} van 24 plakkers' },
  'r.newsticker': { en: 'New sticker!', af: 'Nuwe plakker!' }, 'r.ok': { en: 'Great!', af: 'Wonderlik!' },
  'r.locked': { en: 'Locked', af: 'Gesluit' },
  'r.trophy.0': { en: 'Not yet', af: 'Nog nie' }, 'r.trophy.1': { en: 'Bronze', af: 'Brons' }, 'r.trophy.2': { en: 'Silver', af: 'Silwer' }, 'r.trophy.3': { en: 'Gold', af: 'Goud' },
  'r.need': { en: '{n} stars to unlock', af: '{n} sterre om oop te maak' }, 'r.use': { en: 'Use', af: 'Gebruik' }, 'r.using': { en: 'In use', af: 'In gebruik' },
  'th.default': { en: 'Sunny', af: 'Sonnig' }, 'th.space': { en: 'Space', af: 'Ruimte' }, 'th.jungle': { en: 'Jungle', af: 'Oerwoud' }, 'th.ocean': { en: 'Ocean', af: 'Oseaan' }, 'th.candy': { en: 'Candy', af: 'Lekkergoed' },
  'why.level': { en: 'Finish level {n} in the Quest', af: 'Voltooi vlak {n} in die Soektog' },
  'why.stars': { en: 'Collect {n} stars', af: 'Versamel {n} sterre' },
  'why.streak3': { en: 'Play 3 days in a row', af: 'Speel 3 dae agtereen' }, 'why.streak7': { en: 'Play 7 days in a row', af: 'Speel 7 dae agtereen' },
  'why.firstgame': { en: 'Play your first game', af: 'Speel jou eerste speletjie' }, 'why.beat10': { en: 'Set 10 clocks in Beat the clock', af: 'Stel 10 horlosies in Klop die horlosie' },
  'why.match8': { en: 'Finish Time match with 8 pairs', af: 'Voltooi Tyd-pare met 8 pare' }, 'why.stop400': { en: 'Score 400 in Stop the clock', af: 'Kry 400 in Stop die horlosie' },
  'why.practice': { en: 'Finish a "tricky ones" round', af: 'Voltooi \'n "moeilike vrae"-rondte' }, 'why.perfect': { en: 'Win all the stars in one round', af: 'Wen al die sterre in een rondte' },
};
// level names and sticker names: written out one per key so tools/list-strings.mjs sees them (they are translated in every language pack)
Object.assign(str, {
  'q.lv1': { en: "O'clock Meadow", af: "Uur-Wei" },
  'q.lv2': { en: "Half-past Hills", af: "Half-Heuwels" },
  'q.lv3': { en: "Quarter Canyon", af: "Kwart-Kloof" },
  'q.lv4': { en: "Fives Forest", af: "Vyf-Woud" },
  'q.lv5': { en: "Minute Mountain", af: "Minuut-Berg" },
  'q.lv6': { en: "To-and-Past Bay", af: "Oor-en-Voor-Baai" },
  'q.lv7': { en: "No-Numbers Night", af: "Geen-Getalle-Nag" },
  'q.lv8': { en: "Master Tower", af: "Meester-Toring" },
  'st.sun': { en: "Sun", af: "Son" },
  'st.rainbow': { en: "Rainbow", af: "Reënboog" },
  'st.tree': { en: "Tree", af: "Boom" },
  'st.flower': { en: "Flower", af: "Blom" },
  'st.fish': { en: "Fish", af: "Vis" },
  'st.moon': { en: "Moon", af: "Maan" },
  'st.rocket': { en: "Rocket", af: "Vuurpyl" },
  'st.crown': { en: "Crown", af: "Kroon" },
  'st.owl': { en: "Owl", af: "Uil" },
  'st.butterfly': { en: "Butterfly", af: "Skoenlapper" },
  'st.apple': { en: "Apple", af: "Appel" },
  'st.balloon': { en: "Balloon", af: "Ballon" },
  'st.heart': { en: "Heart", af: "Hart" },
  'st.cupcake': { en: "Cupcake", af: "Koekie" },
  'st.turtle': { en: "Turtle", af: "Skilpad" },
  'st.gem': { en: "Gem", af: "Juweel" },
  'st.cloud': { en: "Cloud", af: "Wolk" },
  'st.bee': { en: "Bee", af: "By" },
  'st.boat': { en: "Boat", af: "Boot" },
  'st.kite': { en: "Kite", af: "Vlieër" },
  'st.cat': { en: "Cat", af: "Kat" },
  'st.cactus': { en: "Cactus", af: "Kaktus" },
  'st.house': { en: "House", af: "Huis" },
  'st.star': { en: "Star", af: "Ster" },
});
addStrings(str);

// ---------- data
const R = () => store.get('rewards', { stars: 0, stickers: {}, theme: 'default', lastDay: '', streak: 0, best: 0 });
const W = (fn) => store.update('rewards', (v) => { const r = Object.assign({ stars: 0, stickers: {}, theme: 'default', lastDay: '', streak: 0, best: 0 }, v || {}); fn(r); return r; });
export const getStars = () => R().stars || 0;
export const hasSticker = (id) => !!(R().stickers || {})[resolve(id)];
export const getStreak = () => ({ current: R().streak || 0, best: R().best || 0 });
export function levelState() { return store.get('quest.levels', {}); }
export function isUnlocked(n) { return n <= 1 || ((levelState()[n - 1] || {}).medal || 0) >= 1; }
export function highestUnlocked() { let h = 1; for (let n = 2; n <= 8; n++) if (isUnlocked(n)) h = n; return h; }
export function saveLevelResult(n, stars, perRound) {
  const medal = mapStars(stars, perRound); let res = { medal, isNew: false, firstPass: false };
  store.update('quest.levels', (v) => {
    v = v || {}; const old = v[n] || { medal: 0, best: 0, plays: 0 };
    res.isNew = stars > old.best; res.firstPass = medal >= 1 && (old.medal || 0) < 1;
    v[n] = { medal: Math.max(old.medal || 0, medal), best: Math.max(old.best || 0, stars), plays: (old.plays || 0) + 1, last: stars }; return v;
  });
  return res;
}
let queue = [], showing = false;
function nextToast() {
  if (showing || !queue.length) return; showing = true;
  const id = queue.shift(), box = document.createElement('div'); box.className = 'toast-sticker'; box.setAttribute('role', 'status');
  box.innerHTML = `<div class="ts-card">${stickerSvg(id)}<div class="ts-t">${t('r.newsticker')}</div><div class="ts-n">${t('st.' + resolve(id))}</div><button class="btn ts-ok" type="button">${t('r.ok')}</button></div>`;
  document.body.appendChild(box); confetti(box, 40); sfx.sparkle(); voice.sayKey('say.newsticker');
  const done = () => { box.remove(); showing = false; setTimeout(nextToast, 250); };
  box.querySelector('.ts-ok').addEventListener('click', done); setTimeout(() => { if (box.isConnected) done(); }, 6000);
}
export function awardSticker(id) {
  id = resolve(id); if (!S[id] || hasSticker(id)) return false;
  W((r) => { r.stickers[id] = Date.now(); }); queue.push(id); setTimeout(nextToast, 900); return true;
}
export function awardStars(n) {
  let total = 0; W((r) => { r.stars = (r.stars || 0) + Math.max(0, Math.round(n)); total = r.stars; });
  MILESTONES.forEach(([id, need]) => { if (total >= need) awardSticker(id); });
  return total;
}
const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export function recordPlay() {
  const today = dayKey(new Date()), y = new Date(); y.setDate(y.getDate() - 1);
  W((r) => { if (r.lastDay === today) return; r.streak = r.lastDay === dayKey(y) ? (r.streak || 0) + 1 : 1; r.lastDay = today; r.best = Math.max(r.best || 0, r.streak); });
  const s = R().streak; if (s >= 3) awardSticker('cloud'); if (s >= 7) awardSticker('bee');
}
export function confetti(parent, count = 60) { return fx.confetti(parent, count); }   // paper confetti lives in fx.js
// ---------- themes
export const themeUnlocked = (id) => getStars() >= (TH[id] ? TH[id].need : 0);
export const getTheme = () => R().theme || 'default';
function applyTheme(id) {
  const th = TH[id] || TH.default, root = document.documentElement;
  THEME_KEYS.forEach((k) => root.style.removeProperty(k)); Object.entries(th.vars).forEach(([k, v]) => root.style.setProperty(k, v));
  root.dataset.theme = th.id;
}
export function setTheme(id) { if (!TH[id] || !themeUnlocked(id)) return false; W((r) => { r.theme = id; }); applyTheme(id); return true; }

// ---------- trophy drawing
const cup = (medal) => { const c = ['#C9CED8', '#CD7F32', '#C0C6D2', '#FFC93C'][medal], d = ['#9AA1B0', '#9B5B1A', '#8E96A6', '#D99A00'][medal];
  return `<svg class="cup" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8 H46 V26 Q46 40 32 42 Q18 40 18 26Z" fill="${c}" ${o('')}/><path d="M18 14 H8 Q8 28 20 30 M46 14 H56 Q56 28 44 30" fill="none" ${o('')}/><rect x="28" y="42" width="8" height="8" fill="${d}" ${o('')}/><rect x="18" y="50" width="28" height="8" rx="3" fill="${d}" ${o('')}/>${medal ? '<path d="M32 15 l3 7 7 .6 -5.4 4.6 1.7 7 -6.3 -3.8 -6.3 3.8 1.7 -7 -5.4 -4.6 7 -.6z" fill="#fff" opacity=".85"/>' : '<text x="32" y="32" text-anchor="middle" font-size="18" font-weight="900" fill="#fff">?</text>'}</svg>`; };

// ---------- screen
registerScreen('stickers', {
  mount(el) {
    el.appendChild(makeHeader({ titleKey: 'r.title' }));
    const main = document.createElement('main'); main.className = 'rewards'; el.appendChild(main);
    let tab = this._tab || 'stickers';
    const render = () => {
      const r = R(), owned = Object.keys(r.stickers || {}).length, lv = levelState(), stars = r.stars || 0;
      main.innerHTML = `<div class="rw-top"><div class="rw-pill"><b>${stars}</b> <span>${t('r.stars')}</span></div><div class="rw-pill"><b>${r.streak || 0}</b> <span>${t('r.streak')}</span></div><div class="rw-pill"><b>${t('r.count', { n: owned })}</b></div><button type="button" class="btn rw-cert ${certUnlocked() ? 'primary' : 'locked'}" title="${certUnlocked() ? '' : t('cert.need')}">${certUnlocked() ? '' : '<svg viewBox="0 0 24 24" aria-hidden="true" class="lock"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'}${certUnlocked() ? t('cert.see') : t('home.certificate')}</button><div class="rw-tabs"></div></div><div class="rw-body"></div>`;
      const tabs = seg([{ value: 'stickers', key: 'r.stickers' }, { value: 'trophies', key: 'r.trophies' }, { value: 'themes', key: 'r.themes' }], tab, (v) => { tab = v; this._tab = v; render(); }, { ariaKey: 'r.tab' });
      main.querySelector('.rw-tabs').appendChild(tabs.el);
      main.querySelector('.rw-cert').addEventListener('click', () => go('certificate'));
      const body = main.querySelector('.rw-body');
      if (tab === 'stickers') {
        body.className = 'rw-body sticker-grid';
        body.innerHTML = STICKERS.map((s) => {
          const has = !!(r.stickers || {})[s.id];
          const why = s.kind === 'level' ? t('why.level', { n: s.n }) : s.kind === 'stars' ? t('why.stars', { n: s.n }) : t('why.' + s.why);
          return `<div class="sticker ${has ? 'got' : 'lock'}">${has ? stickerSvg(s.id) : stickerSvg(s.id).replace('sticker-svg', 'sticker-svg ghosted')}<div class="st-n">${has ? t('st.' + s.id) : t('r.locked')}</div><div class="st-w">${why}</div></div>`;
        }).join('');
      } else if (tab === 'trophies') {
        body.className = 'rw-body trophy-grid';
        body.innerHTML = Array.from({ length: 8 }, (_, i) => { const m = (lv[i + 1] || {}).medal || 0;
          return `<div class="trophy m${m}">${cup(m)}<div class="st-n">${t('q.lv' + (i + 1))}</div><div class="st-w">${t('r.trophy.' + m)}${lv[i + 1] ? ' · ' + lv[i + 1].best + '★' : ''}</div></div>`; }).join('');
      } else {
        body.className = 'rw-body theme-grid';
        body.innerHTML = THEMES.map((th) => { const un = stars >= th.need, cur = getTheme() === th.id;
          return `<div class="theme ${un ? '' : 'lock'} ${cur ? 'cur' : ''}"><div class="sw">${th.swatch.map((c) => `<i style="background:${c}"></i>`).join('')}</div><div class="st-n">${t('th.' + th.id)}</div>` +
            (un ? `<button class="btn th-use" type="button" data-id="${th.id}" ${cur ? 'disabled' : ''}>${cur ? t('r.using') : t('r.use')}</button>` : `<div class="st-w">${t('r.need', { n: th.need })}</div>`) + `</div>`; }).join('');
        body.querySelectorAll('.th-use').forEach((b) => b.addEventListener('click', () => { setTheme(b.dataset.id); sfx.sparkle(); render(); }));
      }
      applyDom(main);
    };
    render(); this._off = onUiLang(render);
  },
  unmount() { if (this._off) this._off(); },
});
// boot: theme and streak
applyTheme(getTheme()); recordPlay();
// another child: their own theme and day streak
profiles.on((k) => { if (k === 'switch') { applyTheme(getTheme()); recordPlay(); } });
