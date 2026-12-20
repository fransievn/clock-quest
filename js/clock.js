/* clock.js - the SVG analog clock component. Independent of any screen.
 *
 * createClock(containerEl, options) -> clock
 *   options: { view:'classic'|'rings', snap:1, interactive:true, ariaLabel:'Clock' }
 *   clock.setTime(totalMinutes, {animate=false, silent=false})  // 0..1439; animate glides the shortest way
 *   clock.getTime()                // integer 0..1439
 *   clock.setView('classic'|'rings', animate=true), clock.getView()
 *   clock.setHelpers({quarters, halves, slice, hourZone, fives, minuteNumbers:'all'|'none', hourNumbers:'all'|'quarters'|'roman'|'none'})   // 'roman' = I..XII (IIII is not used)
 *   (helpers also has handles:true  - draggable round handles outside the clock on dotted lines; minute handle on the outer track)
 *   clock.getHelpers()
 *   clock.setSnap(step)            // 1, 5, 15, 30 or 60
 *   clock.setInteractive(bool), clock.setLocked({hour:bool, minute:bool})
 *   clock.setGhost(totalMinutes|null)   // faint "shadow hands"
 *   clock.highlight('minute'|'hour'|'both'|null)   // glow a hand
 *   clock.setLabels({quarters:[4 strings], past, to})  // text on the quarter wedges and PAST/TO pills
 *   clock.on(event, fn) -> unsubscribe   events:
 *       'change'  fn({total, source})  every movement (source 'drag'|'key'|'tap'|'api'); 'api' only when setTime not silent
 *       'settle'  fn({total, source})  user let go (pointer up) or 700 ms after last key press; never for API moves
 *   clock.destroy();  clock.el = the <svg>
 *   Drives the living background (scene.setTime) unless options.scene === false.
 *   Also: events 'grab' fn({hand:'minute'|'hour'}) and 'release' fn({hand}); clock.setSound(bool) - the marimba tick every 5 minutes and the
 *   brighter note on each quarter (default on; played for drag / key / tap, never for API moves). Colours: CSS tokens, see styles.css.
 * Keyboard (clock focusable): arrows = one snap step, Shift+arrows = 5 min, PageUp/PageDown = one hour.
 * Tapping a minute number glides the long hand there (shortest way); tapping an hour number moves the short hand.
 */
