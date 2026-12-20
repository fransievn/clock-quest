/* fit.js - labels on tiles, cards, chips and buttons never break inside a word without a hyphen.
 * CSS gives them hyphens:auto (the <html lang> is set per language by i18n.js). This module first shrinks a label's font, one pixel at a time,
 * down to a 12px floor, until no word wraps or overflows; only below the floor do hyphens (and, as a last resort, break-word) take over. */
const BOXES = '.btn, .tile, .card, .chip, .lp-tile, .lp-chip, .f1-day, .qbtn, .lnode, .hbtn, .choice, .f1-choice, .gcard, .mcard, .seg button, .rw-tab, .lc-chip, .f1-opt';
const FLOOR = 12;
const SKIP = 'svg, script, style, input';

function broken(el) {
  if (el.scrollWidth > el.clientWidth + 1) return true;
  const box = el.getBoundingClientRect();
  for (const n of el.childNodes) {
    if (n.nodeType !== 3 || !n.textContent.trim()) continue;
    const re = /\S+/g; let m;
    while ((m = re.exec(n.textContent))) {
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const rs = r.getClientRects();
      if (rs.length > 1 && Math.abs(rs[0].top - rs[rs.length - 1].top) > 3) return true;
      if (rs.length && (rs[0].right > box.right + 1 || rs[0].left < box.left - 1)) return true;
    }
  }
  return false;
}

function fitOne(el) {
  if (el.dataset.fitKey === el.textContent + '|' + Math.round(el.getBoundingClientRect().width)) return;
  el.style.fontSize = '';
  let fs = parseFloat(getComputedStyle(el).fontSize);
  const start = fs;
  while (fs > FLOOR && broken(el)) { fs -= 1; el.style.fontSize = fs + 'px'; }
  if (fs === start) el.style.fontSize = '';
  el.dataset.fitKey = el.textContent + '|' + Math.round(el.getBoundingClientRect().width);
}

function run() {
  const app = document.getElementById('app'); if (!app) return;
  const seen = new Set();
  app.querySelectorAll(BOXES).forEach((box) => {
    const walk = (e) => {
      for (const c of e.children) {
        if (c.matches(SKIP)) continue;
        if ([...c.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { if (!seen.has(c) && getComputedStyle(c).display !== 'inline') { seen.add(c); fitOne(c); } }
        walk(c);
      }
    };
    if ([...box.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && box.children.length === 0 && !seen.has(box)) { seen.add(box); fitOne(box); }
    walk(box);
  });
}

let t = 0;
const later = () => { clearTimeout(t); t = setTimeout(() => requestAnimationFrame(run), 90); };
const app = document.getElementById('app');
if (app) new MutationObserver(later).observe(app, { childList: true, subtree: true, characterData: true });
addEventListener('resize', later); addEventListener('orientationchange', later);
document.fonts && document.fonts.ready.then(later);
later();
