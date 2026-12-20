/* scene.js - the living background of Clock Quest ("Tik's Tidepool Islands"): one fixed, full-viewport layer behind #app on every screen.
 * Mounts itself into <div id="scene"> (created if missing) the first time the module is imported; index.html loads it.
 *
 * scene.setTime(totalMinutes)   0..1439, AM/PM kept (so 3 PM is 900). Moves the sun / moon along their arc, crossfades dawn and dusk,
 *                               brings out the stars. Jumps of more than 10 minutes glide (instant under reduced motion).
 *                               Every interactive clock (clock.js) calls this itself, so Play, quest questions and games need no wiring.
 * scene.setMode('full'|'calm')  calm = dimmed and still (waves and clouds stop). Chosen automatically per screen (quiz screens `.fit` and
 *                               text-heavy screens are calm); an explicit call lasts until the next screen change.
 * scene.setDayNight(bool)       false = always show daytime (the Play "Sky" switch)
 * scene.getTime() / scene.getMode() / scene.follow()   follow() goes back to the real time of day.
 * Screens that never set a time follow the real clock (refreshed every 30 s). The screen is detected from #app > .screen (class names).
 * Touchable things (each hit area >= 44 px, each with a small sound): sun / moon (spins; on Play flips AM/PM), clouds (puff and drift off,
 * return later), lighthouse (beam sweeps), boat (sails across), stars (twinkle + a note), shells (pop open); empty background = paper-star burst.
 * Everything here is drawn in inline SVG + CSS; only transform and opacity animate. No text, no images.
 */
import { sfx } from './sfx.js';
import { fx, BOAT_SVG } from './fx.js';
import { tik } from './tik.js';
import { LOOKS, lookById, currentLook } from './themes.js';
import { imgs } from './imgstore.js';

