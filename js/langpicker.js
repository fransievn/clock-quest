/* langpicker.js - the language button (header) and the language picker dialog.
 * API:
 *   langButton() -> <button class="hbtn langbtn">   globe icon + native name of the main language (code only under 900 px;
 *                    "EN+AF" style when a second language is set). Click opens the picker. All buttons update live.
 *   openLangPicker() / closeLangPicker()   the dialog: grid of the 21 languages (native name large, English name small, tick on
 *                    the chosen one) + a "Second language" row (None + the list). Escape / backdrop / Done closes; focus is trapped.
 * Each tile is labelled in its own language (lang + dir attributes). Min tap size 48 px.
 * Uses settings from main.js at call time only (main.js imports this file).
 */
import { LANGS, ORDERED_LANGS, t, onUiLang } from './i18n.js';
import { settings } from './main.js';

const GLOBE = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5z"/></svg>';
const info = (c) => LANGS.find((l) => l.code === c);
const short = (c) => c.toUpperCase();
const htmlLang = (c) => (c === 'zh' ? 'zh-Hans' : c);
let dlg = null, offSet = null, offUi = null, lastFocus = null, onKey = null;

function label(btn) {
  const a = settings.get('lang'), b = settings.get('lang2');
  const nm = info(a).name + (b ? ' + ' + info(b).name : ''), code = short(a) + (b ? '+' + short(b) : '');
  btn.innerHTML = GLOBE + `<span class="lbl lname">${nm}</span><span class="lcode">${code}</span>`;
  btn.setAttribute('aria-label', t('lang.btn') + ': ' + info(a).english + (b ? ' + ' + info(b).english : ''));
  btn.title = t('lang.btn');
}
let wired = false;
function wireOnce() {
  if (wired) return; wired = true;
  const upd = () => document.querySelectorAll('.langbtn').forEach(label);
  settings.on((k) => { if (k === 'lang' || k === 'lang2') upd(); });
  onUiLang(upd);
}
export function langButton() {
  wireOnce();
  const b = document.createElement('button'); b.type = 'button'; b.className = 'hbtn langbtn';
  label(b); b.addEventListener('click', openLangPicker); return b;
}

function draw() {
  const main = settings.get('lang'), second = settings.get('lang2');
  const tileHtml = (l) => `<button type="button" class="lp-tile${l.code === main ? ' on' : ''}${l.main ? '' : ' small'}" role="radio" aria-checked="${l.code === main}" data-code="${l.code}" lang="${htmlLang(l.code)}" dir="${l.dir}"><span class="lp-n">${l.name}</span><span class="lp-e" dir="ltr" lang="en">${l.english}</span>${l.code === main ? '<i class="lp-tick" aria-label="' + t('lang.current') + '">&#10003;</i>' : ''}</button>`;
  dlg.innerHTML = `<div class="lp-head"><h2 id="lp-title">${t('lang.pick.title')}</h2><button type="button" class="hbtn lp-x" aria-label="${t('nav.close')}" title="${t('nav.close')}"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="lp-body">
      <div class="lp-grid" role="radiogroup" aria-label="${t('lang.pick.title')}">${ORDERED_LANGS.filter((l) => l.main).map(tileHtml).join('')}</div>
      <h3 class="lp-sec lp-more">${t('lang.more')}</h3>
      <div class="lp-grid lp-grid-s" role="radiogroup" aria-label="${t('lang.more')}">${ORDERED_LANGS.filter((l) => !l.main).map(tileHtml).join('')}</div>
      <h3 class="lp-sec">${t('lang.second')}</h3><p class="lp-hint">${t('lang.second.hint')}</p>
      <div class="lp-row" role="radiogroup" aria-label="${t('lang.second')}"><button type="button" class="lp-chip${second ? '' : ' on'}" role="radio" aria-checked="${!second}" data-code="">${t('lang.none')}</button>${ORDERED_LANGS.filter((l) => l.code !== main).map((l) => `<button type="button" class="lp-chip${l.code === second ? ' on' : ''}" role="radio" aria-checked="${l.code === second}" data-second="${l.code}" lang="${htmlLang(l.code)}" dir="${l.dir}">${l.name}</button>`).join('')}</div>
    </div>
    <div class="lp-foot"><button type="button" class="btn btn-big lp-done">${t('lang.done')}</button></div>`;
  dlg.querySelector('.lp-x').addEventListener('click', closeLangPicker);
  dlg.querySelector('.lp-done').addEventListener('click', closeLangPicker);
  dlg.querySelectorAll('.lp-tile').forEach((b) => b.addEventListener('click', () => { settings.set('lang', b.dataset.code); }));
  dlg.querySelectorAll('.lp-chip').forEach((b) => b.addEventListener('click', () => { settings.set('lang2', b.dataset.second || ''); }));
}
export function openLangPicker() {
  if (dlg) return;
  lastFocus = document.activeElement;
  const scrim = document.createElement('div'); scrim.className = 'lp-scrim';
  dlg = document.createElement('div'); dlg.className = 'lp'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'lp-title');
  scrim.appendChild(dlg); document.body.appendChild(scrim);
  scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim) closeLangPicker(); });
  draw();
  let focusCode = null;
  const redraw = () => { const a = document.activeElement; focusCode = a && a.closest && dlg.contains(a) ? (a.dataset.code != null ? '[data-code="' + a.dataset.code + '"]' : a.dataset.second ? '[data-second="' + a.dataset.second + '"]' : a.className.includes('lp-done') ? '.lp-done' : null) : null; const body = dlg.querySelector('.lp-body'), st = body ? body.scrollTop : 0; draw(); const nb = dlg.querySelector('.lp-body'); if (nb) nb.scrollTop = st; const f = focusCode && dlg.querySelector(focusCode); if (f) f.focus({ preventScroll: true }); };
  offSet = settings.on((k) => { if (k === 'lang' || k === 'lang2') redraw(); });
  offUi = onUiLang(redraw);
  onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeLangPicker(); return; }
    if (e.key !== 'Tab') return;
    const f = Array.from(dlg.querySelectorAll('button')).filter((x) => !x.disabled && x.offsetParent !== null); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !dlg.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !dlg.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', onKey, true);
  const cur = dlg.querySelector('.lp-tile.on'); (cur || dlg.querySelector('.lp-done')).focus({ preventScroll: true });
}
export function closeLangPicker() {
  if (!dlg) return;
  document.removeEventListener('keydown', onKey, true); if (offSet) offSet(); if (offUi) offUi();
  dlg.parentNode.remove(); dlg = null; offSet = offUi = onKey = null;
  if (lastFocus && lastFocus.isConnected && lastFocus.focus) lastFocus.focus(); lastFocus = null;
}