import { sfx } from './sfx.js';
import { scene } from './scene.js';
import { handArt } from './themes.js';
import { imgs } from './imgstore.js';
const NS = 'http://www.w3.org/2000/svg';
export const QCOL = ['var(--q1)', 'var(--q2)', 'var(--q3)', 'var(--q4)'];      // colours live in css/styles.css (:root tokens); no hex in JS
export const QDARK = ['var(--q1d)', 'var(--q2d)', 'var(--q3d)', 'var(--q4d)'];
const ptr = (len, w) => `M${-w} 34L${-w} ${f(-len + w * 6.5)}L0 ${-len}L${w} ${f(-len + w * 6.5)}L${w} 34A${w} ${w} 0 0 1 ${-w} 34Z`;   // pointed long hand
const G = {
  classic: { face: 455, minNumR: 428, minFont: 24, badgeFont: 46, badgeH: 488, badgeV: 488, badgeW: 78, badgeHt: 62, tickIn: 392, tickOut: 410, tick5In: 384,
    hourR: 305, hourFont: 72, minLen: 388, hourLen: 225, hs: 548, fiveR: 366, sliceR: 392, zoneR: 380, labR: 205, pillX: 175 },
  rings: { face: 490, disc: 335, band: 345, minNumR: 430, minFont: 30, badgeFont: 56, badgeH: 504, badgeV: 494, badgeW: 90, badgeHt: 74, tickIn: 345, tickOut: 368, tick5In: 345,
    hourR: 262, hourFont: 66, minLen: 368, hourLen: 190, hs: 574, fiveR: 380, sliceR: 400, zoneR: 335, labR: 150, pillX: 140 },
};
const HS = { classic: 548, rings: 574 }, HS_H = { classic: 686, rings: 706 };      // half view size without / with drag handles
const HR = { classic: { h: 562, m: 640 }, rings: { h: 582, m: 660 } };           // handle orbit radii (hour inner, minute outer)
const KNOB = 38, KHIT = 46;               // base knob / hit radii (viewBox units)
const MIN_KNOB_PX = 22, MIN_HIT_PX = 44;      // on-screen minimums (CSS px, diameters)
const calm = () => document.documentElement.classList.contains('less-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;   // less movement: hands jump, views switch at once
const lerp = (a, b, t) => a + (b - a) * t;
const pt = (r, deg) => { const a = deg * Math.PI / 180; return [r * Math.sin(a), -r * Math.cos(a)]; };
const f = (n) => Math.round(n * 100) / 100;
const mod = (a, n) => ((a % n) + n) % n;
function sector(r0, r1, a0, a1) {
  const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
  const big = (a1 - a0) > 180 ? 1 : 0;
  if (r0 <= 0) return `M0 0 L${f(x0)} ${f(y0)} A${r1} ${r1} 0 ${big} 1 ${f(x1)} ${f(y1)} Z`;
  return `M${f(x0)} ${f(y0)} A${r1} ${r1} 0 ${big} 1 ${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)} A${r0} ${r0} 0 ${big} 0 ${f(x3)} ${f(y3)} Z`;
}
const qi = (m) => Math.min(3, Math.floor(((m === 0 ? 60 : m) - 1) / 15));

function buildView(view) {
  const g = G[view], v = 'v-' + view;
  let lower = '', upper = '', nums = '', hours = '', fives = '', labs = '';
  if (view === 'classic') {
    lower += `<circle class="rimshadow" cy="16" r="${g.face + 20}"/><circle class="face" r="${g.face}"/>`;
    for (let i = 0; i < 4; i++) lower += `<path class="qw qw${i + 1}" d="${sector(0, g.face - 4, i * 90, (i + 1) * 90)}"/>`;
    upper += `<circle class="rim-v" r="${g.face + 10}"/><circle class="rim-o" r="${g.face + 20}"/><circle class="rim" r="${g.face}"/><circle class="mring" r="412"/>`;
  } else {
    lower += `<circle class="rimshadow" cy="16" r="${g.face + 20}"/><circle class="face band" r="${g.face}"/>`;
    for (let i = 0; i < 4; i++) lower += `<path class="qw qw${i + 1}" d="${sector(g.band, g.face - 3, i * 90, (i + 1) * 90)}"/>`;
    lower += `<circle class="disc" r="${g.disc}"/>`;
    upper += `<circle class="rim-v" r="${g.face + 10}"/><circle class="rim-o" r="${g.face + 20}"/><circle class="rim rim-r" r="${g.face}"/><circle class="mring" r="${g.band}"/>`;
  }
  for (let m = 1; m <= 60; m++) {
    const a = m * 6, five = m % 5 === 0, q = qi(m % 60);
    const [x1, y1] = pt(five ? g.tick5In : g.tickIn, a), [x2, y2] = pt(five && view === 'rings' ? g.tickOut + 10 : g.tickOut, a);
    upper += `<line class="tick ${five ? 'tick5' : ''}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`;
    if (m % 15 === 0) {
      const horiz = m === 15 || m === 45, rr = horiz ? g.badgeH : g.badgeV, [bx, by] = pt(rr, a);
      nums += `<g class="mn badge q${q}" data-min="${m % 60}"><rect class="bd" x="${f(bx - g.badgeW / 2)}" y="${f(by - g.badgeHt / 2)}" width="${g.badgeW}" height="${g.badgeHt}" rx="${g.badgeHt / 2}"/>` +
        `<text x="${f(bx)}" y="${f(by)}" dy=".36em" font-size="${g.badgeFont}">${m}</text></g>`;
    } else {
      const [x, y] = pt(g.minNumR, a);
      nums += `<g class="mn q${q}${five ? ' m5' : ''}" data-min="${m % 60}"><circle class="hit" cx="${f(x)}" cy="${f(y)}" r="22"/><text x="${f(x)}" y="${f(y)}" dy=".36em" font-size="${g.minFont}">${m}</text></g>`;
    }
  }
  for (let h = 1; h <= 12; h++) {
    const [x, y] = pt(g.hourR, h * 30);
    hours += `<g class="hn${h % 3 === 0 ? ' hq' : ''}" data-hr="${h}"><circle class="hit" cx="${f(x)}" cy="${f(y)}" r="${g.hourFont * 0.55}"/><text x="${f(x)}" y="${f(y)}" dy=".36em" font-size="${g.hourFont}">${h}</text></g>`;
  }
  for (let k = 1; k <= 11; k++) {
    const [x, y] = pt(g.fiveR, k * 30);
    fives += `<g class="fv"><circle cx="${f(x)}" cy="${f(y)}" r="16"/><text x="${f(x)}" y="${f(y)}" dy=".36em" font-size="19">${k * 5}</text></g>`;
  }
  const pill = (side) => `<g class="pill pill-${side}"><rect x="${side === 'past' ? g.pillX - 52 : -g.pillX - 52}" y="-17" width="104" height="34" rx="17"/><text x="${side === 'past' ? g.pillX : -g.pillX}" y="0" dy=".36em" font-size="20"></text></g>`;
  const halves = `<line class="halfline" x1="0" y1="${-g.face + 20}" x2="0" y2="${g.face - 20}"/>${pill('past')}${pill('to')}`;
  return { v, lower: `<g class="${v}">${lower}</g>`, upper: `<g class="${v}">${upper}</g>`, nums: `<g class="${v}">${nums}</g>`,
    hours: `<g class="${v} hours">${hours}</g>`, fives: `<g class="${v} fives">${fives}</g>`, labs: `<g class="${v} qlabels">${labs}</g>`, halves: `<g class="${v} halves">${halves}</g>` };
}
// colours of the hands come from CSS (.minute-hand / .hour-hand in styles.css). kind 'point' = pointed long hand (path), 'round' = thick short hand (line, round cap)
const handSvg = (cls, kind, w, extra = '') =>
  `<g class="hand ${cls} ${extra}" data-kind="${kind}" data-w="${w}"><line class="halo" x1="0" y1="40" x2="0" y2="-200" stroke-width="${w * 2 + 34}"/><line class="grab" x1="0" y1="30" x2="0" y2="-200"/><g class="hlift">` +
  (kind === 'point' ? `<path class="ho" d="${ptr(200, w)}"/>` : `<line class="ho" x1="0" y1="${w * 1.6}" x2="0" y2="-200" stroke-width="${w * 2 + 8}"/><line class="hb" x1="0" y1="${w * 1.6}" x2="0" y2="-200" stroke-width="${w * 2}"/>`) + `<g class="swd"></g></g></g>`;   // .swd: sword / heart / porthole art for the looks (themes.js handArt, css/themes.css)

export function createClock(container, options = {}) {
  const opts = Object.assign({ view: 'classic', snap: 1, interactive: true, ariaLabel: 'Clock' }, options);
  const listeners = { change: [], settle: [], grab: [], release: [] };
  const emit = (ev, d) => listeners[ev].slice().forEach((fn) => fn(d));
  let soundOn = opts.sound !== false, lastH = -1, lastNote = null, total = 0, shown = 0, snap = opts.snap, interactive = opts.interactive, locked = { hour: false, minute: false };
  let curHs = 548, view = opts.view, mix = view === 'rings' ? 1 : 0, mixAnim = null, glide = null, ghost = null, settleTimer = null, drag = null, tap = null;
  let helpers = { quarters: true, halves: true, slice: true, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all', handles: true };
  let hmix = 1, hAnim = null, svgW = 0, grow = 0, hitR = KHIT, labelsQ = ['quarter past', 'half past', 'quarter to', "o'clock"];
  const C = buildView('classic'), R = buildView('rings');
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'clock-svg'); svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', opts.ariaLabel);
  svg.innerHTML = `<g class="root" transform="translate(500 500)">` +
    C.lower + R.lower + C.halves + R.halves + `<path class="slice"/><path class="zone"/>` + C.labs + R.labs + C.upper + R.upper + C.fives + R.fives + C.hours + R.hours + C.nums + R.nums +
    handSvg('ghost ghost-h', 'round', 15) + handSvg('ghost ghost-m', 'point', 11) +
    handSvg('hour-hand', 'round', 15) + handSvg('minute-hand', 'point', 11, 'wiggle') +
    `<g class="pin"><circle class="cap" r="30"/><circle class="capdot" r="11"/></g>` +
    `<g class="hlines"><g class="hl hl-h"><line/></g><g class="hl hl-m"><line/></g></g>` +
    `<g class="qchip"><rect rx="8"/><text dy=".36em"></text></g>` +
    ['h', 'm'].map((k) => `<g class="hk hk-${k}" data-hand="${k === 'h' ? 'hour' : 'minute'}"><g class="hknob ${k === 'm' ? 'wiggle' : ''}"><circle class="hgrab" r="${KHIT}"/><circle class="hdot" r="${KNOB}"/>` +
      `<g class="grip"><circle cx="-16" r="5"/><circle cx="0" r="5"/><circle cx="16" r="5"/></g></g></g>`).join('') + `</g>`;
  container.appendChild(svg);
  const $ = (s) => svg.querySelector(s);
  const hourHand = $('.hour-hand'), minHand = $('.minute-hand'), gh = $('.ghost-h'), gm = $('.ghost-m');
  const slice = $('.slice'), zone = $('.zone'), pin = $('.pin');
  const hlH = $('.hl-h'), hlM = $('.hl-m'), hkH = $('.hk-h'), hkM = $('.hk-m'), chip = $('.qchip');
  svg.dataset.view = view;
  const measure = () => { const w = svg.getBoundingClientRect().width; if (Math.abs(w - svgW) > 0.5) { svgW = w; renderGeom(); } };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
  if (ro) ro.observe(svg); else window.addEventListener('resize', measure);
  const offImgs = imgs.on(() => renderGeom());
  setTimeout(() => { minHand.classList.remove('wiggle'); hkM.querySelector('.hknob').classList.remove('wiggle'); }, 4500);

  // "My own" look: the grown-up's hand picture (tip up) sits inside the hand, its top edge exactly at the tip (y = -len), its bottom a little behind the pin;
  // a thin line in --hour / --min runs under it so the direction is always readable
  function custHand(el, len) {
    const round = el.dataset.kind === 'round', c = imgs.current()[round ? 'hour' : 'min']; el.classList.toggle('has-cimg', !!c);
    if (!c || !c.w || !c.h) return '';
    const H = len + 40, a = c.w / c.h, cap = round ? 150 : 110; const h = H, w = Math.min(H * a, cap);   // always the full length of the hand, whatever the picture's size; a very wide picture is narrowed to fit
    return `<g class="cust"><line class="cl-o" x1="0" y1="0" x2="0" y2="${f(-len)}"/><line class="cl" x1="0" y1="0" x2="0" y2="${f(-len)}"/><image href="${c.url}" x="${f(-w / 2)}" y="${f(-len)}" width="${f(w)}" height="${f(h)}" preserveAspectRatio="none"/></g>`;
  }
  function setHandLen(el, len) {
    el.querySelectorAll('line').forEach((l) => l.setAttribute('y2', -len));
    const p = el.querySelector('path.ho'); if (p) p.setAttribute('d', ptr(len, +el.dataset.w));
    const sw = el.querySelector('.swd'); if (sw) sw.innerHTML = handArt(el.dataset.kind, len) + custHand(el, len);
  }
  function renderGeom() {
    const gc = G.classic, gr = G.rings;
    const mLen = lerp(gc.minLen, gr.minLen, mix), hLen = lerp(gc.hourLen, gr.hourLen, mix);
    // knob growth e (viewBox units) so the knob is >= MIN_KNOB_PX wide on screen; orbits and view grow together (hour +e, minute +3e, half-size +4e)
    svgW = svg.getBoundingClientRect().width || svgW;
    const hsH = lerp(HS_H.classic, HS_H.rings, mix);
    grow = svgW > 8 * MIN_KNOB_PX ? Math.max(0, Math.min(90, (MIN_KNOB_PX * 2 * hsH - 2 * KNOB * svgW) / (2 * svgW - 8 * MIN_KNOB_PX))) : 0;
    const kr = KNOB + grow;
    const hs = lerp(lerp(HS.classic, HS.rings, mix), hsH, hmix) + 4 * grow * hmix;
    curHs = hs;
    const sc = svgW > 0 ? svgW / (2 * hs) : 0;                     // CSS px per viewBox unit
    hitR = Math.max(KHIT + grow, sc > 0 ? MIN_HIT_PX / 2 / sc : 0);
    const Rh = lerp(HR.classic.h, HR.rings.h, mix) + grow, Rm = lerp(HR.classic.m, HR.rings.m, mix) + 3 * grow;
    hlH.firstChild.setAttribute('y1', -hLen); hlH.firstChild.setAttribute('y2', -(Rh - kr));
    hlM.firstChild.setAttribute('y1', -mLen); hlM.firstChild.setAttribute('y2', -(Rm - kr));
    svg.querySelectorAll('.hgrab').forEach((c) => c.setAttribute('r', f(hitR)));
    svg.querySelectorAll('.hdot').forEach((c) => c.setAttribute('r', f(kr)));
    svg.querySelectorAll('.grip').forEach((g) => g.setAttribute('transform', `scale(${f(kr / KNOB)})`));
    hkH.firstChild.setAttribute('transform', `translate(0 ${-Rh})`); hkM.firstChild.setAttribute('transform', `translate(0 ${-Rm})`);
    const hv = hmix > 0.01 ? '' : 'none', ho = String(f(hmix));
    [hlH, hlM, hkH, hkM].forEach((e) => { e.style.display = hv; e.style.opacity = ho; });
    svg.setAttribute('viewBox', `${500 - hs} ${500 - hs} ${hs * 2} ${hs * 2}`);
    setHandLen(minHand, mLen); setHandLen(hourHand, hLen); setHandLen(gm, mLen); setHandLen(gh, hLen);
    renderTime();
  }
  function renderTime() {
    const mLen = lerp(G.classic.minLen, G.rings.minLen, mix);
    const m = mod(shown, 60), h = mod(shown / 60, 12);
    minHand.setAttribute('transform', `rotate(${f(m * 6)})`);
    hourHand.setAttribute('transform', `rotate(${f(h * 30)})`);
    [hlM, hkM].forEach((e) => e.setAttribute('transform', `rotate(${f(m * 6)})`)); [hlH, hkH].forEach((e) => e.setAttribute('transform', `rotate(${f(h * 30)})`));
    renderChip(m); if (opts.scene !== false) scene.setTime(total);   // the living background follows every clock (options.scene:false opts out)
    const lq = Math.min(3, Math.floor(m / 15)); svg.querySelectorAll('.qw').forEach((e, i) => e.classList.toggle('lit', i % 4 === lq));
    const sr = lerp(G.classic.sliceR, G.rings.sliceR, mix);
    slice.setAttribute('d', m < 0.05 ? '' : sector(0, sr, 0, Math.min(359.9, m * 6)));
    const H = Math.floor(h), zr = lerp(G.classic.zoneR, G.rings.zoneR, mix);
    zone.setAttribute('d', sector(30, zr, H * 30, H * 30 + 30));
    const hn = H === 0 ? 12 : H;
    svg.querySelectorAll('.hn').forEach((e) => e.classList.toggle('zone-on', +e.dataset.hr === hn));
    if (H !== lastH) { if (lastH !== -1) svg.querySelectorAll(`.hn[data-hr="${hn}"]`).forEach(bump); lastH = H; }
    const t = Math.round(total);
    svg.setAttribute('aria-label', `${opts.ariaLabel}: ${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')}`);
  }
  function bump(e) { e.classList.remove('bump'); void e.getBoundingClientRect(); e.classList.add('bump'); setTimeout(() => e.classList.remove('bump'), 450); }
  function noteFor(t) {   // marimba tick every 5 minutes, brighter note on a quarter, shell bell on the hour
    if (!soundOn) return; const m = mod(t, 60); if (m === lastNote) return; lastNote = m;
    if (m === 0) sfx.bell(); else if (m % 15 === 0) sfx.chime(); else if (m % 5 === 0) sfx.tock(); else sfx.tick();
  }
  function renderChip(m) {   // corner label: only while the long hand is exactly on 0, 15, 30 or 45; width from the measured text, kept inside the SVG box
    const k = Math.round(m / 15) % 4, idx = k === 0 ? 3 : k - 1, on = Math.abs(m - Math.round(m / 15) * 15) < 0.01, txt = labelsQ[idx] || '';
    chip.dataset.q = idx; chip.style.opacity = on && txt ? 1 : 0; chip.style.pointerEvents = 'none';
    const r = chip.firstChild, tx = chip.lastChild; if (tx.textContent !== txt) tx.textContent = txt;
    if (!on) return;
    const upx = svgW > 0 ? (2 * curHs) / svgW : 1;   // viewBox units per CSS px: the label is never smaller than 14px on screen
    let fs = Math.round(Math.max(curHs * 0.065, 14 * upx)); tx.setAttribute('font-size', fs);
    let tw = 0; try { tw = tx.getComputedTextLength(); } catch (e) {}
    if (!tw) tw = txt.length * fs * 0.62;
    const maxW = curHs * 2 - 24 - fs;
    if (tw > maxW) { fs = fs * maxW / tw; tx.setAttribute('font-size', f(fs)); tw = maxW; }
    const w = tw + fs, hgt = fs * 1.7, x = Math.min(curHs - 12, 560) - w / 2, y = -(Math.min(curHs - 12, 600) - hgt / 2);   // hugs the clock's top-right corner
    chip.setAttribute('transform', `translate(${f(x)} ${f(y)})`);
    r.setAttribute('x', -w / 2); r.setAttribute('y', -hgt / 2); r.setAttribute('width', w); r.setAttribute('height', hgt); r.setAttribute('rx', hgt / 2);
  }
  function renderGhost() {
    const on = ghost !== null;
    gh.style.display = gm.style.display = on ? '' : 'none';
    if (on) { gm.setAttribute('transform', `rotate(${(ghost % 60) * 6})`); gh.setAttribute('transform', `rotate(${mod(ghost / 60, 12) * 30})`); }
  }
  function applyHelpers() {
    const d = svg.dataset;
    d.quarters = helpers.quarters ? '1' : '0'; d.halves = helpers.halves ? '1' : '0'; d.slice = helpers.slice ? '1' : '0';
    d.zone = helpers.hourZone ? '1' : '0'; d.handles = helpers.handles ? '1' : '0'; d.fives = helpers.fives ? '1' : '0'; d.mn = helpers.minuteNumbers; d.hn = helpers.hourNumbers;
    applyHourText();
  }
  // hour numbers as Roman numerals (I-XII) when helpers.hourNumbers === 'roman'; the font shrinks with the length so neighbours never touch
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'], RSCALE = [1, 1, 0.92, 0.76, 0.84, 1, 0.84, 0.7, 0.62, 0.84, 1, 0.84, 0.8];
  function applyHourText() {
    const roman = helpers.hourNumbers === 'roman';
    svg.querySelectorAll('.hn').forEach((g) => {
      const h = +g.dataset.hr, tx = g.querySelector('text'); if (!tx) return;
      if (!tx.dataset.fs) tx.dataset.fs = tx.getAttribute('font-size');
      tx.textContent = roman ? ROMAN[h] : String(h); tx.setAttribute('font-size', roman ? f(tx.dataset.fs * RSCALE[h]) : tx.dataset.fs);
    });
  }
  function applyState() {
    svg.classList.toggle('no-input', !interactive);
    minHand.classList.toggle('locked', !interactive || locked.minute);
    hourHand.classList.toggle('locked', !interactive || locked.hour);
    hkM.classList.toggle('locked', !interactive || locked.minute); hkH.classList.toggle('locked', !interactive || locked.hour);
    animateHandles();
  }
  function animateHandles() {
    const target = helpers.handles && interactive ? 1 : 0;
    if (hAnim) cancelAnimationFrame(hAnim); hAnim = null;
    if (hmix === target) { renderGeom(); return; }
    if (calm()) { hmix = target; renderGeom(); return; }
    const from = hmix, t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / 300); hmix = lerp(from, target, k); renderGeom(); hAnim = k < 1 ? requestAnimationFrame(step) : null; };
    hAnim = requestAnimationFrame(step);
  }
  // ---------- time changes
  function setTotal(t, source, silent) {
    t = mod(Math.round(t), 1440);
    const changed = t !== total; total = t; shown = t; renderTime();
    if (changed && source !== 'api') noteFor(t);
    if (changed && !silent) emit('change', { total, source });
    return changed;
  }
  function settleLater(source) { clearTimeout(settleTimer); settleTimer = setTimeout(() => emit('settle', { total, source }), 700); }
  function stopGlide() { if (glide) { cancelAnimationFrame(glide); glide = null; } }
  function glideTo(target, source, ms = 500, afterDone) {
    stopGlide();
    const from = shown; let delta = mod(target - mod(from, 1440) + 720, 1440) - 720; if (delta === -720) delta = 720;
    total = mod(Math.round(target), 1440);
    if (Math.abs(delta) < 0.01 || calm()) { shown = total; renderTime(); afterDone && afterDone(); return; }
    const t0 = performance.now(), dur = Math.min(900, Math.max(250, ms));
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      shown = from + delta * e; renderTime();
      if (k < 1) glide = requestAnimationFrame(step); else { glide = null; shown = total; renderTime(); afterDone && afterDone(); }
    };
    glide = requestAnimationFrame(step);
  }
  // ---------- pointer handling
  function svgPoint(ev) {
    const pt0 = svg.createSVGPoint(); pt0.x = ev.clientX; pt0.y = ev.clientY;
    const p = pt0.matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x - 500, y: p.y - 500 };
  }
  const angleOf = (p) => mod(Math.atan2(p.x, -p.y) * 180 / Math.PI, 360);
  // On half-hour, quarter and five-minute exercises the hand follows the finger minute by minute and
  // slides to the nearest allowed time when it is let go. Jumping straight between allowed times felt stuck.
  const freeDrag = () => snap > 1 && snap < 60 && !locked.minute;
  function dragTo(ev) {
    const a = angleOf(svgPoint(ev));
    if (drag.type === 'minute') {
      const step = freeDrag() ? 1 : Math.max(1, Math.min(snap, 30));
      let pm = Math.round(a / 6 / step) * step; pm = mod(pm, 60);
      const cur = mod(total, 60); const delta = mod(pm - cur + 30, 60) - 30;
      if (delta !== 0) setTotal(total + delta, 'drag');
    } else {
      const step = freeDrag() ? 1 : Math.max(1, snap);
      let tgt = mod(Math.round(a / 0.5 / step) * step, 720);
      const cur = mod(total, 720); const delta = mod(tgt - cur + 360, 720) - 360;
      if (delta !== 0) setTotal(total + delta, 'drag');
    }
  }
  function beginKnob(knob, ev) {
    stopGlide(); shown = total; clearTimeout(settleTimer);
    drag = { type: knob.dataset.hand, id: ev.pointerId }; lastNote = mod(total, 60);
    try { svg.setPointerCapture(ev.pointerId); } catch (e) {}
    svg.classList.add('dragging');
    (drag.type === 'minute' ? minHand : hourHand).classList.add('lift'); emit('grab', { hand: drag.type });
    knob.querySelector('.hknob').classList.remove('wiggle'); minHand.classList.remove('wiggle');
  }
  svg.addEventListener('pointerdown', (ev) => {
    if (!interactive || ev.button > 0) return;
    const t = ev.target;
    const knob = t.closest && t.closest('.hk');
    if (knob) {
      // overlapping hit areas: the handle whose centre is nearer the pointer wins
      const sc = svg.getBoundingClientRect().width / (2 * curHs);
      let best = null, bd = Infinity;
      [hkH, hkM].forEach((k) => {
        if (k.classList.contains('locked') || k.style.display === 'none') return;
        const b = k.querySelector('.hdot').getBoundingClientRect(), d = Math.hypot(ev.clientX - (b.left + b.width / 2), ev.clientY - (b.top + b.height / 2));
        if (d <= hitR * sc + 1 && d < bd) { bd = d; best = k; }
      });
      if (!best && !knob.classList.contains('locked')) best = knob;
      if (best) { ev.preventDefault(); beginKnob(best, ev); }
      return;
    }
    const hand = t.closest && t.closest('.hand');
    if (hand && !hand.classList.contains('locked') && !hand.classList.contains('ghost')) {
      stopGlide(); shown = total; clearTimeout(settleTimer);
      drag = { type: hand.classList.contains('minute-hand') ? 'minute' : 'hour', id: ev.pointerId }; lastNote = mod(total, 60);
      try { svg.setPointerCapture(ev.pointerId); } catch (e) {}
      svg.classList.add('dragging'); hand.classList.add('lift'); emit('grab', { hand: drag.type });
      minHand.classList.remove('wiggle'); ev.preventDefault(); return;
    }
    const mn = t.closest && t.closest('[data-min]'), hr = t.closest && t.closest('[data-hr]');
    if (mn || hr) tap = { x: ev.clientX, y: ev.clientY, min: mn ? +mn.dataset.min : null, hr: hr ? +hr.dataset.hr : null };
  });
  svg.addEventListener('pointermove', (ev) => { if (drag && ev.pointerId === drag.id) dragTo(ev); });
  const end = (ev) => {
    if (drag && ev.pointerId === drag.id) {
      const hd = drag.type; drag = null; try { svg.releasePointerCapture(ev.pointerId); } catch (e) {}
      minHand.classList.remove('lift'); hourHand.classList.remove('lift'); pin.classList.remove('squash'); void pin.getBoundingClientRect(); pin.classList.add('squash');
      svg.classList.remove('dragging'); emit('release', { hand: hd });
      const near = freeDrag() ? mod(Math.round(total / snap) * snap, 1440) : total;
      if (near !== total) { glideTo(near, 'drag', 260, () => emit('settle', { total, source: 'drag' })); lastNote = null; noteFor(total); emit('change', { total, source: 'drag' }); }
      else emit('settle', { total, source: 'drag' });
      return;
    }
    if (tap && ev.type === 'pointerup' && Math.hypot(ev.clientX - tap.x, ev.clientY - tap.y) < 10) {
      const tp = tap; tap = null;
      if (tp.min !== null && !locked.minute) {
        const cur = mod(total, 60); const delta = mod(tp.min - cur + 30, 60) - 30;
        glideTo(total + delta, 'tap', 450, () => emit('settle', { total, source: 'tap' })); lastNote = null; noteFor(total); emit('change', { total: mod(total, 1440), source: 'tap' });
      } else if (tp.hr !== null && !locked.hour) {
        const tgt = (tp.hr % 12) * 60 + mod(total, 60) * 0; // hour number: jump hour, keep am/pm, minutes kept
        const base = total >= 720 ? 720 : 0; const t2 = base + (tp.hr % 12) * 60 + (total % 60);
        const delta = mod(t2 - total + 720, 1440) - 720;
        glideTo(total + delta, 'tap', 450, () => emit('settle', { total, source: 'tap' })); svg.querySelectorAll(`.hn[data-hr="${tp.hr}"]`).forEach(bump); sfx.tock(); emit('change', { total, source: 'tap' });
      }
    }
    tap = null;
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('keydown', (ev) => {
    if (!interactive) return;
    const k = ev.key; let d = 0;
    const step = locked.minute ? 60 : Math.max(1, snap);
    if (k === 'ArrowRight' || k === 'ArrowUp') d = ev.shiftKey ? Math.max(5, step) : step;
    else if (k === 'ArrowLeft' || k === 'ArrowDown') d = -(ev.shiftKey ? Math.max(5, step) : step);
    else if (k === 'PageUp') d = 60; else if (k === 'PageDown') d = -60; else return;
    ev.preventDefault(); stopGlide(); setTotal(total + d, 'key'); settleLater('key');
  });
  // ---------- view animation
  function setView(v, animate = true) {
    view = v; svg.dataset.view = v; const target = v === 'rings' ? 1 : 0;
    if (mixAnim) cancelAnimationFrame(mixAnim);
    if (!animate || calm()) { mix = target; renderGeom(); return; }
    const from = mix, t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / 420), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; mix = lerp(from, target, e); renderGeom(); if (k < 1) mixAnim = requestAnimationFrame(step); else mixAnim = null; };
    mixAnim = requestAnimationFrame(step);
  }
  const api = {
    el: svg,
    setTime(t, { animate = false, silent = false } = {}) {
      stopGlide(); clearTimeout(settleTimer);
      if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const target = mod(Math.round(t), 1440), changed = target !== total;
        glideTo(target, 'api', 600); if (changed && !silent) emit('change', { total, source: 'api' });
      } else setTotal(t, 'api', silent);
    },
    getTime: () => total,
    setView, getView: () => view,
    setHelpers(h) { Object.assign(helpers, h); applyHelpers(); animateHandles(); },
    getHelpers: () => Object.assign({}, helpers),
    setSnap(s) { snap = s; },
    setSound(b) { soundOn = !!b; },
    setInteractive(b) { interactive = !!b; applyState(); },
    setLocked(l) { locked = Object.assign({ hour: false, minute: false }, l); applyState(); },
    setGhost(t) { ghost = t === null || t === undefined ? null : mod(t, 1440); renderGhost(); },
    highlight(which) { hourHand.classList.toggle('glow', which === 'hour' || which === 'both'); minHand.classList.toggle('glow', which === 'minute' || which === 'both'); },
    setLabels(l) {
      if (l.quarters) { labelsQ = l.quarters.slice(); renderChip(mod(shown, 60)); }
      if (l.past !== undefined) svg.querySelectorAll('.pill-past text').forEach((e) => { e.textContent = l.past; });
      if (l.to !== undefined) svg.querySelectorAll('.pill-to text').forEach((e) => { e.textContent = l.to; });
    },
    on(ev, fn) { listeners[ev].push(fn); return () => { listeners[ev] = listeners[ev].filter((x) => x !== fn); }; },
    destroy() { offImgs(); if (ro) ro.disconnect(); else window.removeEventListener('resize', measure); stopGlide(); if (hAnim) cancelAnimationFrame(hAnim); if (mixAnim) cancelAnimationFrame(mixAnim); clearTimeout(settleTimer); svg.remove(); listeners.change = []; listeners.settle = []; },
  };
  svg._clock = api;   // lets the scene flip AM/PM when the sun is tapped
  api.setLabels({ quarters: ['quarter past', 'half past', 'quarter to', "o'clock"], past: 'PAST', to: 'TO' });
  applyHelpers(); hmix = helpers.handles && interactive ? 1 : 0; applyState(); renderGeom(); renderGhost();
  return api;
}
export default createClock;