const calmMotion = () => document.documentElement.classList.contains('less-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// sky colour keys by hour: [hour, a, b, c]; dawn 5-7 and sunset 17-19 pass through peach. The colour sets come from the active look (themes.js).
let look = LOOKS[0], KEYS = [];
const keysOf = (k) => [[0, k.NIGHT], [5, k.NIGHT], [6, k.DAWN], [7, k.DAY], [17, k.DAY], [18, k.DUSK], [19, k.NIGHT], [24, k.NIGHT]];
KEYS = keysOf(look.sky);
function skyAt(h) {
  let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
  const [h0, c0] = KEYS[i], [h1, c1] = KEYS[i + 1], k = h1 === h0 ? 0 : clamp((h - h0) / (h1 - h0), 0, 1);
  return c0.map((c, j) => mixc(c, c1[j], k));
}
const nightAt = (h) => (h <= 5 || h >= 19 ? 1 : h < 7 ? (7 - h) / 2 : h > 17 ? (h - 17) / 2 : 0);

const STAR = '<svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="M0 -7 Q1 -1 7 0 Q1 1 0 7 Q-1 1 -7 0 Q-1 -1 0 -7Z"/></svg>';
const SUN = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><g class="rays">' + Array.from({ length: 8 }, (_, i) => `<rect x="-4.5" y="-48" width="9" height="17" rx="4.5" transform="rotate(${i * 45})"/>`).join('') + '</g><circle class="disc" r="25"/><circle class="disc2" r="17"/></svg>';
const MOON = '<svg viewBox="-40 -40 80 80" aria-hidden="true"><path class="disc" d="M6 -34 A34.5 34.5 0 1 0 6 34 A44 44 0 0 1 6 -34Z"/><circle class="cr" cx="-19" cy="-12" r="3.4"/><circle class="cr" cx="-19" cy="6" r="2.6"/><circle class="cr" cx="-11" cy="-23" r="2"/></svg>';
const CLOUD = '<svg viewBox="0 0 110 56" aria-hidden="true"><path d="M14 52 a13 13 0 0 1 3 -25 a19 19 0 0 1 36 -7 a16 16 0 0 1 28 8 a12 12 0 0 1 14 24 Z"/></svg>';
const PALM = (x, y, s = 1, flip = 1) => `<g class="palm" transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path class="trunk" d="M0 0 Q3 -12 -1 -24"/><path class="leaf" d="M-1 -24 Q-10 -33 -20 -26 Q-10 -29 -1 -24Z M-1 -24 Q8 -35 19 -29 Q9 -30 -1 -24Z M-1 -24 Q-4 -37 -13 -40 Q-5 -35 -1 -24Z M-1 -24 Q3 -38 11 -42 Q5 -35 -1 -24Z"/></g>`;
const ISLE_A = `<svg viewBox="0 0 220 100" aria-hidden="true"><path class="i2" d="M0 100 C14 70 44 52 84 56 C110 44 148 50 168 68 C190 74 208 88 220 100Z"/><path class="i1" d="M20 100 C34 78 62 66 94 70 C118 62 150 68 168 82 C182 88 196 94 206 100Z"/>${PALM(70, 62, 1)}${PALM(104, 60, .8, -1)}${PALM(148, 70, .7)}</svg>`;
const ISLE_B = `<svg viewBox="0 0 220 130" aria-hidden="true"><path class="i2" d="M0 130 C20 100 50 82 90 86 C120 72 160 78 184 96 C200 102 212 116 220 130Z"/><path class="i1" d="M30 130 C46 106 74 96 106 100 C132 94 160 100 178 112 C190 118 202 124 210 130Z"/>${PALM(60, 92, .9)}
  <g class="lh"><path class="beam" d="M146 36 L330 -4 L330 76Z"/><path class="lt" d="M139 112 L143 52 H159 L163 112Z"/><path class="lb" d="M141.6 90 H160.4 L161.6 101 H140.4Z"/><path class="lb" d="M143.6 66 H158.4 L159 76 H143Z"/><path class="lt" d="M140 52 H162 V44 H140Z"/><rect class="lamp" x="144" y="34" width="14" height="11" rx="2"/><path class="roof" d="M141 34 L151 22 L161 34Z"/></g></svg>`;
const ISLE_C = `<svg viewBox="0 0 120 60" aria-hidden="true"><path class="i2" d="M0 60 C10 40 30 30 54 34 C74 26 96 34 106 46 C112 50 118 55 120 60Z"/>${PALM(54, 36, .7)}</svg>`;
const WAVE = (n, amp) => `<svg viewBox="0 0 ${n * 40} 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${amp + 4} ${Array.from({ length: n }, () => `q10 -${amp * 2} 20 0 q10 ${amp * 2} 20 0`).join(' ')} V30 H0Z"/></svg>`;
const BOAT = BOAT_SVG;
const SHELL = '<svg viewBox="0 0 64 56" aria-hidden="true"><circle class="pearl" cx="32" cy="34" r="7"/><g class="sh-lid"><path class="sh" d="M6 36 Q8 8 32 6 Q56 8 58 36 Z"/><path class="sh-l" d="M32 8 V36 M19 12 L22 36 M45 12 L42 36"/></g><path class="sh2" d="M8 36 H56 Q54 52 32 54 Q10 52 8 36Z"/></svg>';
const GRASS = (flip) => `<svg viewBox="0 0 90 90" aria-hidden="true" style="${flip ? 'transform:scaleX(-1)' : ''}"><g class="blades"><path class="g1" d="M20 90 Q8 60 22 28 Q18 60 30 90Z"/><path class="g2" d="M34 90 Q30 50 46 16 Q44 56 48 90Z"/><path class="g1" d="M48 90 Q52 56 70 36 Q60 62 62 90Z"/><path class="g2" d="M62 90 Q72 70 84 62 Q76 76 76 90Z"/></g></svg>`;

const root = document.documentElement;
let host = document.getElementById('scene');
if (!host) { host = document.createElement('div'); host.id = 'scene'; document.body.insertBefore(host, document.body.firstChild); }
host.setAttribute('aria-hidden', 'true');
const starPos = Array.from({ length: 24 }, (_, i) => [((i * 37 + 11) % 91) + 4.5, ((i * 53 + 7) % 56) + 3, 0.7 + (i % 4) * 0.2]);
host.innerHTML = `<div class="sc-th"></div><div class="sc-star-layer">${starPos.map(([x, y, s], i) => `<i class="sc-star" data-i="${i}" style="left:${x}%;top:${y}%;--s:${s};--d:${(i % 7) * 0.45}s">${STAR}</i>`).join('')}</div>
  <div class="sc-body sc-sun">${SUN}</div><div class="sc-body sc-moon">${MOON}</div>
  <div class="sc-cloud sc-c1" style="--y:13%;--w:18vmin;--dur:96s;--dl:-20s"><span class="cl">${CLOUD}</span></div>
  <div class="sc-cloud sc-c2" style="--y:30%;--w:13vmin;--dur:130s;--dl:-80s"><span class="cl">${CLOUD}</span></div>
  <div class="sc-cloud sc-c3" style="--y:20%;--w:15vmin;--dur:112s;--dl:-45s"><span class="cl">${CLOUD}</span></div>
  <div class="sc-isle sc-ic">${ISLE_C}</div><div class="sc-isle sc-ia">${ISLE_A}</div><div class="sc-isle sc-ib">${ISLE_B}</div>
  <div class="sc-sea"><div class="sc-wave sc-w1">${WAVE(20, 3)}</div><div class="sc-wave sc-w2">${WAVE(16, 4)}</div><div class="sc-seabody"></div></div>
  <div class="sc-boat"><span class="bob">${BOAT}</span></div>
  <div class="sc-grass sc-gl">${GRASS(false)}</div><div class="sc-grass sc-gr">${GRASS(true)}</div>
  <div class="sc-shell sc-sl">${SHELL}</div><div class="sc-shell sc-sr">${SHELL}</div>
  <div class="sc-veil"></div>`;
const $ = (s) => host.querySelector(s);
const sunEl = $('.sc-sun'), moonEl = $('.sc-moon'), boatEl = $('.sc-boat'), lhEl = $('.sc-ib .lh'), lhHit = $('.sc-ib .lt');
const thEl = $('.sc-th'); let things = [];
const clouds = [...host.querySelectorAll('.sc-cloud')], stars = [...host.querySelectorAll('.sc-star')], shells = [...host.querySelectorAll('.sc-shell')];

// ---------- the look (theme): sky colours, scenery and touchable things come from themes.js; main.js announces changes with the 'clockquest:look' event
function applyLook(id) {
  look = lookById(id); KEYS = keysOf(look.sky);
  // "My own": the grown-up's background picture (imgstore.js) drawn like the painted looks; without one the Islands scene stays
  const bg = look.id === 'custom' ? imgs.current().bg : null, art = look.id === 'custom' ? (bg ? `<div class="th-pic"><img src="${bg.url}" alt="" draggable="false"></div><div class="th-wash"></div><div class="th-veil2"></div>` : '') : look.scenery;
  host.dataset.look = look.id; host.classList.toggle('th-on', look.id !== 'default' && (look.id !== 'custom' || !!bg)); host.classList.toggle('th-nocloud', !look.clouds || !!bg);
  thEl.innerHTML = art || ''; things = [...thEl.querySelectorAll('.sc-t')];
  schedule();
}
imgs.on(() => { if (look.id === 'custom') applyLook('custom'); });
document.addEventListener('clockquest:look', (e) => applyLook((e.detail && e.detail.id) || currentLook()));

// ---------- state and rendering
let target = realMinutes(), shown = target, mode = 'full', dayNight = true, owner = null, modeOwner = null, tween = 0, raf = 0, W = innerWidth, H = innerHeight;
function realMinutes() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
function render() {
  raf = 0;
  const h = (dayNight ? shown : 12 * 60) / 60, n = nightAt(h), [a, b, c] = skyAt(h);
  root.style.setProperty('--sky-a', a); root.style.setProperty('--sky-b', b); root.style.setProperty('--sky-c', c);
  const s = host.style;
  s.setProperty('--night', n.toFixed(3));
  const P = look.pal, pm = (k) => mixc(P[k][0], P[k][1], n);
  s.setProperty('--sea', pm('sea')); s.setProperty('--sea-2', pm('sea2'));
  s.setProperty('--isle-1', pm('isle1')); s.setProperty('--isle-2', pm('isle2')); s.setProperty('--th-a', pm('a')); s.setProperty('--th-b', pm('b'));
  s.setProperty('--cloud', pm('cloud')); s.setProperty('--cloud-o', (0.95 - n * 0.65).toFixed(2));
  s.setProperty('--wash', mixc(look.wash[0], look.wash[1], n)); s.setProperty('--star-o', Math.max(n, look.starMin || 0).toFixed(2));
  const top = H * 0.115, hor = H * 0.7, sz = sunEl.offsetWidth || 60;
  // sun and moon rise quickly to a high band (above the clock) and stay there until they sink again, so they are never hidden behind the clock
  const arc = (f) => { const ff = clamp(f, -0.12, 1.12), sn = Math.sin(Math.PI * clamp(ff, 0, 1)), s = clamp(sn * 1.9, 0, 1), below = ff < 0 ? -ff : ff > 1 ? ff - 1 : 0; return [W * (0.07 + 0.86 * ff) - sz / 2, hor - s * (hor - top) + (1 - sn) * H * 0.05 + below * 300 - sz / 2]; };
  const sf = (h - 6) / 12, [sx, sy] = arc(sf);
  sunEl.style.setProperty('--x', sx.toFixed(1) + 'px'); sunEl.style.setProperty('--y', sy.toFixed(1) + 'px'); sunEl.style.opacity = (h > 5.2 && h < 18.8) ? 1 : 0;
  const mf = (((h - 18) % 24) + 24) % 24 / 12, [mx, my] = arc(mf > 1.3 ? mf - 2 : mf);
  moonEl.style.setProperty('--x', mx.toFixed(1) + 'px'); moonEl.style.setProperty('--y', my.toFixed(1) + 'px'); moonEl.style.opacity = clamp(n * 1.4 - 0.1, 0, 1).toFixed(2);
  host.classList.toggle('is-night', n > 0.5);
}
const schedule = () => { if (!raf) raf = requestAnimationFrame(render); };
function setTarget(t, from) {
  t = ((Math.round(t) % 1440) + 1440) % 1440;
  const snap = from === 'screen' && owner === null;   // first time a screen takes over from the real-time following: no glide
  if (from === 'screen') owner = currentScreen();
  if (t === target) return; target = t;
  let d = ((t - shown + 720) % 1440 + 1440) % 1440 - 720;
  cancelAnimationFrame(tween);
  if (Math.abs(d) <= 10 || snap || calmMotion()) { shown = t; schedule(); return; }
  const from0 = shown, t0 = performance.now();
  const step = (now) => { const k = Math.min(1, (now - t0) / 500), e = 1 - Math.pow(1 - k, 3); shown = ((from0 + d * e) % 1440 + 1440) % 1440; render(); if (k < 1) tween = requestAnimationFrame(step); };
  tween = requestAnimationFrame(step);
}
function currentScreen() { const app = document.getElementById('app'); return app ? app.querySelector('.screen') : null; }
const CALM_SCREENS = /\bscreen-(parent|lessons|certificate|profiles|sayit)\b/;
function autoMode() {
  const el = currentScreen(); if (!el) return 'full';
  return el.classList.contains('fit') || CALM_SCREENS.test(el.className) ? 'calm' : 'full';
}
function applyMode(m) { mode = m; host.classList.toggle('calm', m === 'calm'); }

export const scene = {
  setTime(total) { setTarget(total, 'screen'); },
  setMode(m) { modeOwner = currentScreen(); applyMode(m === 'calm' ? 'calm' : 'full'); },
  setDayNight(b) { dayNight = !!b; schedule(); },
  getTime: () => target, getMode: () => mode,
  follow() { owner = null; setTarget(realMinutes()); },
  el: host,
};
// follow screen changes: a new screen that did not set a time goes back to the real time; mode is chosen by screen type
let lastScreen = null;
function onScreen() {
  const el = currentScreen();
  if (el !== lastScreen) { lastScreen = el; if (owner !== el) { owner = null; setTarget(realMinutes()); } if (modeOwner !== el) modeOwner = null; }
  if (!modeOwner) applyMode(autoMode());
}
const appEl = document.getElementById('app');
if (appEl) new MutationObserver(onScreen).observe(appEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
setInterval(() => { if (!owner && !document.hidden) setTarget(realMinutes()); }, 30000);
addEventListener('resize', () => { W = innerWidth; H = innerHeight; schedule(); });
applyLook(currentLook()); render(); applyMode('full'); onScreen();
fx.init(); tik.auto();

// ---------- touching the world
const rectOf = (el, min = 44) => { const r = el.getBoundingClientRect(), w = Math.max(r.width, min), h = Math.max(r.height, min), cx = r.left + r.width / 2, cy = r.top + r.height / 2; return { l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 }; };
const hit = (el, x, y, min) => { if (!el || el.hidden || !el.getClientRects().length || +getComputedStyle(el).opacity < 0.3) return false; const q = rectOf(el, min); return x >= q.l && x <= q.r && y >= q.t && y <= q.b; };
const once = (el, cls, ms) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };
function flipAmPm() {
  const svg = document.querySelector('.screen-play .clock-svg'), c = svg && svg._clock;
  if (c) c.setTime(c.getTime() + 720, { animate: true });
}
function tapSun(el) { once(el, 'spin', 700); sfx.shell(); if (document.querySelector('.screen-play')) flipAmPm(); }
function tapCloud(el) {
  sfx.puff(); el.classList.add('gone'); setTimeout(() => el.classList.remove('gone'), 6000);
}
function tapThing(el) { once(el, 'tw', 1800); const f = sfx[el.dataset.s]; if (f) f.call(sfx, Math.floor(Math.random() * 6)); else sfx.pop(); }
function tapLight() { once(lhEl, 'sweep', 2600); sfx.bell(); }
function tapBoat() { boatEl.classList.toggle('far'); sfx.sail(); }
function tapStar(i) { once(stars[i], 'twinkle', 800); sfx.note(i); }
function tapShell(el) { el.classList.toggle('open'); sfx.shell(); if (el.classList.contains('open')) setTimeout(() => el.classList.remove('open'), 2500); }
const PAPER = 'button, a, input, select, textarea, label, [role="button"], [role="dialog"], .btn, .hbtn, .chip, .seg, .tile, .card, .plaque, .dpanel, .wbox, .modal, .lp, .spanel, .qnode, .lnode, .qprompt, .qfeed, .choice, .sticker, .trophy, .theme, .sum-card, .gcard, .mcard, svg.tik, .grownups, .rw-pill, .ptable, .pcard, .controls, .qclockbox, .qmap, .toast-sticker, .ts-card';
function isBackground(t) {
  if (!t || !t.closest) return false;
  if (t.closest(PAPER)) return false;
  const c = t.closest('.clock-svg'); if (c && t !== c) return false;
  return true;
}
document.addEventListener('pointerdown', (ev) => {
  if (ev.button > 0 || !isBackground(ev.target)) return;
  const x = ev.clientX, y = ev.clientY;
  for (const el of shells) if (hit(el, x, y)) return tapShell(el);
  for (const el of things) if (hit(el, x, y)) return tapThing(el);
  if (hit(boatEl, x, y)) return tapBoat();
  if (hit(lhHit, x, y)) return tapLight();
  for (const el of clouds) if (hit(el.firstElementChild, x, y)) return tapCloud(el);
  if (hit(sunEl, x, y)) return tapSun(sunEl);
  if (hit(moonEl, x, y)) return tapSun(moonEl);
  for (let i = 0; i < stars.length; i++) if (hit(stars[i], x, y)) return tapStar(i);
  fx.starBurst(x, y); sfx.pop();
}, true);
export default scene;
