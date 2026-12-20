/* fx.js - paper effects: confetti, star bursts, flying stars, button press rebound, Tik reacting to answers.
 * Everything animates with transform/opacity only (Web Animations API) and is skipped or made instant under html.less-motion /
 * prefers-reduced-motion. Colours come from the CSS tokens (classes .fx-c1 ... in styles.css).
 *
 * fx.confetti(parentEl, count=60)      paper confetti falls over the whole screen (parentEl is where the layer is attached; removed after ~4 s)
 * fx.starBurst(x, y, {n=7})            a small burst of paper stars at a screen point
 * fx.flyStars(from, to, n=3)           n gold stars fly from `from` (element or {x,y}) to the star counter `to` (element or selector; default
 *                                      '.qstarsum, [data-star-counter]'); the counter bumps and a note rings for each. Resolves when done.
 * fx.tikReact('good'|'bad')            a small Tik pops up in the corner and hops (good) or tilts (bad); used when no Tik is on screen
 * fx.init()                            (scene.js calls it) press rebound on every button/tile; watches for the quest star pop and the
 *                                      quest feedback box (.qfeed.good / .qfeed.bad) so stars fly to the counter and Tik reacts
 * fx.mapBoat(qmapEl)                (the marker is a boat, or a shield / crown / rocket in the Hero / Princess / Space looks) a little boat sits at the highest open island of the quest map; when a new island has opened it sails there along the
 *                                      dotted route (800 ms). Called automatically when a .qmap appears.
 * fx.reduced() -> bool
 * BOAT_SVG                            the sailboat drawing (also used by the scene)
 */
import { sfx } from './sfx.js';
import { tik } from './tik.js';
import { markerSvg } from './themes.js';

