/* home.js - the Home screen: Tik on his jetty beside the title, eight raised paper tiles. Registers itself as screen 'home'.
 * TILES (exported) is the list of Home tiles: {id, go: screenName, key: string key, cls, tier: 1|2}; all tiles show in one grid in this order
 * (tier is kept for old callers). To add a tile: add an entry here, an icon in ICONS (two-tone inline SVG, viewBox 64; falls back to a star),
 * a string key (en + af) in i18n.js, and a route in main.js LAZY.
 * The header has an empty .pslot where the profiles feature puts the active child's avatar.
 */
import { registerScreen, go, langSwitch, holdButton } from './main.js';
import { tik } from './tik.js';
import { sfx } from './sfx.js';
import { voice } from './voice.js';
import { mountProfileChip } from './profiles.js';
import * as cloud from './cloud.js';

const svg = (inner) => `<svg viewBox="0 0 64 64" aria-hidden="true" class="ti" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
// two-tone pictures: .a = accent, .w = paper, .l = indigo line (colours from CSS tokens; see ".tile" in styles.css)
const ICONS = {
  play: svg('<circle class="a l" cx="15" cy="13" r="6"/><circle class="a l" cx="49" cy="13" r="6"/><circle class="w l" cx="32" cy="35" r="23"/><path class="l2" d="M32 16v3M32 51v3M13 35h3M48 35h3"/><path class="hm" d="M32 35V21"/><path class="hh" d="M32 35l10 6"/><circle class="gold" cx="32" cy="35" r="3.4"/>'),
  quest: svg('<path class="a l" d="M6 14 L22 9 L42 15 L58 10 V50 L42 55 L22 49 L6 54 Z"/><path class="l2" d="M22 9V49M42 15V55"/><path class="route" d="M13 43 Q20 28 31 36 T49 22"/><path class="x" d="M45 40l8 8M53 40l-8 8"/>'),
  games: svg('<circle class="w l" cx="32" cy="32" r="23"/><path class="c1" d="M32 9 A23 23 0 0 1 55 32 H32Z"/><path class="c2" d="M55 32 A23 23 0 0 1 32 55 V32Z"/><path class="c3" d="M32 55 A23 23 0 0 1 9 32 H32Z"/><path class="c4" d="M9 32 A23 23 0 0 1 32 9 V32Z"/><circle class="l nofill" cx="32" cy="32" r="23"/><path class="l2" d="M32 9V55M9 32H55"/><circle class="w" cx="32" cy="32" r="4"/><path class="shine" d="M18 20 Q22 14 28 13"/>'),
  lessons: svg('<path class="a l" d="M4 48 C14 44 24 44 32 50 C40 44 50 44 60 48 V53 C50 49 40 49 32 55 C24 49 14 49 4 53Z"/><path class="w l" d="M32 16 C24 10 14 10 6 13 V47 C14 44 24 44 32 50 C40 44 50 44 58 47 V13 C50 10 40 10 32 16Z"/><path class="l2" d="M32 16V50M12 21 Q19 19 26 22M12 29 Q19 27 26 30M38 22 Q45 19 52 21M38 30 Q45 27 52 29"/>'),
  myday: svg('<path class="a l" d="M16 42 A16 16 0 0 1 48 42Z"/><path class="l" d="M6 42H58"/><path class="l2" d="M32 14v6M12 24l4 4M52 24l-4 4M5 36h6M53 36h6"/><path class="wave" d="M8 50 q6 -5 12 0 t12 0 t12 0 t12 0"/><path class="wave" d="M14 57 q6 -5 12 0 t12 0 t12 0"/>'),
  wallclock: svg('<path class="beam" d="M40 17 L61 8 V28Z"/><path class="w l" d="M23 56 L27 24 H37 L41 56Z"/><path class="a" d="M25.4 40 H38.6 L39.7 49 H24.3Z"/><path class="a" d="M26.4 28.4 L26.8 28 H37.2 L37.6 28.4 L37.3 32 H26.7Z"/><path class="l" d="M23 56 L27 24 H37 L41 56Z"/><rect class="w l" x="25.5" y="15" width="13" height="9" rx="2"/><path class="a l" d="M23 15 L32 6 L41 15Z"/><path class="rock l" d="M12 57 Q32 48 52 57 V60 H12Z"/>'),
  twoplayer: svg('<path class="a l" d="M6 44 H30 L26 53 H11Z"/><path class="l" d="M18 44V13"/><path class="w l" d="M18 15 L30 40 H18Z"/><path class="b l" d="M35 46 H58 L54 54 H39Z"/><path class="l" d="M46 46V22"/><path class="w l" d="M46 24 L35 42 H46Z"/><path class="wave" d="M4 59 q5 -4 10 0 t10 0 t10 0 t10 0 t10 0 t10 0"/>'),
  stickers: svg('<path class="a l" d="M32 5 L39 22 L58 24 L44 36 L49 55 L32 45 L15 55 L20 36 L6 24 L25 22Z"/><circle class="dot" cx="32" cy="24" r="2.2"/><circle class="dot" cx="26" cy="35" r="2"/><circle class="dot" cx="38" cy="35" r="2"/><circle class="dot" cx="32" cy="42" r="1.8"/>'),
};
ICONS.default = ICONS.stickers;
export const TILES = [
  { id: 'play', go: 'play', key: 'home.play', cls: 'm-play', tier: 1 },
  { id: 'quest', go: 'quest', key: 'home.quest', cls: 'm-quest', tier: 1 },
  { id: 'games', go: 'games', key: 'home.games', cls: 'm-games', tier: 1 },
  { id: 'lessons', go: 'lessons', key: 'home.lessons', cls: 'm-lessons', tier: 1 },
  { id: 'myday', go: 'myday', key: 'home.myday', cls: 'm-myday', tier: 2 },
  { id: 'wallclock', go: 'wallclock', key: 'home.wallclock', cls: 'm-wallclock', tier: 2 },
  { id: 'twoplayer', go: 'twoplayer', key: 'home.twoplayer', cls: 'm-twoplayer', tier: 2 },
  { id: 'stickers', go: 'stickers', key: 'home.stickers', cls: 'm-stickers', tier: 2 },
];
const tile = (x, i) => `<button type="button" class="btn tile menu-btn ${x.cls}" data-go="${x.go}" style="--i:${i}"><span class="tile-art">${ICONS[x.id] || ICONS.default}</span><span class="tile-t" data-i18n="${x.key}"></span></button>`;
const JETTY = '<svg class="jetty" viewBox="0 0 220 60" aria-hidden="true" preserveAspectRatio="none"><rect class="post" x="26" y="18" width="16" height="42"/><rect class="post" x="178" y="18" width="16" height="42"/><rect class="plank" x="4" y="6" width="212" height="18" rx="8"/><path class="plank-l" d="M60 6V24M110 6V24M160 6V24"/></svg>';
registerScreen('home', {
  mount(el) {
    el.innerHTML = `<div class="home-top"><div class="pslot"></div><div class="hslot"></div></div>
      <main class="home">
        <div class="hero">
          <div class="tikdock"><div class="tikslot"></div>${JETTY}</div>
          <div class="plaque title-plaque"><h1 class="logo"><span class="logo-a" data-i18n="app.title"></span></h1><p class="bubble" data-i18n="home.tagline"></p></div>
        </div>
        <nav class="menu">${TILES.map(tile).join('')}</nav>
      </main>
      <button type="button" class="grownups" aria-label="Grown-ups"><span class="holdbar"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 a4 4 0 1 0 0.01 0 M5 21 v-3 a7 7 0 0 1 14 0 v3 Z"/></svg><span data-i18n="home.grownups"></span><small data-i18n="home.hold"></small></button>`;
    el.querySelector('.home-top .hslot').appendChild(langSwitch());
    this._offChip = mountProfileChip(el.querySelector('.home-top .pslot'));   // the active child (profiles.js)
    // a tiny cloud tick, only while a parent account is signed in (not a button: just a quiet "saved to the account" sign)
    const tickEl = document.createElement('span'); tickEl.className = 'cloud-tick'; tickEl.setAttribute('role', 'img'); tickEl.dataset.i18nAria = 'acc.tick';
    tickEl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="cl" d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4.8 4.8 0 0 1-.5 9.5Z"/><path class="ck" d="M9 13.2l2.3 2.3L15.6 11"/></svg>';
    tickEl.hidden = !(cloud.enabled() && cloud.session());
    el.querySelector('.home-top').insertBefore(tickEl, el.querySelector('.home-top .hslot'));
    this._offCloud = cloud.onSession(() => { tickEl.hidden = !(cloud.enabled() && cloud.session()); });
    const tk = tik.mount(el.querySelector('.tikslot'), { mood: 'happy', cls: 'tik-big' });
    setTimeout(() => tk.wave(), 500);
    el.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
    el.addEventListener('pointerdown', () => voice.warm(), { once: true });
    holdButton(el.querySelector('.grownups'), 2000, () => { sfx.chime(); go('parent'); });
    this._tik = tk;
  },
  unmount() { if (this._tik) { this._tik.destroy(); this._tik = null; } if (this._offChip) { this._offChip(); this._offChip = null; } if (this._offCloud) { this._offCloud(); this._offCloud = null; } },
});
