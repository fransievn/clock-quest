/* a11yui.js - the three "easier" switches, used by the Grown-ups settings and by Play's settings panel.
 *   a11ySwitches() -> element   the Look picker (four round swatch buttons: Islands / Hero Kingdom / Princess Garden / Star Rockets, aria-pressed) above three switch buttons: Easy-reading letters (easyRead), Colour-blind safe colours (cbSafe), Less movement (lessMotion).
 *   They call settings.set(); main.js turns the settings into the classes easy-read / cb-safe / less-motion on <html>.
 *   Only one copy is on screen at a time; the buttons repaint themselves after a click.
 * Strings are en + af, registered here.
 */
import { settings, look } from './main.js';
import { LOOKS } from './themes.js';
import { customPanel, hasPics } from './custompics.js';
import { addStrings, applyDom } from './i18n.js';

addStrings({
  'look.title': { en: 'Look', af: 'Voorkoms' },
  'look.islands': { en: 'Islands', af: 'Eilande' },
  'look.heroes': { en: 'Hero Kingdom', af: 'Heldekoninkryk' },
  'look.princess': { en: 'Princess Garden', af: 'Prinsestuin' },
  'look.space': { en: 'Star Rockets', af: 'Sterrevuurpyle' },
  'a11y.title': { en: 'Easier reading, colours and movement', af: 'Makliker lees, kleure en beweging' },
  'a11y.easy': { en: 'Easy-reading letters', af: 'Maklike leesletters' },
  'a11y.easy.d': { en: 'Wider, clearer letters.', af: 'Wyer, duideliker letters.' },
  'a11y.cb': { en: 'Colour-blind safe colours', af: 'Kleurblind-veilige kleure' },
  'a11y.cb.d': { en: 'Other colours, and a pattern on each quarter.', af: 'Ander kleure, en \'n patroon op elke kwart.' },
  'a11y.motion': { en: 'Less movement', af: 'Minder beweging' },
  'a11y.motion.d': { en: 'No confetti or twinkling. Hands jump, they do not glide.', af: 'Geen konfetti of tinteling nie. Wysers spring, hulle gly nie.' },
});
const ITEMS = [['easyRead', 'a11y.easy'], ['cbSafe', 'a11y.cb'], ['lessMotion', 'a11y.motion']];
function lookPicker(grownup) {
  const box = document.createElement('div'); box.className = 'look-pick'; box.setAttribute('role', 'group'); box.dataset.i18nAria = 'look.title';
  box.innerHTML = `<span class="ctl-l look-t" data-i18n="look.title"></span><div class="look-row">` + LOOKS.map((l) => `<button type="button" class="look-b" data-id="${l.id}" aria-pressed="false"><i class="look-sw" style="background:linear-gradient(160deg,${l.sw[0]} 0 40%,${l.sw[1]} 40% 70%,${l.sw[2]} 70%)" aria-hidden="true"></i><span class="look-n" data-i18n="${l.key}"></span></button>`).join('') + '</div>' +
    (grownup ? '<button type="button" class="btn look-change" aria-expanded="false" data-i18n="cust.change"></button>' : '');
  let panel = null;
  const showPanel = (on) => { const b = box.querySelector('.look-change'); if (!b) return; b.setAttribute('aria-expanded', on); if (on && !panel) { panel = customPanel(); box.appendChild(panel); applyDom(panel); } if (panel) panel.hidden = !on; };
  const paint = () => {
    const cur = look.get(), has = hasPics();
    box.querySelectorAll('.look-b').forEach((b) => { const on = b.dataset.id === cur; b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); if (b.dataset.id === 'custom') b.disabled = !grownup && !has && !on; });
  };
  box.querySelectorAll('.look-b').forEach((b) => b.addEventListener('click', () => { look.set(b.dataset.id); if (b.dataset.id === 'custom') showPanel(true); }));
  const ch = box.querySelector('.look-change'); if (ch) ch.addEventListener('click', () => showPanel(ch.getAttribute('aria-expanded') !== 'true'));
  const off = settings.on((k) => { if (!box.isConnected) { off(); return; } if (k === 'look') paint(); });
  const onPics = () => { if (!box.isConnected) { document.removeEventListener('clockquest:pics', onPics); return; } paint(); };
  document.addEventListener('clockquest:pics', onPics);
  paint(); return box;
}
export function a11ySwitches({ grownup = false } = {}) {
  const wrap = document.createElement('div'); wrap.className = 'f2-a11y'; wrap.appendChild(lookPicker(grownup));
  const box = document.createElement('div'); box.className = 'f2-switches'; box.setAttribute('role', 'group'); box.dataset.i18nAria = 'a11y.title';
  box.innerHTML = ITEMS.map(([k, key]) => `<button type="button" class="f2-sw" role="switch" data-k="${k}"><span class="f2-sw-t"><b data-i18n="${key}"></b><small data-i18n="${key}.d"></small></span><i class="f2-sw-k" aria-hidden="true"></i></button>`).join('');
  const paint = () => box.querySelectorAll('.f2-sw').forEach((b) => { const on = !!settings.get(b.dataset.k); b.setAttribute('aria-checked', on); b.classList.toggle('on', on); });
  box.querySelectorAll('.f2-sw').forEach((b) => b.addEventListener('click', () => { settings.set(b.dataset.k, !settings.get(b.dataset.k)); paint(); }));
  paint(); wrap.appendChild(box); return wrap;
}
