/* custompics.js - the grown-up's picture panel for the "My own" look (Grown-ups settings), and the little helpers the Look picker needs.
 *   customPanel() -> element   three slots (Background, Hour hand, Minute hand): a preview, a real file input ("Choose picture", 44 px+) and "Remove".
 *                              Pictures are shrunk and kept on this device only (imgstore.js, IndexedDB, per child). A failure shows one short translated message
 *                              and keeps the previous picture / look.
 *   hasPics() -> bool          true when this child has at least one own picture (used by the Look picker: children can pick "My own" only then)
 *   store key 'customPics' = {bg, hour, min} booleans (per child, saved with the progress; imgstore.js holds the pictures themselves)
 * Fires 'clockquest:pics' on document after every change.
 */
import { store, profiles, look } from './main.js';
import { imgs, SLOTS } from './imgstore.js';
import { addStrings } from './i18n.js';

addStrings({
  'look.custom': { en: 'My own', af: 'My eie' },
  'cust.change': { en: 'Change pictures', af: 'Verander prente' },
  'cust.bg': { en: 'Background', af: 'Agtergrond' },
  'cust.hour': { en: 'Hour hand', af: 'Uurwyser' },
  'cust.min': { en: 'Minute hand', af: 'Minuutwyser' },
  'cust.choose': { en: 'Choose picture', af: 'Kies prent' },
  'cust.remove': { en: 'Remove', af: 'Verwyder' },
  'cust.tip': { en: 'Use a picture that points up, like a sword or an arrow. A see-through background works best.', af: 'Gebruik \'n prent wat boontoe wys, soos \'n swaard of \'n pyl. \'n Deursigtige agtergrond werk die beste.' },
  'cust.err': { en: 'This picture could not be saved. Try a different or smaller picture.', af: 'Hierdie prent kon nie gestoor word nie. Probeer \'n ander of kleiner prent.' },
});
export const hasPics = () => { const f = store.get('customPics', {}) || {}; return !!(f.bg || f.hour || f.min); };
const setFlag = (slot, on) => { const f = Object.assign({}, store.get('customPics', {}), { [slot]: on }); store.set('customPics', f); document.dispatchEvent(new Event('clockquest:pics')); };

export function customPanel() {
  const box = document.createElement('div'); box.className = 'cust-panel';
  box.innerHTML = '<p class="cust-tip" data-i18n="cust.tip"></p><div class="cust-slots">' + SLOTS.map((s) =>
    `<div class="cust-slot" data-slot="${s}"><span class="cust-n" data-i18n="cust.${s}"></span><div class="cust-prev"></div>` +
    `<label class="btn cust-pick"><span data-i18n="cust.choose"></span><input type="file" accept="image/*,.svg,image/svg+xml" class="cust-file"></label>` +
    `<button type="button" class="btn cust-rm" data-i18n="cust.remove"></button></div>`).join('') + '</div><p class="cust-msg" role="status" hidden data-i18n="cust.err"></p>';
  const msg = box.querySelector('.cust-msg');
  const paint = () => {
    const cur = imgs.current(), f = store.get('customPics', {}) || {};
    SLOTS.forEach((s) => {
      const slot = box.querySelector(`[data-slot="${s}"]`), prev = slot.querySelector('.cust-prev'), c = cur[s];
      prev.innerHTML = c ? `<img src="${c.url}" alt="">` : ''; prev.classList.toggle('has', !!c);
      slot.querySelector('.cust-rm').disabled = !c && !f[s];
    });
  };
  SLOTS.forEach((s) => {
    const slot = box.querySelector(`[data-slot="${s}"]`), inp = slot.querySelector('.cust-file');
    inp.addEventListener('change', async () => {
      const file = inp.files && inp.files[0]; inp.value = ''; if (!file) return;
      msg.hidden = true;
      try { await imgs.save(profiles.active().id, s, file); setFlag(s, true); }
      catch (e) { msg.hidden = false; }
      paint();
    });
    slot.querySelector('.cust-rm').addEventListener('click', async () => {
      msg.hidden = true;
      try { await imgs.remove(profiles.active().id, s); } catch (e) { /* keep going: the flag must still clear */ }
      setFlag(s, false); if (!hasPics() && look.get() === 'custom') look.set('default');
      paint();
    });
  });
  const off = imgs.on(() => { if (!box.isConnected) { off(); return; } paint(); });
  paint(); return box;
}
