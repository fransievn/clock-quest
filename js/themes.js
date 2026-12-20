/* themes.js - the four "looks" of Clock Quest and their drawn scenery. PURE data + inline-SVG strings (no imports, no DOM work at load).
 *   LOOKS            [{id, cls, key, sw:[3 colours], sky:{NIGHT,DAWN,DAY,DUSK}, pal, starMin, clouds, scenery}]  id: 'default' (Islands) | 'heroes' | 'princess' | 'space'
 *   LOOK_IDS         the ids in picker order
 *   lookById(id)     -> look (unknown id = default)
 *   currentLook()    -> id of the look whose class is on <html> (theme-heroes / theme-princess / theme-space; none = 'default')
 *   markerSvg()      -> the quest-map marker for the current look (shield / crown / rocket), or '' for the default boat
 * Colour tokens for each look live in css/themes.css (html.theme-*). scene.js draws `scenery` into <div class="sc-th"> (one group: hide it
 * with `#scene.th-noart .sc-th { display: none }` or by emptying look.scenery) and turns every element with class .sc-t into a touchable
 * thing (data-s = the sound it makes). Only transform and opacity ever animate (see themes.css).
 * All art here is original: simple shapes, no characters or logos from any existing film, brand or toy line.
 */
const bolt = (x, y, s = 1) => `<path class="gd" transform="translate(${x} ${y}) scale(${s})" d="M0 -9 L-5 1 H-1 L-3 9 L5 -2 H1Z"/>`;
const heart = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 5 C-9 -1 -6 -8 0 -4 C6 -8 9 -1 0 5Z"/>`;

// ---------------- the three painted looks: the picture IS the scenery (img/themes/<id>-wide|tall.webp, cover, anchored to the bottom).
// A colour wash above it (multiply) follows the hour so dusk and night still read as dusk and night. On top of the picture come only the
// moving sun and moon, stars, and the few small touchable extras below. Remove look.scenery (or add class th-noart to #scene) to drop all of it.
const art = (id) => `<picture class="th-pic"><source media="(orientation: portrait)" srcset="img/themes/${id}-tall.webp"><img src="img/themes/${id}-wide.webp" alt="" decoding="async" draggable="false"></picture><div class="th-wash"></div>`;
const HEROES = `${art('heroes')}<div class="th-star2"><svg viewBox="-20 -20 40 40" aria-hidden="true"><circle class="m2" r="14"/><circle class="m2c" cx="-4" cy="-3" r="3"/><circle class="m2c" cx="4" cy="5" r="2"/></svg></div>
<i class="sc-t th-horse" data-s="whoosh"><span class="in"><svg viewBox="0 0 100 76" aria-hidden="true"><path class="wg" d="M44 32 Q36 4 6 4 Q22 12 24 20 Q12 18 4 26 Q22 28 28 34 Q22 36 18 42 Q38 40 50 36Z"/><path class="hb" d="M20 42 Q22 30 40 30 H60 Q72 30 74 38 Q76 48 66 52 H30 Q20 52 20 42Z"/><path class="hb" d="M62 32 L70 14 Q74 8 83 11 L93 18 Q95 23 88 25 L81 27 L76 40Z"/><path class="hl" d="M30 52 V70 M39 52 V70 M58 52 V68 M67 50 V66"/><path class="tl" d="M20 40 Q6 44 8 60 Q18 52 24 46Z"/><path class="mn" d="M66 14 Q60 20 64 30"/><circle class="ey" cx="82" cy="16" r="1.8"/></svg></span></i>
<i class="sc-t th-bolt" data-s="bell"><span class="in"><svg viewBox="-12 -14 24 28" aria-hidden="true">${bolt(0, 0, 1.4)}</svg></span></i>`;
const BF = '<span class="in"><svg viewBox="0 0 44 36" aria-hidden="true"><path class="bw" d="M22 18 Q6 -2 2 10 Q0 22 22 20Z M22 18 Q38 -2 42 10 Q44 22 22 20Z"/><path class="bw2" d="M22 20 Q8 22 8 32 Q16 36 22 24Z M22 20 Q36 22 36 32 Q28 36 22 24Z"/><path class="bd" d="M22 8 V30"/></svg></span>';
const PRINCESS = `${art('princess')}<i class="sc-t th-bf th-bf1" data-s="puff">${BF}</i><i class="sc-t th-bf th-bf2" data-s="puff">${BF}</i>
<i class="sc-t th-heart" data-s="sparkle"><span class="in"><svg viewBox="-10 -9 20 18" aria-hidden="true">${heart(0, 0, 1.6)}</svg></span></i>
${[[12, 20, 1], [26, 12, .7], [44, 28, .8], [62, 16, .6], [78, 26, 1], [90, 12, .7], [8, 44, .6], [92, 46, .8]].map(([x, y, s], i) => `<i class="th-sp" style="left:${x}%;top:${y}%;--s:${s};--d:${(i * .55).toFixed(2)}s"><svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="M0 -7 Q1 -1 7 0 Q1 1 0 7 Q-1 1 -7 0 Q-1 -1 0 -7Z"/></svg></i>`).join('')}`;
const SPACE = `${art('space')}<i class="sc-t th-comet" data-s="whoosh"><span class="in"><svg viewBox="0 0 120 40" aria-hidden="true"><path class="ct" d="M10 20 L96 10 Q104 20 96 30Z"/><circle class="ch" cx="100" cy="20" r="9"/></svg></span></i>
<i class="sc-t th-sat" data-s="note"><span class="in"><svg viewBox="-30 -16 60 32" aria-hidden="true"><rect class="sp" x="-28" y="-6" width="16" height="12" rx="2"/><rect class="sp" x="12" y="-6" width="16" height="12" rx="2"/><rect class="bd" x="-9" y="-8" width="18" height="16" rx="3"/><circle class="lt" cx="0" cy="0" r="3"/></svg></span></i>`;

