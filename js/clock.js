/* clock.js - the SVG analog clock component. Independent of any screen.
 *
 * createClock(containerEl, options) -> clock
 *   options: { view:'classic'|'rings', snap:1, interactive:true, ariaLabel:'Clock' }
 *   clock.setTime(totalMinutes, {animate=false, silent=false})  // 0..1439; animate glides the shortest way
 *   clock.getTime()                // integer 0..1439
 *   clock.setView('classic'|'rings', animate=true), clock.getView()
 *   clock.setHelpers({quarters, halves, slice, hourZone, fives, minuteNumbers:'all'|'none', hourNumbers:'all'|'quarters'|'none'})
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
 * Keyboard (clock focusable): arrows = one snap step, Shift+arrows = 5 min, PageUp/PageDown = one hour.
 * Tapping a minute number glides the long hand there (shortest way); tapping an hour number moves the short hand.
 */
const NS = 'http://www.w3.org/2000/svg';
export const QCOL = ['#FFE89A', '#BDECC6', '#DCCBFF', '#FFD3B0'];
export const QDARK = ['#7A5F00', '#1B6B35', '#5B34B8', '#A8420A'];
const BLUE = '#2F6BFF', CORAL = '#FF5A5F';
const G = {
  classic: { face: 455, minNumR: 428, minFont: 24, badgeFont: 46, badgeH: 488, badgeV: 488, badgeW: 78, badgeHt: 62, tickIn: 392, tickOut: 410, tick5In: 384,
    hourR: 305, hourFont: 72, minLen: 395, hourLen: 225, hs: 548, fiveR: 366, sliceR: 392, zoneR: 380, labR: 205, pillX: 175 },
  rings: { face: 490, disc: 335, band: 345, minNumR: 430, minFont: 30, badgeFont: 56, badgeH: 504, badgeV: 494, badgeW: 90, badgeHt: 74, tickIn: 345, tickOut: 368, tick5In: 345,
    hourR: 262, hourFont: 66, minLen: 402, hourLen: 190, hs: 574, fiveR: 380, sliceR: 400, zoneR: 335, labR: 150, pillX: 140 },
};
const HS = { classic: 548, rings: 574 }, HS_H = { classic: 722, rings: 746 };      // half view size without / with drag handles
const HR = { classic: { h: 576, m: 668 }, rings: { h: 599, m: 691 } };           // handle orbit radii (hour inner, minute outer)
const KNOB = 44, KHIT = 46;               // base knob / hit radii (viewBox units)
const MIN_KNOB_PX = 30, MIN_HIT_PX = 44;      // on-screen minimums (CSS px, diameters)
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
    lower += `<circle class="face" r="${g.face}"/>`;
    for (let i = 0; i < 4; i++) lower += `<path class="qw" fill="${QCOL[i]}" d="${sector(0, g.face - 4, i * 90, (i + 1) * 90)}"/>`;
    upper += `<circle class="rim" r="${g.face}"/><circle class="mring" r="412"/>`;
  } else {
    lower += `<circle class="face band" r="${g.face}"/>`;
    for (let i = 0; i < 4; i++) lower += `<path class="qw" fill="${QCOL[i]}" d="${sector(g.band, g.face - 3, i * 90, (i + 1) * 90)}"/>`;
    lower += `<circle class="disc" r="${g.disc}"/>`;
    upper += `<circle class="rim rim-r" r="${g.face}"/><circle class="mring" r="${g.band}"/>`;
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
const handSvg = (cls, color, outline, w, extra = '') =>
  `<g class="hand ${cls} ${extra}"><line class="halo" x1="0" y1="40" x2="0" y2="-200" stroke-width="${w + 34}"/><line class="grab" x1="0" y1="30" x2="0" y2="-200"/>` +
  `<line class="ho" x1="0" y1="${w * 1.6}" x2="0" y2="-200" stroke="${outline}" stroke-width="${w + 10}"/><line class="hb" x1="0" y1="${w * 1.6}" x2="0" y2="-200" stroke="${color}" stroke-width="${w}"/></g>`;

export function createClock(container, options = {}) {
  const opts = Object.assign({ view: 'classic', snap: 1, interactive: true, ariaLabel: 'Clock' }, options);
  const listeners = { change: [], settle: [] };
  const emit = (ev, d) => listeners[ev].slice().forEach((fn) => fn(d));
  let total = 0, shown = 0, snap = opts.snap, interactive = opts.interactive, locked = { hour: false, minute: false };
  let curHs = 548, view = opts.view, mix = view === 'rings' ? 1 : 0, mixAnim = null, glide = null, ghost = null, settleTimer = null, drag = null, tap = null;
  let helpers = { quarters: true, halves: true, slice: true, hourZone: true, fives: false, minuteNumbers: 'all', hourNumbers: 'all', handles: true };
  let hmix = 1, hAnim = null, svgW = 0, grow = 0, hitR = KHIT, labelsQ = ['quarter past', 'half past', 'quarter to', "o'clock"];
  const C = buildView('classic'), R = buildView('rings');
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'clock-svg'); svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', opts.ariaLabel);
  svg.innerHTML = `<g class="root" transform="translate(500 500)">` +
    C.lower + R.lower + C.halves + R.halves + `<path class="slice"/><path class="zone"/>` + C.labs + R.labs + C.upper + R.upper + C.fives + R.fives + C.hours + R.hours + C.nums + R.nums +
    handSvg('ghost ghost-h', CORAL, CORAL, 30) + handSvg('ghost ghost-m', BLUE, BLUE, 20) +
    handSvg('hour-hand', CORAL, '#B8383D', 30) + handSvg('minute-hand', BLUE, '#1B47B8', 20, 'wiggle') +
    `<circle class="cap" r="28"/><circle class="capdot" r="9"/>` +
    `<g class="hlines"><g class="hl hl-h"><line/></g><g class="hl hl-m"><line/></g></g>` +
    `<g class="qchip"><rect rx="8"/><text dy=".36em"></text></g>` +
    ['h', 'm'].map((k) => `<g class="hk hk-${k}" data-hand="${k === 'h' ? 'hour' : 'minute'}"><g class="hknob ${k === 'm' ? 'wiggle' : ''}"><circle class="hgrab" r="${KHIT}"/><circle class="hdot" r="${KNOB}"/>` +
      `<g class="grip"><circle cx="-16" r="5"/><circle cx="0" r="5"/><circle cx="16" r="5"/></g></g></g>`).join('') + `</g>`;
  container.appendChild(svg);
  const $ = (s) => svg.querySelector(s);
  const hourHand = $('.hour-hand'), minHand = $('.minute-hand'), gh = $('.ghost-h'), gm = $('.ghost-m');
  const slice = $('.slice'), zone = $('.zone');
  const hlH = $('.hl-h'), hlM = $('.hl-m'), hkH = $('.hk-h'), hkM = $('.hk-m'), chip = $('.qchip');
  svg.dataset.view = view;
  const measure = () => { const w = svg.getBoundingClientRect().width; if (Math.abs(w - svgW) > 0.5) { svgW = w; renderGeom(); } };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
  if (ro) ro.observe(svg); else window.addEventListener('resize', measure);
  setTimeout(() => { minHand.classList.remove('wiggle'); hkM.querySelector('.hknob').classList.remove('wiggle'); }, 4500);

  function setHandLen(el, len) { el.querySelectorAll('line').forEach((l) => { if (!l.classList.contains('hb') || true) l.setAttribute('y2', -len); }); }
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
    renderChip(m);
    const sr = lerp(G.classic.sliceR, G.rings.sliceR, mix);
    slice.setAttribute('d', m < 0.05 ? '' : sector(0, sr, 0, Math.min(359.9, m * 6)));
    const H = Math.floor(h), zr = lerp(G.classic.zoneR, G.rings.zoneR, mix);
    zone.setAttribute('d', sector(30, zr, H * 30, H * 30 + 30));
    const hn = H === 0 ? 12 : H;
    svg.querySelectorAll('.hn').forEach((e) => e.classList.toggle('zone-on', +e.dataset.hr === hn));
    const t = Math.round(total);
    svg.setAttribute('aria-label', `${opts.ariaLabel}: ${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')}`);
  }
  function renderChip(m) {
    const k = Math.round(m / 15) % 4, idx = k === 0 ? 3 : k - 1, dist = Math.abs(((m - k * 15 + 30) % 60 + 60) % 60 - 30), txt = labelsQ[idx] || '';
    const fs = Math.round(curHs * 0.065), w = txt.length * fs * 0.62 + fs, hgt = fs * 1.7;
    const x = curHs - 12 - w / 2, y = -(curHs - 12 - hgt / 2);
    chip.setAttribute('transform', `translate(${f(x)} ${f(y)})`); chip.dataset.q = idx; chip.style.opacity = dist < 0.5 ? 1 : 0.55;
    const r = chip.firstChild, tx = chip.lastChild; tx.textContent = txt; tx.setAttribute('font-size', fs);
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
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { hmix = target; renderGeom(); return; }
    const from = hmix, t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / 300); hmix = lerp(from, target, k); renderGeom(); hAnim = k < 1 ? requestAnimationFrame(step) : null; };
    hAnim = requestAnimationFrame(step);
  }
  // ---------- time changes
  function setTotal(t, source, silent) {
    t = mod(Math.round(t), 1440);
    const changed = t !== total; total = t; shown = t; renderTime();
    if (changed && !silent) emit('change', { total, source });
    return changed;
  }
  function settleLater(source) { clearTimeout(settleTimer); settleTimer = setTimeout(() => emit('settle', { total, source }), 700); }
  function stopGlide() { if (glide) { cancelAnimationFrame(glide); glide = null; } }
  function glideTo(target, source, ms = 500, afterDone) {
    stopGlide();
    const from = shown; let delta = mod(target - mod(from, 1440) + 720, 1440) - 720; if (delta === -720) delta = 720;
    total = mod(Math.round(target), 1440);
    if (Math.abs(delta) < 0.01) { shown = total; renderTime(); afterDone && afterDone(); return; }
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
  function dragTo(ev) {
    const a = angleOf(svgPoint(ev));
    if (drag.type === 'minute') {
      const step = Math.max(1, Math.min(snap, 30));
      let pm = Math.round(a / 6 / step) * step; pm = mod(pm, 60);
      const cur = mod(total, 60); const delta = mod(pm - cur + 30, 60) - 30;
      if (delta !== 0) setTotal(total + delta, 'drag');
    } else {
      const step = Math.max(1, snap);
      let tgt = mod(Math.round(a / 0.5 / step) * step, 720);
      const cur = mod(total, 720); const delta = mod(tgt - cur + 360, 720) - 360;
      if (delta !== 0) setTotal(total + delta, 'drag');
    }
  }
  function beginKnob(knob, ev) {
    stopGlide(); shown = total; clearTimeout(settleTimer);
    drag = { type: knob.dataset.hand, id: ev.pointerId };
    try { svg.setPointerCapture(ev.pointerId); } catch (e) {}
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
      drag = { type: hand.classList.contains('minute-hand') ? 'minute' : 'hour', id: ev.pointerId };
      try { svg.setPointerCapture(ev.pointerId); } catch (e) {}
      minHand.classList.remove('wiggle'); ev.preventDefault(); return;
    }
    const mn = t.closest && t.closest('[data-min]'), hr = t.closest && t.closest('[data-hr]');
    if (mn || hr) tap = { x: ev.clientX, y: ev.clientY, min: mn ? +mn.dataset.min : null, hr: hr ? +hr.dataset.hr : null };
  });
  svg.addEventListener('pointermove', (ev) => { if (drag && ev.pointerId === drag.id) dragTo(ev); });
  const end = (ev) => {
    if (drag && ev.pointerId === drag.id) { drag = null; try { svg.releasePointerCapture(ev.pointerId); } catch (e) {} emit('settle', { total, source: 'drag' }); return; }
    if (tap && ev.type === 'pointerup' && Math.hypot(ev.clientX - tap.x, ev.clientY - tap.y) < 10) {
      const tp = tap; tap = null;
      if (tp.min !== null && !locked.minute) {
        const cur = mod(total, 60); const delta = mod(tp.min - cur + 30, 60) - 30;
        glideTo(total + delta, 'tap', 450, () => emit('settle', { total, source: 'tap' })); emit('change', { total: mod(total, 1440), source: 'tap' });
      } else if (tp.hr !== null && !locked.hour) {
        const tgt = (tp.hr % 12) * 60 + mod(total, 60) * 0; // hour number: jump hour, keep am/pm, minutes kept
        const base = total >= 720 ? 720 : 0; const t2 = base + (tp.hr % 12) * 60 + (total % 60);
        const delta = mod(t2 - total + 720, 1440) - 720;
        glideTo(total + delta, 'tap', 450, () => emit('settle', { total, source: 'tap' })); emit('change', { total, source: 'tap' });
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
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { mix = target; renderGeom(); return; }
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
    destroy() { if (ro) ro.disconnect(); else window.removeEventListener('resize', measure); stopGlide(); if (hAnim) cancelAnimationFrame(hAnim); if (mixAnim) cancelAnimationFrame(mixAnim); clearTimeout(settleTimer); svg.remove(); listeners.change = []; listeners.settle = []; },
  };
  api.setLabels({ quarters: ['quarter past', 'half past', 'quarter to', "o'clock"], past: 'PAST', to: 'TO' });
  applyHelpers(); hmix = helpers.handles && interactive ? 1 : 0; applyState(); renderGeom(); renderGhost();
  return api;
}
export default createClock;
