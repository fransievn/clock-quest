/* f1util.js - small helpers shared by the round-2 feature-set-F1 screens (lessons, myday, wallclock, howlong).
 * No screen of its own. Exports:
 *   lessMotion()                       true when html.less-motion is set or the OS asks for reduced motion
 *   mod(a, n), rnd, shuffle(arr), pick(arr)
 *   clockLabels(clock)                 puts the quarter / PAST / TO labels of the current language on a clock
 *   wordsHtml(total, style?)           the words for a time, one line per chosen language (main first)
 *   wordsText(total, style?)           plain words, main language
 *   fmt12(total) / fmtDig(total)       "3:05 PM" (or 24 h when the setting is on) / "3:05" without am/pm
 *   sweep(clock, from, to, ms, {onTick, tickEvery}) -> {cancel(), done:Promise}   moves the hands smoothly (jumps when less motion)
 *   skyStops(total) -> [top, bottom]   day/night colours for a small sky behind a clock
 *   sunMoonSvg(total)                  inline SVG sun (day) or moon (night)
 *   iconSvg(name)                      24x24 line icons used by the F1 screens
 */
import { settings, langs, uiLang } from './main.js';
import { voice } from './voice.js';
import { t } from './i18n.js';

export const lessMotion = () => document.documentElement.classList.contains('less-motion') || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
export const mod = (a, n) => ((a % n) + n) % n;
export const rnd = Math.random;
export const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function clockLabels(clock) {
  clock.setLabels({ quarters: [t('clock.q1'), t('clock.q2'), t('clock.q3'), t('clock.q4')], past: t('clock.past'), to: t('clock.to') });
}
export function wordsHtml(total, style) {
  const L = langs(), st = style || settings.get('style');
  return L.map((l) => voice.wordsHtml(l, st, total, { tag: L.length > 1 })).join('');
}
export const wordsText = (total, style) => voice.phraseText(uiLang(), style || settings.get('style'), total);
export function fmtDig(total, force24) {
  const T = mod(Math.round(total), 1440), h = Math.floor(T / 60), m = T % 60;
  return (force24 || settings.get('mode24')) ? String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') : (h % 12 || 12) + ':' + String(m).padStart(2, '0');
}
export function fmt12(total) {
  const T = mod(Math.round(total), 1440);
  return settings.get('mode24') ? fmtDig(T) : fmtDig(T) + ' ' + t(T < 720 ? 'dig.am' : 'dig.pm');
}

// Move the hands from `from` to `to` (absolute minutes; `to` may be beyond 1440) over `ms`. Instant when less motion is on.
export function sweep(clock, from, to, ms, { onTick, tickEvery = 0 } = {}) {
  let raf = 0, cancelled = false, last = Math.floor(from), resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  const finish = () => { raf = 0; resolveDone(); };
  if (lessMotion() || from === to) { clock.setTime(to, { silent: true }); if (onTick) onTick(to, true); finish(); return { cancel() {}, done }; }
  const t0 = performance.now();
  const step = (now) => {
    if (cancelled) return;
    const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, v = from + (to - from) * e;
    clock.setTime(Math.round(v), { silent: true });
    if (onTick) { const fl = Math.floor(v); if (!tickEvery || Math.floor(fl / tickEvery) !== Math.floor(last / tickEvery)) { onTick(v, false); } last = fl; }
    if (k < 1) raf = requestAnimationFrame(step); else { clock.setTime(to, { silent: true }); if (onTick) onTick(to, true); finish(); }
  };
  raf = requestAnimationFrame(step);
  return { cancel() { cancelled = true; if (raf) cancelAnimationFrame(raf); resolveDone(); }, done };
}

const KEY = [[0, '#0B1740', '#25397A'], [5, '#1C2B66', '#6B5A9A'], [6.5, '#F59A7A', '#FFD79A'], [9, '#59B4F5', '#BFE6FF'], [13, '#4AA8F2', '#CDEBFF'], [17, '#6FB1EA', '#FFD9A0'], [19, '#F2755B', '#7A4E9C'], [20.5, '#2A2F78', '#4A3A8A'], [24, '#0B1740', '#25397A']];
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixc = (a, b, k) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
export function skyStops(total) {
  const h = mod(total, 1440) / 60; let i = 0; while (i < KEY.length - 2 && h >= KEY[i + 1][0]) i++;
  const a = KEY[i], b = KEY[i + 1], k = (h - a[0]) / (b[0] - a[0]);
  return [mixc(a[1], b[1], k), mixc(a[2], b[2], k)];
}
export const isDay = (total) => { const h = mod(total, 1440) / 60; return h >= 6.5 && h < 19; };
export function sunMoonSvg(total) {
  return isDay(total)
    ? '<svg viewBox="0 0 24 24" aria-hidden="true" class="f1-sunmoon"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true" class="f1-sunmoon"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M17 4v3M15.5 5.5h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
}

const P = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  speaker: P('<path d="M4 10v4h3.5L12 18V6L7.5 10H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  back: P('<path d="M15 5l-7 7 7 7"/>'),
  next: P('<path d="M9 5l7 7-7 7"/>'),
  gear: P('<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2.2"/><circle cx="9" cy="12" r="2.2"/><circle cx="17" cy="18" r="2.2"/>'),
  check: P('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  play: P('<path d="M8 5l11 7-11 7z"/>'),
  close: P('<path d="M6 6l12 12M18 6L6 18"/>'),
  // My day
  wake: P('<path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0M12 5v3M4.5 9.5l2 2M19.5 9.5l-2 2"/>'),
  breakfast: P('<path d="M4 11h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z"/><path d="M18 12h1.5a2.5 2.5 0 0 1 0 5H17.5M8 3.5c-1 1 1 2 0 3M12 3.5c-1 1 1 2 0 3"/>'),
  school: P('<path d="M3 10l9-5 9 5-9 5z"/><path d="M7 12.5v4.5c0 1.5 2.5 2.5 5 2.5s5-1 5-2.5v-4.5M21 10v6"/>'),
  lunch: P('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3v11"/>'),
  home: P('<path d="M3 11l9-7.5 9 7.5M5.5 9.5V20h13V9.5M10 20v-6h4v6"/>'),
  supper: P('<circle cx="12" cy="13" r="6.5"/><circle cx="12" cy="13" r="3"/><path d="M3 4v6M21 4v6M3 4M12 3.5v0"/>'),
  bath: P('<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2.5 2.5 0 0 1 5 0M7 19.5L6 21M17 19.5l1 1.5"/><circle cx="14.5" cy="7" r="1"/><circle cx="17.5" cy="9" r="1"/>'),
  bed: P('<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-8v6"/><circle cx="6.5" cy="12" r="1.8"/>'),
  mic: P('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
};
export const iconSvg = (name) => ICONS[name] || '';
