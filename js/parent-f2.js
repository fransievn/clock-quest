/* parent-f2.js - two tabs of the Grown-ups corner that belong to feature set F2 (parent.js calls them).
 *   kidsTab(body)     "Children": every child with stars, Rename, Remove (with a confirm). Only here can a child be renamed or removed.
 *   installTab(body)  "Install and share": Install button (when the browser offers one), how-to lines for iPad/iPhone and Android,
 *                     offline status, "Save voices for offline" (downloads the recorded clips of the chosen languages into the cache
 *                     with progress), Share button (navigator.share, else copies the link).
 *   whoLine()         html: "Showing {name}'s progress" (parent.js puts it above the Progress and Mistakes tabs)
 * Privacy: nothing leaves the device. Names are only in this browser's storage.
 */
import { profiles, settings } from './main.js';
import { t, addStrings, applyDom, langInfo } from './i18n.js';
import { avatarSvg } from './profiles.js';
import { pwa } from './pwa.js';
import { sfx } from './sfx.js';
import * as cloud from './cloud.js';

addStrings({
  'p.tab.kids': { en: 'Children', af: 'Kinders' },
  'p.tab.install': { en: 'Install and share', af: 'Installeer en deel' },
  'p.who': { en: 'Showing {name}', af: 'Wys {name}' },
  'kids.intro': { en: 'Each child has their own stars, stickers, scores and times. Settings are shared.', af: 'Elke kind het sy eie sterre, plakkers, punte en tye. Instellings word gedeel.' },
  'kids.stars': { en: 'Stars: {n}', af: 'Sterre: {n}' },
  'kids.rename': { en: 'Change name', af: 'Verander naam' },
  'kids.remove': { en: 'Remove', af: 'Verwyder' },
  'kids.save': { en: 'Save', af: 'Bewaar' },
  'kids.cancel': { en: 'Cancel', af: 'Kanselleer' },
  'kids.confirm': { en: 'Remove {name} and all their stars, stickers and scores? This cannot be undone.', af: 'Verwyder {name} en al sy sterre, plakkers en punte? Dit kan nie ongedaan gemaak word nie.' },
  'kids.yes': { en: 'Yes, remove', af: 'Ja, verwyder' },
  'kids.last': { en: 'The last child cannot be removed.', af: 'Die laaste kind kan nie verwyder word nie.' },
  'kids.playing': { en: 'playing now', af: 'speel nou' },
  'kids.nameLabel': { en: 'New name for {name}', af: 'Nuwe naam vir {name}' },
  'inst.title': { en: 'Put Clock Quest on a tablet or phone', af: 'Sit Klok-Avontuur op \'n tablet of foon' },
  'inst.button': { en: 'Install the app', af: 'Installeer die toep' },
  'inst.done': { en: 'Clock Quest is installed on this device.', af: 'Klok-Avontuur is op hierdie toestel geïnstalleer.' },
  'inst.nobutton': { en: 'This browser has no install button here. Use the steps below.', af: 'Hierdie blaaier het nie hier \'n installeer-knoppie nie. Gebruik die stappe hieronder.' },
  'inst.ios': { en: 'iPad or iPhone: open this page in Safari, tap the Share button, then tap "Add to Home Screen".', af: 'iPad of iPhone: maak hierdie bladsy in Safari oop, tik die Deel-knoppie, en tik dan "Add to Home Screen".' },
  'inst.android': { en: 'Android: in Chrome, tap the menu (three dots), then "Install app" or "Add to Home screen".', af: 'Android: tik in Chrome die kieslys (drie kolletjies), en dan "Install app" of "Add to Home screen".' },
  'inst.desktop': { en: 'Computer: Chrome and Edge show an install icon at the right end of the address bar.', af: 'Rekenaar: Chrome en Edge wys \'n installeer-ikoon aan die regterkant van die adresbalk.' },
  'inst.offline': { en: 'Works without internet', af: 'Werk sonder internet' },
  'inst.off.ready': { en: 'Ready. The app opens even when there is no internet.', af: 'Gereed. Die toep maak oop selfs sonder internet.' },
  'inst.off.registering': { en: 'Getting ready...', af: 'Maak gereed...' },
  'inst.off.off': { en: 'Not switched on in this test version.', af: 'Nie aangeskakel in hierdie toetsweergawe nie.' },
  'inst.off.unsupported': { en: 'This browser cannot keep the app for offline use.', af: 'Hierdie blaaier kan nie die toep vir gebruik sonder internet hou nie.' },
  'inst.off.error': { en: 'Could not get ready for offline use. Try again later.', af: 'Kon nie vir gebruik sonder internet gereedmaak nie. Probeer later weer.' },
  'inst.voices': { en: 'Save voices for offline', af: 'Bewaar stemme vir sonder internet' },
  'inst.voices.d': { en: 'Downloads the recorded voice once, so Tik can talk with no internet. Pick the languages.', af: 'Laai die opgeneemde stem een keer af, sodat Tik sonder internet kan praat. Kies die tale.' },
  'inst.voices.btn': { en: 'Save voices', af: 'Bewaar stemme' },
  'inst.voices.prog': { en: 'Saving {done} of {total}...', af: 'Bewaar {done} van {total}...' },
  'inst.voices.ok': { en: 'All {total} voice clips are saved on this device.', af: 'Al {total} stemsnitte is op hierdie toestel bewaar.' },
  'inst.voices.bad': { en: '{done} saved, {failed} could not be saved. Check the internet and try again.', af: '{done} bewaar, {failed} kon nie bewaar word nie. Kyk na die internet en probeer weer.' },
  'inst.voices.have': { en: '{n} clips are saved already.', af: '{n} snitte is reeds bewaar.' },
  'inst.voices.none': { en: 'Pick at least one language.', af: 'Kies ten minste een taal.' },
  'inst.voices.unsup': { en: 'This browser cannot save files for offline use.', af: 'Hierdie blaaier kan nie lêers vir gebruik sonder internet bewaar nie.' },
  'inst.share': { en: 'Share with a friend', af: 'Deel met \'n vriend' },
  'inst.share.btn': { en: 'Share', af: 'Deel' },
  'inst.share.copy': { en: 'Copy link', af: 'Kopieer skakel' },
  'inst.share.copied': { en: 'Link copied!', af: 'Skakel gekopieer!' },
  'inst.share.text': { en: 'Learn to tell the time with Tik the owl!', af: 'Leer klok lees saam met Tik die uil!' },
  'kids.cloud': { en: 'Also remove from the account on every device', af: 'Verwyder ook uit die rekening op elke toestel' },
  'inst.privacy': { en: 'Nothing is sent anywhere. Names and stars stay on this device.', af: 'Niks word êrens heen gestuur nie. Name en sterre bly op hierdie toestel.' },
});
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const whoLine = () => `<p class="pwho">${avatarSvg(profiles.active().avatar, { cls: 'av-xs' })} <b>${esc(t('p.who', { name: profiles.displayName() }))}</b></p>`;

