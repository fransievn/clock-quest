/* tik.js - Tik the owl, the keeper of the island clocktower. Drawn in inline SVG, alive via CSS classes (see styles.css, "Tik").
 *
 * tikSvg({mood:'happy'|'wow'|'think', cls}) -> SVG string (unchanged; lets old callers keep working).
 *
 * tik.mount(el, {size, mood, cls, talk=true, follow=true}) -> handle      builds a Tik inside el and brings him to life
 *      size   CSS length or number (px) for his width
 *      talk   tapping him hoots and says a short line through voice.sayKey
 *      follow his eyes follow the pointer (the finger, or the hand being dragged); off under reduced motion
 *    handle = { el (the <svg>), look(clientX, clientY)|look(null) , cheer(), tilt(), wave(), hoot(), blink(), destroy() }
 *      look   eyes glance towards a screen point (null = back to the middle)
 *      cheer  hop 12px and spread his wings (right answer)        tilt  tilt the head 12deg (wrong answer)
 *      wave   wave a wing (Home)                                   hoot  squash + owl sound + spoken line (what a tap does)
 *      blink  one blink (also happens by itself every 5-8 s)
 * tik.wire(svgEl, opts) -> handle     the same for an existing <svg class="tik"> (tikSvg() output)
 * tik.auto()   called once at start-up (scene/main): every <svg class="tik"> that appears anywhere in the page (quest feedback, summaries,
 *              placeholders ...) is wired automatically (blink, eyes follow, tap to hoot). Add class "tik-still" to opt out.
 * Under html.less-motion / prefers-reduced-motion: no blinking, no eye following, no hop/tilt/wave (state changes are instant).
 */
import { sfx } from './sfx.js';
import { voice } from './voice.js';

export function tikSvg({ mood = 'happy', cls = '' } = {}) {
  const wow = mood === 'wow';
  const beak = wow ? '<ellipse class="t-beak" cx="100" cy="112" rx="11" ry="13"/>' : '<path class="t-beak" d="M88 106 Q100 100 112 106 L100 124 Z"/>';
  const brows = mood === 'think' ? '<path class="t-brow" d="M58 62 Q70 52 84 60"/>' : '';
  const pr = wow ? 16 : 13;
  return `<svg class="tik ${cls}" viewBox="0 0 200 220" role="img" aria-label="Tik the owl">
  <ellipse class="t-shadow" cx="100" cy="212" rx="52" ry="6"/>
  <path class="acc acc-heroes t-cape t-ol" d="M46 118 Q8 168 26 208 Q62 196 100 204 Q138 196 174 208 Q192 168 154 118Z"/>
  <path class="t-ear t-ol" d="M46 52 L38 20 L72 40 Z"/><path class="t-ear t-ol" d="M154 52 L162 20 L128 40 Z"/>
  <ellipse class="t-body t-ol" cx="100" cy="130" rx="76" ry="78"/>
  <ellipse class="t-belly" cx="100" cy="150" rx="50" ry="56"/>
  <g class="t-feath"><path d="M80 140 q8 6 16 0 M104 140 q8 6 16 0 M88 162 q8 6 16 0 M96 182 q8 6 16 0"/></g>
  <path class="wing wing-l t-wing t-ol" d="M30 120 Q12 150 36 188 Q54 168 52 128 Z"/>
  <path class="wing wing-r t-wing t-ol" d="M170 120 Q188 150 164 188 Q146 168 148 128 Z"/>
  <circle class="t-eyew t-ol" cx="70" cy="84" r="30"/><circle class="t-eyew t-ol" cx="130" cy="84" r="30"/>
  <g class="eyes"><g class="pup"><circle class="t-pupil" cx="72" cy="86" r="${pr}"/><circle class="t-pupil" cx="128" cy="86" r="${pr}"/><circle class="t-glint" cx="77" cy="80" r="5"/><circle class="t-glint" cx="133" cy="80" r="5"/></g></g>
  <g class="lids"><circle class="lid" cx="70" cy="84" r="28"/><circle class="lid" cx="130" cy="84" r="28"/></g>
  ${brows}${beak}
  <g class="acc acc-heroes"><path class="t-plume" d="M100 26 Q112 2 134 8 Q120 14 114 30Z"/><path class="t-helm t-ol" d="M68 58 Q68 24 100 22 Q132 24 132 58 Q100 48 68 58Z"/><path class="t-trim" d="M70 52 Q100 42 130 52"/><path class="t-gem" d="M100 34 L106 42 L100 50 L94 42Z"/></g>
  <g class="acc acc-princess"><path class="t-crown t-ol" d="M72 56 L70 30 L86 42 L100 22 L114 42 L130 30 L128 56Q100 48 72 56Z"/><circle class="t-jew" cx="100" cy="40" r="4.5"/><circle class="t-jew2" cx="82" cy="47" r="3"/><circle class="t-jew2" cx="118" cy="47" r="3"/></g>
  <g class="acc acc-space"><circle class="t-bubble" cx="100" cy="88" r="74"/><path class="t-shine" d="M48 60 Q56 42 76 34"/><path class="t-collar t-ol" d="M52 148 Q100 172 148 148 L152 164 Q100 188 48 164Z"/></g>
  <path class="t-feet" d="M70 206 h20 M110 206 h20"/>
  <circle class="t-badge" cx="100" cy="176" r="14"/><path class="t-hand-m" d="M100 176 V166"/><path class="t-hand-h" d="M100 176 L107 180"/>
</svg>`;
}

