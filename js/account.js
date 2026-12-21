/* account.js - the "Account" tab of the Grown-ups corner (parent.js adds it only when js/cloud-config.js has a url and key).
 *   accountEnabled() -> bool        false = the tab is not shown at all
 *   accountTab(body)                draws the tab into body (parent.js gives every tab a fresh body element)
 * Signed out: what an account is for, email, "Send me a sign-in code", the 6-digit code (or the link in the e-mail), clear messages.
 * Signed in: the email, sync status + "Sync now", the children in the account, Sign out (keep / remove the children on this device),
 * Delete my account (hold 3 seconds), Privacy (a short plain notice; the contact line comes from CLOUD.contact and is hidden when empty).
 * First sign-in on a device: a confirm screen lists the children found on this device, each with a tick box, before anything is uploaded.
 * Children never get here: the Grown-ups corner is behind its hold-2-seconds gate. All text from the cloud is shown through esc().
 */
import { profiles, holdButton } from './main.js';
import { t, addStrings, applyDom } from './i18n.js';
import { avatarSvg } from './profiles.js';
import { CLOUD } from './cloud-config.js';
import * as cloud from './cloud.js';
import * as sync from './sync.js';

addStrings({
  'p.tab.account': { en: 'Account', af: 'Rekening' },
  'acc.intro': { en: "Keep your children's progress and rewards safe and use them on any device.", af: 'Hou jou kinders se vordering en belonings veilig en gebruik dit op enige toestel.' },
  'acc.optional': { en: 'This is optional. Clock Quest works fine without an account.', af: 'Dit is opsioneel. Klok-Avontuur werk goed sonder \'n rekening.' },
  'acc.email': { en: 'Your email address', af: 'Jou e-posadres' },
  'acc.send': { en: 'Send me a sign-in code', af: 'Stuur vir my \'n aanmeldkode' },
  'acc.sending': { en: 'Sending...', af: 'Stuur tans...' },
  'acc.sent': { en: 'We sent a code to {email}. Type the 6 digits here, or tap the link in the email.', af: 'Ons het \'n kode na {email} gestuur. Tik die 6 syfers hier, of tik die skakel in die e-pos.' },
  'acc.code': { en: '6-digit code', af: '6-syfer-kode' },
  'acc.signin': { en: 'Sign in', af: 'Meld aan' },
  'acc.checking': { en: 'Checking...', af: 'Kontroleer tans...' },
  'acc.resend': { en: 'Send again', af: 'Stuur weer' },
  'acc.resend.in': { en: 'Send again in {n} s', af: 'Stuur weer oor {n} s' },
  'acc.change': { en: 'Use a different email', af: 'Gebruik \'n ander e-pos' },
  'acc.err.email': { en: 'Please check the email address.', af: 'Kontroleer asseblief die e-posadres.' },
  'acc.err.code': { en: 'That code did not work. It may be wrong or too old. Check it, or send a new one.', af: 'Daardie kode het nie gewerk nie. Dit kan verkeerd of te oud wees. Kontroleer dit, of stuur \'n nuwe een.' },
  'acc.err.rate': { en: 'Too many tries. Please wait a few minutes and try again.', af: 'Te veel pogings. Wag asseblief \'n paar minute en probeer weer.' },
  'acc.err.offline': { en: 'There is no internet right now. Please try again when you are online.', af: 'Daar is nou geen internet nie. Probeer asseblief weer wanneer jy aanlyn is.' },
  'acc.err.server': { en: 'Something went wrong. Please try again later.', af: 'Iets het skeefgeloop. Probeer asseblief later weer.' },
  'acc.err.link': { en: 'That sign-in link did not work or has expired. Please send yourself a new code.', af: 'Daardie aanmeldskakel het nie gewerk nie of het verval. Stuur asseblief vir jouself \'n nuwe kode.' },
  'acc.err.ended': { en: 'You were signed out. Please sign in again.', af: 'Jy is afgemeld. Meld asseblief weer aan.' },
  'acc.as': { en: 'Signed in as {email}', af: 'Aangemeld as {email}' },
  'acc.st.syncing': { en: 'Syncing...', af: 'Sinkroniseer tans...' },
  'acc.st.synced': { en: 'Saved to your account at {time}', af: 'In jou rekening bewaar om {time}' },
  'acc.st.offline': { en: 'Offline. Everything is safe on this device and will sync when the internet is back.', af: 'Aflyn. Alles is veilig op hierdie toestel en sal sinkroniseer wanneer die internet terug is.' },
  'acc.st.error': { en: 'Could not sync just now. We will try again.', af: 'Kon nou nie sinkroniseer nie. Ons sal weer probeer.' },
  'acc.sync': { en: 'Sync now', af: 'Sinkroniseer nou' },
  'acc.kids': { en: 'Children in your account', af: 'Kinders in jou rekening' },
  'acc.kids.none': { en: 'No children in your account yet.', af: 'Nog geen kinders in jou rekening nie.' },
  'acc.kid.here': { en: 'On this device', af: 'Op hierdie toestel' },
  'acc.kid.add': { en: 'Add to this device', af: 'Voeg by hierdie toestel' },
  'acc.kid.up': { en: 'Add to account', af: 'Voeg by rekening' },
  'acc.signout': { en: 'Sign out', af: 'Meld af' },
  'acc.so.q': { en: 'Sign out on this device. What should happen to the children here?', af: 'Meld af op hierdie toestel. Wat moet met die kinders hier gebeur?' },
  'acc.so.keep': { en: 'Keep them on this device', af: 'Hou hulle op hierdie toestel' },
  'acc.so.remove': { en: 'Remove them from this device', af: 'Verwyder hulle van hierdie toestel' },
  'acc.so.note': { en: 'Nothing is deleted from your account.', af: 'Niks word uit jou rekening geskrap nie.' },
  'acc.cancel': { en: 'Cancel', af: 'Kanselleer' },
  'acc.del': { en: 'Delete my account and all its data', af: 'Skrap my rekening en al sy data' },
  'acc.del.q': { en: "This deletes your account and every child's saved progress online, for good. The children on this device stay on this device.", af: 'Dit skrap jou rekening en elke kind se bewaarde vordering aanlyn vir altyd. Die kinders op hierdie toestel bly op hierdie toestel.' },
  'acc.del.hold': { en: 'Hold for 3 seconds to delete', af: 'Hou 3 sekondes vas om te skrap' },
  'acc.del.done': { en: 'Your account was deleted. The children on this device were kept.', af: 'Jou rekening is geskrap. Die kinders op hierdie toestel is behou.' },
  'acc.privacy': { en: 'Privacy', af: 'Privaatheid' },
  'acc.priv.1': { en: 'What is kept: your email address and, for each child, a first name or nickname, a picture choice, progress and rewards. Photos you add to the "My own" look are never uploaded.', af: 'Wat bewaar word: jou e-posadres en, vir elke kind, \'n voornaam of bynaam, \'n prentjiekeuse, vordering en belonings. Foto\'s wat jy by die "My eie"-voorkoms voeg, word nooit opgelaai nie.' },
  'acc.priv.2': { en: 'Where: in a secure online database run by Supabase.', af: 'Waar: in \'n veilige aanlyn-databasis wat deur Supabase bedryf word.' },
  'acc.priv.3': { en: 'Why: only to keep progress safe and to show it on your other devices. Nothing is sold, shared for ads or used to track anyone.', af: 'Hoekom: net om vordering veilig te hou en op jou ander toestelle te wys. Niks word verkoop, vir advertensies gedeel of gebruik om iemand na te spoor nie.' },
  'acc.priv.4': { en: 'Deleting: you can delete your account and all its data at any time on the Account page.', af: 'Skrap: jy kan jou rekening en al sy data enige tyd op die Rekening-bladsy skrap.' },
  'acc.priv.5': { en: 'Please use a first name or nickname for each child, never a full name.', af: 'Gebruik asseblief vir elke kind \'n voornaam of bynaam, nooit \'n volle naam nie.' },
  'acc.priv.contact': { en: 'Questions? Contact: {contact}', af: 'Vrae? Kontak: {contact}' },
  'acc.back': { en: 'Back', af: 'Terug' },
  'acc.up.title': { en: 'Add these children to your account?', af: 'Voeg hierdie kinders by jou rekening?' },
  'acc.up.d': { en: 'These children are on this device. Only tick the ones you want in your account. Their progress will be saved online.', af: 'Hierdie kinders is op hierdie toestel. Merk net dié wat jy in jou rekening wil hê. Hulle vordering sal aanlyn bewaar word.' },
  'acc.up.go': { en: 'Add to my account', af: 'Voeg by my rekening' },
  'acc.up.skip': { en: 'Not now', af: 'Nie nou nie' },
  'acc.pending': { en: 'Choose which children to add to your account.', af: 'Kies watter kinders by jou rekening gevoeg moet word.' },
  'acc.over': { en: 'Your account has more children than fit on this device (up to {n}). The others stay safe in your account.', af: 'Jou rekening het meer kinders as wat op hierdie toestel pas (tot {n}). Die res bly veilig in jou rekening.' },
  'acc.tick': { en: 'Progress is saved to your account', af: 'Vordering word in jou rekening bewaar' },
});

