/* home.js - the Home screen (Tik the owl, Start gate, big buttons). Registers itself as screen 'home'. */
import { registerScreen, go, makeHeader, langSwitch, holdButton, sayUi, settings } from './main.js';
import { tikSvg } from './tik.js';
import { t } from './i18n.js';
import { sfx } from './sfx.js';
import { audio } from './audio.js';

let started = false; // the first tap unlocks audio; remembered while the page is open
const ICONS = {
  play: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 24 V11 M24 24 L33 29" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>',
  quest: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 40 L19 14 L28 29 L34 21 L44 40 Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M19 14 V5 L28 8 L19 11" fill="currentColor" stroke="currentColor" stroke-width="2"/></svg>',
  games: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="14" width="38" height="22" rx="11" fill="none" stroke="currentColor" stroke-width="4"/><path d="M15 20 V30 M10 25 H20" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="22" r="2.6" fill="currentColor"/><circle cx="37" cy="28" r="2.6" fill="currentColor"/></svg>',
  stickers: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 L30 17 L44 18 L33 28 L37 42 L24 34 L11 42 L15 28 L4 18 L18 17 Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>',
};
registerScreen('home', {
  mount(el) {
    el.innerHTML = `<div class="home-top"><h1 class="logo"><span class="logo-a" data-i18n="app.title"></span></h1><div class="hslot"></div></div>
      <main class="home">
        <div class="tikwrap"><div class="bubble" data-i18n="home.tagline"></div>${tikSvg({ mood: 'happy', cls: 'tik-big' })}</div>
        <button type="button" class="btn btn-big btn-start" data-i18n="home.start"></button>
        <nav class="menu" hidden>
          <button type="button" class="btn menu-btn m-play" data-go="play">${ICONS.play}<span data-i18n="home.play"></span></button>
          <button type="button" class="btn menu-btn m-quest" data-go="quest">${ICONS.quest}<span data-i18n="home.quest"></span></button>
          <button type="button" class="btn menu-btn m-games" data-go="games">${ICONS.games}<span data-i18n="home.games"></span></button>
          <button type="button" class="btn menu-btn m-stickers" data-go="stickers">${ICONS.stickers}<span data-i18n="home.stickers"></span></button>
        </nav>
      </main>
      <button type="button" class="grownups" aria-label="Grown-ups"><span class="holdbar"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 a4 4 0 1 0 0.01 0 M5 21 v-3 a7 7 0 0 1 14 0 v3 Z"/></svg><span data-i18n="home.grownups"></span><small data-i18n="home.hold"></small></button>`;
    el.querySelector('.home-top .hslot').appendChild(langSwitch());
    const start = el.querySelector('.btn-start'), menu = el.querySelector('.menu');
    const reveal = () => { start.hidden = true; menu.hidden = false; };
    if (started) reveal();
    start.addEventListener('click', () => {
      started = true; reveal(); sfx.sparkle(); audio.warm(settings.get('lang')); sayUi('ui_welcome');
      el.querySelector('.tik').classList.add('hop');
    });
    el.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
    holdButton(el.querySelector('.grownups'), 2000, () => { sfx.chime(); go('parent'); });
  },
  unmount() {},
});
