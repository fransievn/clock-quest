/* digital.js - the digital clock display. Independent of any screen.
 *
 * createDigital(containerEl, options) -> digital
 *   options: { mode:'12'|'24', editable:true, snap:1, labels:{hourUp, hourDown, minUp, minDown, am, pm} }
 *   digital.setTime(totalMinutes)        // 0..1439, never emits events
 *   digital.getTime()
 *   digital.setMode('12'|'24')
 *   digital.setEditable(bool)            // shows arrows above/below the digits (and the AM/PM button)
 *   digital.setHidden(bool)              // shows "?? : ??" instead of the time
 *   digital.setSnap(step)                // step used by the minute arrows
 *   digital.setLabels({...})             // aria-labels / AM PM text
 *   digital.on('change'|'settle', fn) -> unsubscribe    fn({total, source:'digital'})
 *      change = every arrow press; settle = 700 ms after the last press
 *   digital.destroy();  digital.el
 * Hours are shown in the hour colour (coral), minutes in the minute colour (blue).
 */
const mod = (a, n) => ((a % n) + n) % n;
export function createDigital(container, options = {}) {
  const opts = Object.assign({ mode: '12', editable: true, snap: 1 }, options);
  let total = 0, mode = opts.mode, editable = opts.editable, hidden = false, snap = opts.snap, timer = null, repeat = null;
  let labels = Object.assign({ hourUp: 'Hour up', hourDown: 'Hour down', minUp: 'Minute up', minDown: 'Minute down', am: 'AM', pm: 'PM', sr: 'Digital clock' }, opts.labels);
  const L = { change: [], settle: [] };
  const el = document.createElement('div'); el.className = 'digital';
  el.setAttribute('role', 'group');
  container.appendChild(el);
  const arrow = (dir, part) => `<button type="button" class="darrow" data-part="${part}" data-dir="${dir}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dir > 0 ? 'M4 16 L12 7 L20 16' : 'M4 8 L12 17 L20 8'}"/></svg></button>`;
  el.innerHTML = `<div class="dcol dh">${arrow(1, 'h')}<div class="ddigits dh-v"></div>${arrow(-1, 'h')}</div><div class="dcolon">:</div>` +
    `<div class="dcol dm">${arrow(1, 'm')}<div class="ddigits dm-v"></div>${arrow(-1, 'm')}</div><button type="button" class="dampm"></button>`;
  const hv = el.querySelector('.dh-v'), mv = el.querySelector('.dm-v'), ap = el.querySelector('.dampm');
  const emit = (ev) => L[ev].slice().forEach((fn) => fn({ total, source: 'digital' }));
  function render() {
    const h24 = Math.floor(total / 60), m = total % 60;
    const h = mode === '24' ? String(h24).padStart(2, '0') : String(h24 % 12 || 12);
    hv.textContent = hidden ? '??' : h; mv.textContent = hidden ? '??' : String(m).padStart(2, '0');
    ap.textContent = h24 < 12 ? labels.am : labels.pm; ap.hidden = mode === '24';
    el.classList.toggle('editable', editable); el.classList.toggle('is-hidden', hidden);
    el.querySelectorAll('.darrow').forEach((b) => { b.hidden = !editable; b.disabled = !editable; });
    ap.disabled = !editable;
    const arrows = { h1: labels.hourUp, 'h-1': labels.hourDown, m1: labels.minUp, 'm-1': labels.minDown };
    el.querySelectorAll('.darrow').forEach((b) => b.setAttribute('aria-label', arrows[b.dataset.part + b.dataset.dir]));
    el.setAttribute('aria-label', labels.sr + (hidden ? '' : ': ' + h + ':' + String(m).padStart(2, '0')));
  }
  function bump(delta) { total = mod(total + delta, 1440); render(); emit('change'); clearTimeout(timer); timer = setTimeout(() => emit('settle'), 700); }
  function press(b) { const p = b.dataset.part, d = +b.dataset.dir; bump(p === 'h' ? 60 * d : Math.max(1, snap) * d); }
  el.addEventListener('click', (ev) => { const b = ev.target.closest('.darrow'); if (b && ev.detail === 0) press(b); });
  el.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('.darrow'); if (!b || !editable) return;
    ev.preventDefault(); press(b);
    // press-and-hold repeats (minutes only)
    if (b.dataset.part === 'm') { repeat = setTimeout(function again() { press(b); repeat = setTimeout(again, 90); }, 450); }
  });
  const stopRepeat = () => { clearTimeout(repeat); repeat = null; };
  window.addEventListener('pointerup', stopRepeat); window.addEventListener('pointercancel', stopRepeat);
  ap.addEventListener('click', () => { if (editable) bump(720); });
  render();
  return {
    el,
    setTime(t) { total = mod(Math.round(t), 1440); render(); },
    getTime: () => total,
    setMode(m) { mode = m; render(); },
    setEditable(b) { editable = !!b; render(); },
    setHidden(b) { hidden = !!b; render(); },
    setSnap(s) { snap = s; },
    setLabels(l) { Object.assign(labels, l); render(); },
    on(ev, fn) { L[ev].push(fn); return () => { L[ev] = L[ev].filter((x) => x !== fn); }; },
    destroy() { clearTimeout(timer); stopRepeat(); window.removeEventListener('pointerup', stopRepeat); window.removeEventListener('pointercancel', stopRepeat); el.remove(); },
  };
}
export default createDigital;