const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const accountEnabled = () => cloud.enabled();
const ERR = { offline: 'acc.err.offline', rate: 'acc.err.rate', bad: 'acc.err.email', auth: 'acc.err.code', server: 'acc.err.server' };
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/;

export function accountTab(body) {
  let step = 'email', email = '', msg = null, busy = '', view = 'main', ask = '', resendAt = 0, tick = 0, confirmTicks = null;
  const notice = cloud.takeNotice(); if (notice) msg = { key: notice === 'ended' ? 'acc.err.ended' : 'acc.err.link', err: true };
  const alive = () => body.isConnected;
  const stop = () => { clearInterval(tick); tick = 0; };
  const offS = sync.on(() => { if (!alive()) { offS(); offC(); stop(); return; } if (cloud.session() && view === 'main') draw(); });
  const offC = cloud.onSession(() => { if (!alive()) { offS(); offC(); stop(); return; } step = 'email'; ask = ''; draw(); });

  const msgHtml = () => (msg ? `<p class="acc-msg ${msg.err ? 'err' : ''}" role="status">${esc(t(msg.key, msg.vars))}</p>` : '<p class="acc-msg" role="status"></p>');
  const privacy = () => {
    body.innerHTML = `<div class="acc"><h3>${esc(t('acc.privacy'))}</h3><ul class="plist acc-priv">${[1, 2, 3, 4, 5].map((i) => `<li>${esc(t('acc.priv.' + i))}</li>`).join('')}${CLOUD.contact ? `<li>${esc(t('acc.priv.contact', { contact: CLOUD.contact }))}</li>` : ''}</ul>
      <button type="button" class="btn acc-back">${esc(t('acc.back'))}</button></div>`;
    body.querySelector('.acc-back').addEventListener('click', () => { view = 'main'; draw(); });
    applyDom(body);
  };
  function statusText(st) { return (st.state === 'syncing' ? t('acc.st.syncing') : st.state === 'synced' ? t('acc.st.synced', { time: new Date(st.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }) : st.state === 'offline' ? t('acc.st.offline') : st.state === 'error' ? t('acc.st.error') : ''); }

  function signedOut() {
    const f = step === 'email'
      ? `<form class="acc-form acc-f1"><label for="acc-email">${esc(t('acc.email'))}</label><input id="acc-email" class="acc-in" type="email" autocomplete="email" inputmode="email" maxlength="120" dir="ltr" required value="${esc(email)}"><button class="btn primary acc-go" type="submit" ${busy ? 'disabled' : ''}>${esc(busy === 'send' ? t('acc.sending') : t('acc.send'))}</button></form>`
      : `<p class="acc-sent" role="status">${esc(t('acc.sent', { email }))}</p><form class="acc-form acc-f2"><label for="acc-code">${esc(t('acc.code'))}</label><input id="acc-code" class="acc-in acc-code" type="text" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]*" maxlength="6" dir="ltr" required><button class="btn primary acc-go" type="submit" ${busy ? 'disabled' : ''}>${esc(busy === 'verify' ? t('acc.checking') : t('acc.signin'))}</button></form>
        <div class="acc-row"><button type="button" class="btn acc-resend"></button><button type="button" class="btn acc-other">${esc(t('acc.change'))}</button></div>`;
    body.innerHTML = `<div class="acc"><p>${esc(t('acc.intro'))}</p><p class="acc-opt">${esc(t('acc.optional'))}</p>${f}${msgHtml()}<div class="acc-row"><button type="button" class="btn acc-privacy">${esc(t('acc.privacy'))}</button></div></div>`;
    body.querySelector('.acc-privacy').addEventListener('click', () => { view = 'privacy'; draw(); });
    const f1 = body.querySelector('.acc-f1'), f2 = body.querySelector('.acc-f2');
    if (f1) f1.addEventListener('submit', async (ev) => {
      ev.preventDefault(); const v = f1.querySelector('input').value.trim(); email = v;
      if (!EMAIL.test(v)) { msg = { key: 'acc.err.email', err: true }; draw(); return; }
      busy = 'send'; msg = null; draw();
      const r = await cloud.requestCode(v); busy = '';
      if (!alive()) return;
      if (r.ok) { step = 'code'; resendAt = Date.now() + 60000; msg = null; } else msg = { key: ERR[r.code] || ERR.server, err: true };
      draw();
    });
    if (f2) {
      const inp = f2.querySelector('input'); if (!busy) setTimeout(() => inp.focus(), 0);
      f2.addEventListener('submit', async (ev) => {
        ev.preventDefault(); const code = inp.value.replace(/\s+/g, '');
        if (!/^\d{6}$/.test(code)) { msg = { key: 'acc.err.code', err: true }; draw(); return; }
        busy = 'verify'; msg = null; draw();
        const r = await cloud.verifyCode(email, code); busy = '';
        if (!alive()) return;
        if (r.ok) { msg = null; step = 'email'; return; }      // onSession redraws as signed in
        msg = { key: ERR[r.code] || ERR.server, err: true }; draw();
      });
      const rs = body.querySelector('.acc-resend');
      const paintResend = () => { const left = Math.ceil((resendAt - Date.now()) / 1000); rs.disabled = left > 0 || !!busy; rs.textContent = left > 0 ? t('acc.resend.in', { n: left }) : t('acc.resend'); if (left <= 0 && tick) stop(); };
      stop(); paintResend(); if (resendAt > Date.now()) tick = setInterval(() => { if (!alive()) { stop(); return; } paintResend(); }, 1000);
      rs.addEventListener('click', async () => { rs.disabled = true; const r = await cloud.requestCode(email); if (!alive()) return; resendAt = Date.now() + 60000; msg = r.ok ? null : { key: ERR[r.code] || ERR.server, err: true }; draw(); });
      body.querySelector('.acc-other').addEventListener('click', () => { step = 'email'; msg = null; stop(); draw(); });
    }
  }

  function confirmView(list) {
    if (!confirmTicks) confirmTicks = new Set(list.map((c) => c.id));
    body.innerHTML = `<div class="acc"><h3>${esc(t('acc.up.title'))}</h3><p>${esc(t('acc.up.d'))}</p><ul class="kids acc-pick">${list.map((c) => `<li class="kid card"><label class="acc-chk"><input type="checkbox" value="${esc(c.id)}" ${confirmTicks.has(c.id) ? 'checked' : ''}>${avatarSvg(c.avatar, { cls: 'av-md' })}<b>${esc(profiles.displayName(c.id))}</b></label></li>`).join('')}</ul>
      <div class="acc-row"><button type="button" class="btn primary acc-yes">${esc(t('acc.up.go'))}</button><button type="button" class="btn acc-no">${esc(t('acc.up.skip'))}</button></div></div>`;
    body.querySelectorAll('.acc-pick input').forEach((i) => i.addEventListener('change', () => { i.checked ? confirmTicks.add(i.value) : confirmTicks.delete(i.value); }));
    const done = (ids) => { confirmTicks = null; sync.confirmUpload(ids); draw(); };
    body.querySelector('.acc-yes').addEventListener('click', () => done([...body.querySelectorAll('.acc-pick input:checked')].map((i) => i.value)));
    body.querySelector('.acc-no').addEventListener('click', () => done([]));
  }

  function signedIn(s) {
    const st = sync.status();
    if (st.needsConfirm.length) { confirmView(st.needsConfirm); applyDom(body); return; }
    const remote = sync.remoteChildren(), only = sync.localOnly();
    const kids = remote.map((k, i) => `<li class="kid card">${avatarSvg(k.avatar, { cls: 'av-md' })}<span class="kid-n"><b>${esc(k.name || t('prof.player', { n: i + 1 }))}</b>${k.here ? `<small>${esc(t('acc.kid.here'))}</small>` : ''}</span><span class="kid-a">${k.here ? '' : `<button type="button" class="btn acc-add" data-id="${esc(k.cloudId)}">${esc(t('acc.kid.add'))}</button>`}</span></li>`)
      .concat(only.map((k) => `<li class="kid card">${avatarSvg(k.avatar, { cls: 'av-md' })}<span class="kid-n"><b>${esc(profiles.displayName(k.id))}</b><small>${esc(t('acc.kid.here'))}</small></span><span class="kid-a"><button type="button" class="btn acc-up" data-id="${esc(k.id)}">${esc(t('acc.kid.up'))}</button></span></li>`)).join('');
    const panel = ask === 'out'
      ? `<div class="card acc-ask"><p>${esc(t('acc.so.q'))}</p><p class="acc-opt">${esc(t('acc.so.note'))}</p><div class="acc-row"><button type="button" class="btn primary acc-keep">${esc(t('acc.so.keep'))}</button><button type="button" class="btn acc-rem">${esc(t('acc.so.remove'))}</button><button type="button" class="btn acc-cx">${esc(t('acc.cancel'))}</button></div></div>`
      : ask === 'del'
        ? `<div class="card acc-ask"><p>${esc(t('acc.del.q'))}</p><div class="acc-row"><button type="button" class="btn acc-hold" ${busy ? 'disabled' : ''}><span class="acc-holdbar"></span><span class="acc-holdtxt">${esc(t('acc.del.hold'))}</span></button><button type="button" class="btn acc-cx">${esc(t('acc.cancel'))}</button></div></div>`
        : `<div class="acc-row"><button type="button" class="btn acc-out">${esc(t('acc.signout'))}</button><button type="button" class="btn acc-privacy">${esc(t('acc.privacy'))}</button><button type="button" class="btn acc-del">${esc(t('acc.del'))}</button></div>`;
    body.innerHTML = `<div class="acc"><p class="acc-as">${esc(t('acc.as', { email: s.user.email || '' }))}</p>
      <div class="acc-stat"><span class="acc-st" role="status">${esc(statusText(st))}</span><button type="button" class="btn acc-now" ${st.state === 'syncing' ? 'disabled' : ''}>${esc(t('acc.sync'))}</button></div>
      ${st.overflow ? `<p class="acc-opt">${esc(t('acc.over', { n: profiles.max }))}</p>` : ''}${msgHtml()}
      <h3>${esc(t('acc.kids'))}</h3>${kids ? `<ul class="kids">${kids}</ul>` : `<p class="pnone">${esc(t('acc.kids.none'))}</p>`}${panel}</div>`;
    const q = (x) => body.querySelector(x);
    q('.acc-now').addEventListener('click', () => { msg = null; sync.now(); });
    body.querySelectorAll('.acc-add').forEach((b) => b.addEventListener('click', () => sync.addFromAccount(b.dataset.id)));
    body.querySelectorAll('.acc-up').forEach((b) => b.addEventListener('click', () => sync.uploadLocal(b.dataset.id)));
    const privB = q('.acc-privacy'); if (privB) privB.addEventListener('click', () => { view = 'privacy'; draw(); });
    const o = q('.acc-out'); if (o) o.addEventListener('click', () => { ask = 'out'; draw(); q('.acc-keep') && q('.acc-keep').focus(); });
    const d = q('.acc-del'); if (d) d.addEventListener('click', () => { ask = 'del'; draw(); });
    const cx = q('.acc-cx'); if (cx) cx.addEventListener('click', () => { ask = ''; draw(); });
    const out = async (keep) => { ask = ''; await sync.signOut({ keep }); if (alive()) { step = 'email'; msg = null; draw(); } };
    const kp = q('.acc-keep'); if (kp) kp.addEventListener('click', () => out(true));
    const rm = q('.acc-rem'); if (rm) rm.addEventListener('click', () => out(false));
    const h = q('.acc-hold'); if (h) holdButton(h, 3000, async () => {
      busy = 'del'; const r = await sync.deleteAccount(); busy = ''; ask = '';
      if (!alive()) return;
      msg = r.ok ? { key: 'acc.del.done' } : { key: ERR[r.code] || ERR.server, err: true };
      step = 'email'; draw();
    });
  }

  function draw() {
    if (view === 'privacy') { privacy(); return; }
    const s = cloud.session();
    if (s) signedIn(s); else signedOut();
    applyDom(body);
  }
  draw();
  sync.init();   // after the first draw: init() can report its state at once, and draw() needs msgHtml & co. to exist
}