const SKY = (n, d, dy, du) => ({ NIGHT: n, DAWN: d, DAY: dy, DUSK: du });
export const LOOKS = [
  { id: 'default', cls: '', key: 'look.islands', sw: ['#83D5F5', '#FFEAC2', '#58C5CA'],
    sky: SKY(['#19264D', '#394C83', '#8879AE'], ['#7C97D9', '#FFBD91', '#FFE0B2'], ['#83D5F5', '#C9EFF8', '#FFEAC2'], ['#8D86C9', '#FFBD91', '#FFD2A0']),
    pal: { sea: ['#58C5CA', '#304E79'], sea2: ['#7FD6D6', '#3E6290'], isle1: ['#6CC38E', '#2A4A6B'], isle2: ['#F2D08B', '#4A5B86'], cloud: ['#FFFFFF', '#8B9AC9'], a: ['#FFFFFF', '#8B9AC9'], b: ['#B52F45', '#7A2A52'] }, starMin: 0, clouds: true, wash: ['#FFFFFF', '#FFFFFF'], scenery: '' },
  { id: 'heroes', cls: 'theme-heroes', key: 'look.heroes', sw: ['#4F2A94', '#E8A317', '#B3202E'],
    sky: SKY(['#150F33', '#2E2260', '#5A3F8F'], ['#5B4A9E', '#E88A7A', '#FFC98F'], ['#6B8FE0', '#A9B8EA', '#E7D3EE'], ['#6A3F9A', '#E0607A', '#FFB070']),
    pal: { sea: ['#4C4466', '#241C3E'], sea2: ['#6A6188', '#352A58'], isle1: ['#8B7BB8', '#2B2252'], isle2: ['#5E5486', '#1D1740'], cloud: ['#F4EEFF', '#7B6DB0'], a: ['#A59FBF', '#4A4470'], b: ['#5E4A9A', '#33285E'] }, starMin: 0, clouds: false, wash: ['#FFFFFF', '#26327F'], scenery: HEROES },
  { id: 'princess', cls: 'theme-princess', key: 'look.princess', sw: ['#F7A8CF', '#C9B0F2', '#FFD98A'],
    sky: SKY(['#3A2B6B', '#6D4F9C', '#B78AC4'], ['#C7A4E8', '#FFB7CF', '#FFE3B8'], ['#B9DDF8', '#F6D6EE', '#FFF1D2'], ['#B68AD8', '#FF9FC0', '#FFD3A0']),
    pal: { sea: ['#9FDCB4', '#3F6A6E'], sea2: ['#BFE8C6', '#527C7C'], isle1: ['#C9B6F2', '#4A3A86'], isle2: ['#A8E0BE', '#3A6A78'], cloud: ['#FFFFFF', '#B79BD6'], a: ['#FFE6F1', '#9A7FB5'], b: ['#B18CE0', '#5E478F'] }, starMin: 0, clouds: false, wash: ['#FFFFFF', '#2E2F86'], scenery: PRINCESS },
  { id: 'space', cls: 'theme-space', key: 'look.space', sw: ['#111A4D', '#FFC83D', '#0A6A7F'],
    sky: SKY(['#070B24', '#111A4D', '#26307A'], ['#1D2E78', '#6B4FA0', '#E88F6F'], ['#1C2F7C', '#2F4CA8', '#5A74D0'], ['#1A2166', '#6A3F9A', '#D9777A']),
    pal: { sea: ['#5C6598', '#2A2F5E'], sea2: ['#7A83B8', '#3A417A'], isle1: ['#3C4C9A', '#1B2260'], isle2: ['#4D5BA8', '#262E72'], cloud: ['#8FA0E0', '#5A68B0'], a: ['#D8E0F5', '#8C97C4'], b: ['#F2C14E', '#B08A2C'] }, starMin: 0.6, clouds: false, wash: ['#FFFFFF', '#9AA4E0'], scenery: SPACE },
];
LOOKS.push({ id: 'custom', cls: 'theme-custom', key: 'look.custom', sw: ['#FFC83D', '#83D5F5', '#B52F45'], sky: LOOKS[0].sky, pal: LOOKS[0].pal, starMin: 0, clouds: true, wash: ['#FFFFFF', '#26327F'], scenery: '' });
export const LOOK_IDS = LOOKS.map((l) => l.id);
export const lookById = (id) => LOOKS.find((l) => l.id === id) || LOOKS[0];
export function currentLook() { const c = document.documentElement.classList; return (LOOKS.find((l) => l.cls && c.contains(l.cls)) || LOOKS[0]).id; }