const calm = () => document.documentElement.classList.contains('less-motion') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const LINES = ['say.welcome', 'say.whattime', 'say.correct5'];
const live = new Set();
let moveRaf = 0, lastMove = null, listening = false;

function onMove(ev) {
  lastMove = ev; if (moveRaf) return;
  moveRaf = requestAnimationFrame(() => { moveRaf = 0; if (lastMove) live.forEach((h) => { if (h.follow) h.look(lastMove.clientX, lastMove.clientY); }); });
}
function onUp() { live.forEach((h) => { if (h.follow) h.look(null); }); }
function listen() {
  if (listening) return; listening = true;
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('pointercancel', onUp, { passive: true });
}

export function wire(svg, { talk = true, follow = true } = {}) {
  if (svg._tik) return svg._tik;
  listen();
  const pup = svg.querySelector('.pup'); let blinkT = 0, resetT = 0, destroyed = false;
  const flash = (cls, ms) => { svg.classList.remove(cls); void svg.getBoundingClientRect(); svg.classList.add(cls); clearTimeout(resetT); resetT = setTimeout(() => svg.classList.remove(cls), ms); };
  const h = {
    el: svg, follow: follow && !svg.classList.contains('tik-still'),
    look(x, y) {
      if (!pup || calm()) return;
      if (x === null || x === undefined) { pup.style.transform = ''; return; }
      const r = svg.getBoundingClientRect(); if (!r.width) return;
      const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height * 0.4), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160);
      pup.style.transform = `translate(${(dx / d * 7 * k).toFixed(1)}px,${(dy / d * 6 * k).toFixed(1)}px)`;
    },
    cheer() { if (calm()) return; flash('hop', 520); },
    tilt() { if (calm()) return; flash('tilt', 420); },
    wave() { if (calm()) return; flash('wave', 1500); },
    blink() { if (calm()) return; svg.classList.remove('blink'); void svg.getBoundingClientRect(); svg.classList.add('blink'); setTimeout(() => svg.classList.remove('blink'), 180); },
    hoot() { sfx.hoot(); if (!calm()) flash('hoot', 400); if (talk) voice.sayKey(LINES[Math.floor(Math.random() * LINES.length)]); },
    destroy() { destroyed = true; clearTimeout(blinkT); clearTimeout(resetT); live.delete(h); svg._tik = null; },
  };
  const idle = () => { if (destroyed) return; blinkT = setTimeout(() => { if (svg.isConnected) { if (!document.hidden) h.blink(); idle(); } else h.destroy(); }, 5000 + Math.random() * 3000); };
  idle(); live.add(h); svg._tik = h;
  if (!svg.classList.contains('tik-still')) {
    svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'button'); svg.classList.add('tik-live');
    svg.addEventListener('click', () => h.hoot());
    svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.hoot(); } });
  }
  return h;
}

export const tik = {
  mount(el, { size, mood = 'happy', cls = '', talk = true, follow = true } = {}) {
    el.insertAdjacentHTML('beforeend', tikSvg({ mood, cls }));
    const svg = el.lastElementChild;
    if (size !== undefined) svg.style.width = typeof size === 'number' ? size + 'px' : size;
    const h = wire(svg, { talk, follow }), d = h.destroy;
    h.destroy = () => { d(); svg.remove(); };
    return h;
  },
  wire,
  auto() {
    const sweep = (root) => { if (root.nodeType === 1) { if (root.matches('svg.tik')) wire(root); root.querySelectorAll && root.querySelectorAll('svg.tik').forEach((s) => wire(s)); } };
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(sweep))).observe(document.body, { childList: true, subtree: true });
    sweep(document.body);
  },
};
export default tik;