const reduced = () => document.documentElement.classList.contains('less-motion') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const STAR_PATH = 'M12 1.5 L15 8.6 L22.5 9.2 L16.8 14.2 L18.6 21.6 L12 17.6 L5.4 21.6 L7.2 14.2 L1.5 9.2 L9 8.6Z';
const starSvg = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`;
export const BOAT_SVG = '<svg viewBox="0 0 80 80" aria-hidden="true"><path class="mast" d="M38 8 V56"/><path class="s1" d="M38 10 L68 50 H38Z"/><path class="s2" d="M34 18 L14 50 H34Z"/><path class="hull" d="M8 54 H72 L62 70 H18Z"/></svg>';
const rnd = (a, b) => a + Math.random() * (b - a);

function confetti(parent, count = 60) {
  if (reduced()) return null;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const W = innerWidth, Hh = innerHeight, kinds = ['rect', 'dot', 'star', 'rect'];
  for (let i = 0; i < count; i++) {
    const kind = kinds[i % kinds.length], p = document.createElement('i');
    p.className = `fx-p fx-${kind} fx-c${(i % 6) + 1}`; if (kind === 'star') p.innerHTML = starSvg();
    const x0 = rnd(0, W), dx = rnd(-120, 120), rot = rnd(-720, 720), dur = rnd(1700, 2900), delay = rnd(0, 600);
    p.style.left = x0 + 'px';
    box.appendChild(p);
    p.animate([{ transform: 'translate(0,-30px) rotate(0)', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${Hh * 0.5}px) rotate(${rot * 0.5}deg) scaleX(.6)`, opacity: 1, offset: 0.55 }, { transform: `translate(${dx}px,${Hh + 40}px) rotate(${rot}deg)`, opacity: 0.9 }], { duration: dur, delay, easing: 'cubic-bezier(.3,.2,.6,1)', fill: 'both' });
  }
  (parent || document.body).appendChild(box); setTimeout(() => box.remove(), 4200);
  return box;
}
function starBurst(x, y, { n = 7 } = {}) {
  if (reduced()) return;
  const box = document.createElement('div'); box.className = 'fx-burst'; box.setAttribute('aria-hidden', 'true'); box.style.left = x + 'px'; box.style.top = y + 'px';
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'); p.className = `fx-p fx-star fx-c${(i % 6) + 1}`; p.innerHTML = starSvg(); box.appendChild(p);
    const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3), d = rnd(34, 62);
    p.animate([{ transform: 'translate(-50%,-50%) scale(.2) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d - 12}px,${Math.sin(a) * d - 12}px) scale(1) rotate(${rnd(-90, 90)}deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(a) * d * 1.2 - 12}px,${Math.sin(a) * d * 1.2 - 6}px) scale(.5) rotate(${rnd(-120, 120)}deg)`, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'both' });
  }
  document.body.appendChild(box); setTimeout(() => box.remove(), 800);
}
const centre = (a) => { if (!a) return null; if (a.getBoundingClientRect) { const r = a.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } return a; };
function bumpCounter(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 400); }
function flyStars(from, to, n = 3) {
  const dest = typeof to === 'string' ? document.querySelector(to) : to || document.querySelector('.qstarsum, [data-star-counter]');
  const a = centre(from), b = centre(dest);
  if (!dest || !a || !b) return Promise.resolve();
  if (reduced()) { bumpCounter(dest); return Promise.resolve(); }
  return new Promise((resolve) => {
    let done = 0;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'); p.className = 'fx-p fx-fly fx-c3'; p.innerHTML = starSvg(); p.setAttribute('aria-hidden', 'true'); document.body.appendChild(p);
      const mx = (a.x + b.x) / 2 + rnd(-60, 60), my = Math.min(a.y, b.y) - rnd(30, 90);
      const anim = p.animate([{ transform: `translate(${a.x - 14}px,${a.y - 14}px) scale(.6)`, opacity: 1 }, { transform: `translate(${mx - 14}px,${my - 14}px) scale(1.15)`, opacity: 1, offset: 0.45 }, { transform: `translate(${b.x - 14}px,${b.y - 14}px) scale(.7)`, opacity: 1 }], { duration: 760, delay: i * 110, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'both' });
      anim.onfinish = () => { p.remove(); bumpCounter(dest); sfx.note(2 + i); if (++done === n) resolve(); };
    }
  });
}
let boatIdx = -1;
function mapBoat(map) {
  if (map.querySelector('.qboat')) return;
  const nodes = [...map.querySelectorAll('.lnode')], road = map.querySelector('path.road'), open = nodes.filter((n) => n.classList.contains('open'));
  if (!road || !open.length) return;
  const idx = open.length - 1, N = 240, L = road.getTotalLength(), samples = Array.from({ length: N + 1 }, (_, i) => road.getPointAtLength(L * i / N));
  const lenOf = (i) => { const n = nodes[i], x = parseFloat(n.style.left) * 6, y = parseFloat(n.style.top) * 7.6; let best = 0, bd = Infinity; samples.forEach((p, k) => { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = k; } }); return L * best / N; };
  const boat = document.createElement('div'); boat.className = 'qboat'; boat.setAttribute('aria-hidden', 'true'); boat.innerHTML = markerSvg() || BOAT_SVG; map.appendChild(boat);
  const put = (len) => { const p = road.getPointAtLength(len); boat.style.left = (p.x / 6) + '%'; boat.style.top = (p.y / 7.6) + '%'; };
  const from = boatIdx >= 0 && boatIdx < idx ? boatIdx : idx; boatIdx = idx;
  const a = lenOf(from), b = lenOf(idx); put(a);
  if (from !== idx && !reduced()) {
    sfx.sail(); const t0 = performance.now() + 250;
    const step = (now) => { const k = Math.min(1, Math.max(0, (now - t0) / 800)), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; put(a + (b - a) * e); if (k < 1 && boat.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  } else put(b);
}
let reactBox = null;
function tikReact(kind) {
  if (reactBox) { reactBox.remove(); reactBox = null; }
  const box = document.createElement('div'); box.className = 'tik-react'; box.setAttribute('aria-hidden', 'true'); document.body.appendChild(box); reactBox = box;
  const h = tik.mount(box, { size: 'clamp(54px, 9vmin, 84px)', cls: 'tik-still', talk: false, follow: false, mood: kind === 'good' ? 'wow' : 'think' });
  if (reduced()) box.classList.add('static'); else requestAnimationFrame(() => box.classList.add('up'));
  setTimeout(() => (kind === 'good' ? h.cheer() : h.tilt()), 260);
  setTimeout(() => box.classList.remove('up'), 1700);
  setTimeout(() => { h.destroy(); box.remove(); if (reactBox === box) reactBox = null; }, 2100);
}
function react(kind) {
  const live = [...document.querySelectorAll('#app svg.tik')].find((s) => s._tik && s.getBoundingClientRect().width > 20);
  if (live) { kind === 'good' ? live._tik.cheer() : live._tik.tilt(); return; }
  tikReact(kind);
}
let inited = false;
function init() {
  if (inited) return; inited = true;
  const PRESS = '.btn, .tile, .hbtn, .chip, .choice, .gcard, .seg button, .darrow, .dampm, .lnode .ln-c, .lp-tile, .lp-chip, .mcard, .wbox';
  document.addEventListener('pointerup', (e) => {
    if (reduced()) return; const b = e.target.closest && e.target.closest(PRESS);
    if (!b || b.disabled) return; b.classList.remove('rebound'); void b.offsetWidth; b.classList.add('rebound'); setTimeout(() => b.classList.remove('rebound'), 260);
  }, true);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'childList') m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return; if (n.classList.contains('starpop')) flyStars(n, null, 3); const mp = n.classList.contains('qmap') ? n : n.querySelector('.qmap'); if (mp) mapBoat(mp); });
      else if (m.target.classList && m.target.classList.contains('qfeed')) {
        const was = m.oldValue || '', now = m.target.className;
        if (/\bgood\b/.test(now) && !/\bgood\b/.test(was)) react('good'); else if (/\bbad\b/.test(now) && !/\bbad\b/.test(was)) react('bad');
      }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
}
export const fx = { confetti, starBurst, flyStars, tikReact, mapBoat, init, reduced };
export default fx;
