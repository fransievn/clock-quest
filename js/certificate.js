/* certificate.js - the printable certificate. Registers screen 'certificate'.
 * Unlocked by passing level 8 (Master Tower), see certUnlocked() in cert-lock.js. Offered on the level-8 summary (quest.js) and in
 * Stickers (rewards.js). Locked: Tik and the reason, with a button to the Quest.
 * Unlocked: an A4-landscape paper with Tik, "{name} can tell the time!", the date, the star and sticker counts and a line for a
 * grown-up to sign, plus a name box (only for this printout, not saved) and a Print button (window.print()).
 * Print CSS is in css/f2.css (@media print: A4 landscape, colours kept, only the paper is printed).
 * The paper is sized in container units (cqi), so it looks the same on screen and on paper.
 */
import { registerScreen, go, profiles, makeHeader } from './main.js';
import { certUnlocked } from './cert-lock.js';
import { getStars, hasSticker, STICKERS } from './rewards.js';
import { tikSvg } from './tik.js';
import { t, addStrings, applyDom, onUiLang, getUiLang } from './i18n.js';

addStrings({
  'cert.locked': { en: 'Your certificate is waiting! Pass level 8, Master Tower, in the Quest to win it.', af: 'Jou sertifikaat wag! Slaag vlak 8, Meester-Toring, in die Soektog om dit te wen.' },
  'cert.goquest': { en: 'Go to the Quest', af: 'Gaan na die Soektog' },
  'cert.heading': { en: 'Certificate', af: 'Sertifikaat' },
  'cert.can': { en: '{name} can tell the time!', af: '{name} kan klok lees!' },
  'cert.sub': { en: 'Clock Quest: Master Tower passed', af: 'Klok-Avontuur: Meester-Toring geslaag' },
  'cert.date': { en: 'Date: {date}', af: 'Datum: {date}' },
  'cert.counts': { en: 'Stars: {stars}   Stickers: {stickers}', af: 'Sterre: {stars}   Plakkers: {stickers}' },
  'cert.sign': { en: 'A grown-up signs here', af: '\'n Grootmens teken hier' },
  'cert.print': { en: 'Print', af: 'Druk' },
  'cert.name': { en: 'Name on the certificate', af: 'Naam op die sertifikaat' },
  'cert.name.ph': { en: 'Type your name', af: 'Tik jou naam' },
});
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const star = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 L30 17 L45 18 L33.5 28 L37 43 L24 35 L11 43 L14.5 28 L3 18 L18 17 Z"/></svg>';
function dateText() {
  const lang = getUiLang && getUiLang() || 'en';
  try { return new Date().toLocaleDateString(lang === 'pcm' ? 'en-NG' : lang === 'arz' ? 'ar-EG' : lang, { day: 'numeric', month: 'long', year: 'numeric' }); }
  catch (e) { try { return new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e2) { return new Date().toISOString().slice(0, 10); } }
}

registerScreen('certificate', {
  mount(el) {
    el.appendChild(makeHeader({ titleKey: 'home.certificate' }));
    const main = document.createElement('main'); main.className = 'cert'; el.appendChild(main);
    let name = profiles.active().name;          // only for this printout; empty = shown as "Player n"
    const draw = () => {
      if (!certUnlocked()) {
        main.innerHTML = `<div class="cert-locked card">${tikSvg({ mood: 'think', cls: 'tik-med' })}<p data-i18n="cert.locked"></p><button type="button" class="btn primary cert-go" data-i18n="cert.goquest"></button></div>`;
        main.querySelector('.cert-go').addEventListener('click', () => go('quest'));
        applyDom(main); return;
      }
      const shown = name.trim() || profiles.displayName();
      const stickers = STICKERS.filter((s) => hasSticker(s.id)).length;
      main.innerHTML = `<section class="cert-stage"><article class="cert-paper" aria-label="${esc(t('cert.heading'))}">
          <div class="cp-frame"><div class="cp-corner c1">${star}</div><div class="cp-corner c2">${star}</div><div class="cp-corner c3">${star}</div><div class="cp-corner c4">${star}</div>
          <div class="cp-tik">${tikSvg({ mood: 'wow', cls: 'tik-cert' })}</div>
          <p class="cp-kicker">${esc(t('cert.heading'))}</p>
          <h2 class="cp-name">${esc(t('cert.can', { name: shown }))}</h2>
          <p class="cp-sub">${esc(t('cert.sub'))}</p>
          <p class="cp-counts"><span class="cp-star">${star}</span>${esc(t('cert.counts', { stars: getStars(), stickers }))}</p>
          <div class="cp-foot"><p class="cp-date">${esc(t('cert.date', { date: dateText() }))}</p><p class="cp-sign"><span class="cp-line"></span>${esc(t('cert.sign'))}</p></div></div></article></section>
        <section class="cert-tools"><label class="cert-nm"><span data-i18n="cert.name"></span><input type="text" maxlength="${profiles.nameMax}" autocomplete="off" value="${esc(name)}" placeholder="${esc(t('cert.name.ph'))}"></label><button type="button" class="btn primary cert-print"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/></svg><span data-i18n="cert.print"></span></button></section>`;
      const inp = main.querySelector('.cert-nm input');
      inp.addEventListener('input', () => { name = inp.value; main.querySelector('.cp-name').textContent = t('cert.can', { name: name.trim() || profiles.displayName() }); });
      main.querySelector('.cert-print').addEventListener('click', () => window.print());
      applyDom(main);
    };
    this._off = onUiLang(draw);
    draw();
  },
  unmount() { if (this._off) this._off(); },
});