export function kidsTab(body) {
  let renaming = '', removing = '';
  const draw = () => {
    const list = profiles.list(), act = profiles.active().id;
    body.innerHTML = `<p>${esc(t('kids.intro'))}</p><ul class="kids">` + list.map((p) => {
      const name = profiles.displayName(p.id), stars = (profiles.progressOf(p.id).rewards || {}).stars || 0;
      let right;
      if (renaming === p.id) right = `<form class="kid-edit" data-id="${p.id}"><input type="text" maxlength="${profiles.nameMax}" value="${esc(p.name)}" placeholder="${esc(name)}" aria-label="${esc(t('kids.nameLabel', { name }))}" autocomplete="off"><button class="btn primary" type="submit">${esc(t('kids.save'))}</button><button class="btn k-cancel" type="button">${esc(t('kids.cancel'))}</button></form>`;
      else if (removing === p.id) right = `<div class="kid-confirm"><p>${esc(t('kids.confirm', { name }))}</p>${cloud.session() && profiles.cloudIdOf(p.id) ? `<label class="kid-cloud"><input type="checkbox" class="k-acc"> <span>${esc(t('kids.cloud'))}</span></label>` : ''}<button class="btn k-yes" type="button" data-id="${p.id}">${esc(t('kids.yes'))}</button> <button class="btn k-cancel" type="button">${esc(t('kids.cancel'))}</button></div>`;
      else right = `<button class="btn k-ren" type="button" data-id="${p.id}">${esc(t('kids.rename'))}</button><button class="btn k-rem" type="button" data-id="${p.id}" ${list.length < 2 ? 'disabled' : ''}>${esc(t('kids.remove'))}</button>`;
      return `<li class="kid card ${p.id === act ? 'cur' : ''}">${avatarSvg(p.avatar, { cls: 'av-md' })}<span class="kid-n"><b>${esc(name)}</b><small>${esc(t('kids.stars', { n: stars }))}${p.id === act ? ' &middot; ' + esc(t('kids.playing')) : ''}</small></span><span class="kid-a">${right}</span></li>`;
    }).join('') + `</ul>` + (list.length < 2 ? `<p class="pnone">${esc(t('kids.last'))}</p>` : '');
    body.querySelectorAll('.k-ren').forEach((b) => b.addEventListener('click', () => { renaming = b.dataset.id; removing = ''; draw(); const i = body.querySelector('.kid-edit input'); if (i) { i.focus(); i.select(); } }));
    body.querySelectorAll('.k-rem').forEach((b) => b.addEventListener('click', () => { removing = b.dataset.id; renaming = ''; draw(); const y = body.querySelector('.k-yes'); if (y) y.focus(); }));
    body.querySelectorAll('.k-cancel').forEach((b) => b.addEventListener('click', () => { renaming = removing = ''; draw(); }));
    body.querySelectorAll('.k-yes').forEach((b) => b.addEventListener('click', async () => {
      const id = b.dataset.id, wasActive = id === profiles.active().id, acc = body.querySelector('.k-acc'); renaming = removing = '';
      if (cloud.session() && profiles.cloudIdOf(id)) { const sy = await import('./sync.js'); sy.willRemove(id, !!(acc && acc.checked)); }   // the account is told BEFORE the child goes
      profiles.remove(id); if (wasActive) { /* main.js already made the first child active; stay here and show it */ }
      draw();
    }));
    const f = body.querySelector('.kid-edit');
    if (f) f.addEventListener('submit', (ev) => { ev.preventDefault(); profiles.rename(f.dataset.id, f.querySelector('input').value); renaming = ''; sfx.pop(); draw(); });
    applyDom(body);
  };
  draw();
}