const MARKERS = {
  heroes: '<svg viewBox="0 0 80 80" aria-hidden="true"><path class="mk-a" d="M40 6 L68 15 V40 Q68 62 40 74 Q12 62 12 40 V15Z"/><path class="mk-b" d="M40 14 L60 21 V40 Q60 56 40 66 Q20 56 20 40 V21Z"/><path class="mk-g" d="M42 20 L28 44 H38 L35 60 L54 34 H44Z"/></svg>',
  princess: '<svg viewBox="0 0 80 80" aria-hidden="true"><path class="mk-g" d="M10 62 L8 24 L26 38 L40 14 L54 38 L72 24 L70 62Z"/><rect class="mk-a" x="10" y="56" width="60" height="12" rx="4"/><circle class="mk-b" cx="40" cy="42" r="5.5"/><circle class="mk-b" cx="22" cy="50" r="3.6"/><circle class="mk-b" cx="58" cy="50" r="3.6"/><circle class="mk-g" cx="8" cy="22" r="4"/><circle class="mk-g" cx="72" cy="22" r="4"/><circle class="mk-g" cx="40" cy="12" r="4"/></svg>',
  space: '<svg viewBox="0 0 80 80" aria-hidden="true"><g transform="rotate(35 40 40)"><path class="mk-o" d="M30 56 Q40 84 50 56Z"/><path class="mk-b" d="M24 50 L12 66 L28 60Z M56 50 L68 66 L52 60Z"/><path class="mk-a" d="M40 4 Q60 22 58 58 H22 Q20 22 40 4Z"/><path class="mk-b" d="M40 4 Q50 14 53 26 H27 Q30 14 40 4Z"/><circle class="mk-w" cx="40" cy="38" r="9"/></g></svg>',
};
export function markerSvg() { return MARKERS[currentLook()] || ''; }

/* handArt(kind, len, s=1) -> inner SVG for a clock hand's decoration layer, drawn along -y from the pivot, tip exactly at y = -len.
 *   kind 'round' = hour hand (short broad sword), 'point' = minute hand (long slim sword); s scales every size (1 = the big clock, ~0.11 = the mini clocks).
 *   Contains three groups, each shown by css/themes.css only in its look: .sw (Hero Kingdom: the sword), .dco-p (Princess: a small heart on the hand),
 *   .dco-s (Star Rockets: a small porthole on the hand). The normal hand stays underneath and is only hidden in Hero Kingdom. */
export function handArt(kind, len, s = 1) {
  const hour = kind === 'round', f = (v) => (+v.toFixed(2)), g = 46 * s, b = (hour ? 17 : 9.5) * s, gw = (hour ? 36 : 27) * s, ty = len - b * (hour ? 1.6 : 2.6);
  const yh = -len * (hour ? 0.62 : 0.7), hs = (hour ? 2.7 : 2.1) * (s < 0.5 ? 1.2 : 1);
  return `<g class="sw"><path class="sw-b" d="M${f(-b)} ${f(-g)}L${f(-b)} ${f(-ty)}L0 ${f(-len)}L${f(b)} ${f(-ty)}L${f(b)} ${f(-g)}Z"/>` +
    `<path class="sw-f" d="M0 ${f(-g - 10 * s)}V${f(-(len - b * (hour ? 2.6 : 5.5)))}" style="stroke-width:${f((hour ? 6 : 4.4) * s * (s < 0.5 ? 1.4 : 1))}"/>` +
    `<rect class="sw-h" x="${f(-6 * s)}" y="${f(-g + 8 * s)}" width="${f(12 * s)}" height="${f(g + 22 * s)}" rx="${f(3 * s)}"/>` +
    `<rect class="sw-g" x="${f(-gw)}" y="${f(-g)}" width="${f(gw * 2)}" height="${f(12 * s)}" rx="${f(6 * s)}"/>` +
    (hour ? `<circle class="sw-m" cx="0" cy="${f(-g + 6 * s)}" r="${f(4.5 * s)}"/>` : '') +
    `<circle class="sw-g" cx="0" cy="${f(40 * s)}" r="${f(10 * s)}"/></g>` +
    `<path class="dco dco-p" transform="translate(0 ${f(yh)}) scale(${f(hs * s)})" d="M0 5 C-9 -1 -6 -8 0 -4 C6 -8 9 -1 0 5Z"/>` +
    `<g class="dco dco-s" transform="translate(0 ${f(yh)})"><circle class="po" r="${f((hour ? 17 : 13) * s * (s < 0.5 ? 1.5 : 1))}"/><circle class="pi" r="${f((hour ? 8.5 : 6.5) * s * (s < 0.5 ? 1.5 : 1))}"/></g>`;
}