export function installTab(body) {
  const url = location.origin + location.pathname.replace(/index\.html$/, '');
  body.innerHTML = `<h3>${esc(t('inst.title'))}</h3>
    <div class="inst-row"><button type="button" class="btn primary inst-btn">${esc(t('inst.button'))}</button><p class="inst-state" role="status"></p></div>
    <ul class="plist inst-how"><li>${esc(t('inst.ios'))}</li><li>${esc(t('inst.android'))}</li><li>${esc(t('inst.desktop'))}</li></ul>
    <h3>${esc(t('inst.offline'))}</h3><p class="inst-off" role="status"></p>
    <div class="card inst-voices"><b>${esc(t('inst.voices'))}</b><p>${esc(t('inst.voices.d'))}</p>
      <div class="inst-langs">${['en', 'af'].map((c) => `<label class="flag"><input type="checkbox" value="${c}" ${[settings.get('lang'), settings.get('lang2')].includes(c) || (c === 'en' && ![settings.get('lang'), settings.get('lang2')].includes('af')) ? 'checked' : ''}><span lang="${c}">${esc(langInfo(c).name)}</span></label>`).join('')}</div>
      <div class="inst-row"><button type="button" class="btn inst-save">${esc(t('inst.voices.btn'))}</button><progress class="inst-prog" max="1" value="0" hidden></progress></div><p class="inst-msg" role="status"></p></div>
    <h3>${esc(t('inst.share'))}</h3>
    <div class="inst-row"><button type="button" class="btn primary inst-share">${esc(t('inst.share.btn'))}</button><button type="button" class="btn inst-copy">${esc(t('inst.share.copy'))}</button><input class="inst-url" type="text" readonly value="${esc(url)}" aria-label="${esc(t('inst.share'))}" dir="ltr"></div>
    ${cloud.session() ? '' : `<p class="pnone">${esc(t('inst.privacy'))}</p>`}`;
  const q = (s) => body.querySelector(s);
  const paint = () => {
    const btn = q('.inst-btn'), st = q('.inst-state');
    if (!btn) return;
    btn.hidden = !pwa.canInstall();
    st.textContent = pwa.isInstalled() ? t('inst.done') : pwa.canInstall() ? '' : t('inst.nobutton');
    q('.inst-off').textContent = t('inst.off.' + pwa.swState());
  };
  const off = pwa.on(() => { if (body.isConnected) paint(); else off(); });
  q('.inst-btn').addEventListener('click', async () => { await pwa.install(); paint(); });
  paint();
  const count = async () => { const n = await pwa.audioCacheCount(); q('.inst-msg').textContent = n ? t('inst.voices.have', { n }) : ''; };
  count();
  q('.inst-save').addEventListener('click', async () => {
    const codes = [...body.querySelectorAll('.inst-langs input:checked')].map((i) => i.value), msg = q('.inst-msg'), pr = q('.inst-prog'), btn = q('.inst-save');
    if (!window.caches) { msg.textContent = t('inst.voices.unsup'); return; }
    if (!codes.length) { msg.textContent = t('inst.voices.none'); return; }
    btn.disabled = true; pr.hidden = false; pr.value = 0;
    try {
      const r = await pwa.saveVoices(codes, (p) => { pr.max = Math.max(1, p.total); pr.value = p.done + p.failed; msg.textContent = t('inst.voices.prog', { done: p.done + p.failed, total: p.total }); });
      msg.textContent = r.failed ? t('inst.voices.bad', { done: r.done, failed: r.failed }) : t('inst.voices.ok', { total: r.total });
    } catch (e) { msg.textContent = t('inst.voices.bad', { done: 0, failed: '?' }); }
    btn.disabled = false; pr.hidden = true;
  });
  const copy = async () => {
    const u = q('.inst-url'), b = q('.inst-copy');
    try { await navigator.clipboard.writeText(url); } catch (e) { u.select(); try { document.execCommand('copy'); } catch (e2) {} }
    b.textContent = t('inst.share.copied'); setTimeout(() => { b.textContent = t('inst.share.copy'); }, 1600);
  };
  q('.inst-copy').addEventListener('click', copy);
  q('.inst-share').addEventListener('click', async () => {
    if (navigator.share) { try { await navigator.share({ title: t('app.title'), text: t('inst.share.text'), url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    copy();
  });
  applyDom(body);
}
