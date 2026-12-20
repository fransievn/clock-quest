/* profiles.js - several children: the "Who is playing?" screen, the eight avatars, and the chip on Home. Registers screen 'profiles'.
 * Storage and switching live in main.js (`profiles.*`, shape in pstore.js); this file is the picture and the screen.
 *   avatarSvg(id, {cls}) -> svg string (64x64 face on a round pastel background; id is one of profiles.avatars)
 *   mountProfileChip(slotEl) -> unsubscribe     puts the active child's avatar + name in slotEl (a button: opens 'profiles');
 *                                               home.js calls it for `.home-top .pslot`. Refreshes when the child or the language changes.
 * Screen 'profiles': pick a child (that child becomes active and the app goes Home), or add one (name up to 12 characters + one of
 * 8 pictures). Up to 6 children. Renaming and removing are only in the Grown-ups corner (parent-f2.js), behind a confirm.
 * Privacy: names are saved only in this browser (localStorage), never sent anywhere.
 */
import { registerScreen, go, profiles, makeHeader } from './main.js';
import { t, addStrings, applyDom, onUiLang } from './i18n.js';
import { sfx } from './sfx.js';

addStrings({
  'prof.add': { en: 'Add a child', af: 'Voeg \'n kind by' },
  'prof.name': { en: 'Name', af: 'Naam' },
  'prof.name.ph': { en: 'Type a name', af: 'Tik \'n naam' },
  'prof.pick': { en: 'Pick a picture', af: 'Kies \'n prentjie' },
  'prof.save': { en: 'Save and play', af: 'Bewaar en speel' },
  'prof.cancel': { en: 'Cancel', af: 'Kanselleer' },
  'prof.full': { en: 'Up to {n} children can play here.', af: 'Tot {n} kinders kan hier speel.' },
  'prof.grown': { en: 'A grown-up can change a name or remove a child in the Grown-ups corner.', af: '\'n Grootmens kan \'n naam verander of \'n kind verwyder in die Grootmense-hoekie.' },
  'prof.who': { en: 'Tap your picture to play', af: 'Tik op jou prentjie om te speel' },
  'prof.chip': { en: '{name} is playing. Tap to change.', af: '{name} speel. Tik om te verander.' },
  'prof.av.owl': { en: 'Owl', af: 'Uil' }, 'prof.av.cat': { en: 'Cat', af: 'Kat' }, 'prof.av.fox': { en: 'Fox', af: 'Jakkals' }, 'prof.av.bear': { en: 'Bear', af: 'Beer' },
  'prof.av.bunny': { en: 'Bunny', af: 'Haas' }, 'prof.av.frog': { en: 'Frog', af: 'Padda' }, 'prof.av.robot': { en: 'Robot', af: 'Robot' }, 'prof.av.dino': { en: 'Dino', af: 'Dinosourus' },
});

const K = 'stroke="#202D46" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
const eyes = (x1, x2, y, r = 3) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="#202D46"/><circle cx="${x2}" cy="${y}" r="${r}" fill="#202D46"/><circle cx="${x1 + 1}" cy="${y - 1}" r="1" fill="#fff"/><circle cx="${x2 + 1}" cy="${y - 1}" r="1" fill="#fff"/>`;
const AV = {
  owl: ['#CDE8F7', `<path d="M16 20 L14 6 L27 14Z M48 20 L50 6 L37 14Z" fill="#9B5B2A" ${K}/><ellipse cx="32" cy="36" rx="21" ry="20" fill="#B9733A" ${K}/><circle cx="23" cy="31" r="8" fill="#fff" ${K}/><circle cx="41" cy="31" r="8" fill="#fff" ${K}/><circle cx="24" cy="32" r="3.5" fill="#202D46"/><circle cx="40" cy="32" r="3.5" fill="#202D46"/><path d="M28 38 L36 38 L32 45Z" fill="#FFB020" ${K}/>`],
  cat: ['#FFE3B8', `<path d="M13 30 L12 10 L26 19Z M51 30 L52 10 L38 19Z" fill="#F0A04B" ${K}/><circle cx="32" cy="36" r="20" fill="#F0A04B" ${K}/>${eyes(24, 40, 33)}<path d="M29 40 L35 40 L32 43.5Z" fill="#FF8FB8" ${K}/><path d="M32 43.5 q-3 3 -6 1 M32 43.5 q3 3 6 1 M9 38 l9 2 M55 38 l-9 2" fill="none" ${K}/>`],
  fox: ['#D9F0DA', `<path d="M10 12 L26 22 L14 38Z M54 12 L38 22 L50 38Z" fill="#E8742B" ${K}/><path d="M12 28 Q32 18 52 28 Q50 52 32 56 Q14 52 12 28Z" fill="#E8742B" ${K}/><path d="M32 56 Q16 50 17 40 Q28 46 32 40 Q36 46 47 40 Q48 50 32 56Z" fill="#fff" ${K}/>${eyes(24, 40, 34, 2.8)}<circle cx="32" cy="48" r="3" fill="#202D46"/>`],
  bear: ['#FBD9E4', `<circle cx="15" cy="18" r="8" fill="#8A5A34" ${K}/><circle cx="49" cy="18" r="8" fill="#8A5A34" ${K}/><circle cx="32" cy="35" r="21" fill="#A8703F" ${K}/><ellipse cx="32" cy="43" rx="10" ry="8" fill="#F1D3A8" ${K}/>${eyes(23, 41, 30)}<ellipse cx="32" cy="40" rx="3.6" ry="2.8" fill="#202D46"/>`],
  bunny: ['#E7DFFF', `<ellipse cx="23" cy="14" rx="6" ry="14" fill="#fff" ${K}/><ellipse cx="41" cy="14" rx="6" ry="14" fill="#fff" ${K}/><ellipse cx="23" cy="15" rx="2.6" ry="9" fill="#FFB3C8"/><ellipse cx="41" cy="15" rx="2.6" ry="9" fill="#FFB3C8"/><circle cx="32" cy="38" r="19" fill="#fff" ${K}/>${eyes(25, 39, 35)}<path d="M29.5 41 L34.5 41 L32 44Z" fill="#FF8FB8" ${K}/><path d="M32 44 q-3 3 -5 1 M32 44 q3 3 5 1" fill="none" ${K}/>`],
  frog: ['#FFF1B5', `<circle cx="20" cy="22" r="9" fill="#5DBE6A" ${K}/><circle cx="44" cy="22" r="9" fill="#5DBE6A" ${K}/><ellipse cx="32" cy="38" rx="23" ry="18" fill="#5DBE6A" ${K}/><circle cx="20" cy="22" r="5" fill="#fff"/><circle cx="44" cy="22" r="5" fill="#fff"/><circle cx="21" cy="23" r="2.6" fill="#202D46"/><circle cx="43" cy="23" r="2.6" fill="#202D46"/><path d="M18 42 Q32 54 46 42" fill="none" ${K}/><circle cx="28" cy="36" r="1.2" fill="#202D46"/><circle cx="36" cy="36" r="1.2" fill="#202D46"/>`],
  robot: ['#D6E3F5', `<path d="M32 8 V16" ${K} fill="none"/><circle cx="32" cy="7" r="3.5" fill="#B52F45" ${K}/><rect x="11" y="16" width="42" height="36" rx="9" fill="#B8C4D6" ${K}/><rect x="17" y="24" width="12" height="11" rx="3" fill="#FFFAEA" ${K}/><rect x="35" y="24" width="12" height="11" rx="3" fill="#FFFAEA" ${K}/><circle cx="23" cy="30" r="2.6" fill="#1554B5"/><circle cx="41" cy="30" r="2.6" fill="#1554B5"/><path d="M21 44 H43 M26 41 V47 M32 41 V47 M38 41 V47" fill="none" ${K}/>`],
  dino: ['#FFDACF', `<path d="M20 16 L24 8 L28 15 L33 7 L37 15 L42 9 L44 18Z" fill="#E0A23A" ${K}/><path d="M10 40 Q8 18 30 16 Q50 16 52 34 Q54 46 44 52 H20 Q10 52 10 40Z" fill="#6BBF59" ${K}/>${eyes(30, 43, 29, 2.8)}<circle cx="19" cy="42" r="1.8" fill="#202D46"/><circle cx="26" cy="42" r="1.8" fill="#202D46"/><path d="M20 49 Q34 54 48 46" fill="none" ${K}/>`],
};
export function avatarSvg(id, { cls = '' } = {}) {
  const a = AV[id] || AV.owl;
  return `<svg class="av ${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="31" fill="${a[0]}" stroke="#202D46" stroke-width="2"/><clipPath id="avc-${id}"><circle cx="32" cy="32" r="30"/></clipPath><g clip-path="url(#avc-${id})">${a[1]}</g></svg>`;
}
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// the chip on Home
export function mountProfileChip(slot) {
  if (!slot) return () => {};
  const draw = () => {
    const p = profiles.active(), name = profiles.displayName();
    slot.innerHTML = `<button type="button" class="pchip" aria-label="${esc(t('prof.chip', { name }))}" title="${esc(t('prof.chip', { name }))}">${avatarSvg(p.avatar, { cls: 'av-sm' })}<span class="pn">${esc(name)}</span></button>`;
    slot.firstChild.addEventListener('click', () => { sfx.pop(); go('profiles'); });
  };
  draw();
  const offU = onUiLang(draw), offP = profiles.on(draw);
  return () => { offU(); offP(); };
}

// the screen
registerScreen('profiles', {
  mount(el) {
    el.appendChild(makeHeader({ titleKey: 'home.profiles' }));
    const main = document.createElement('main'); main.className = 'profs'; el.appendChild(main);
    let adding = false, chosen = '', typed = '';
    const draw = () => {
      const list = profiles.list(), act = profiles.active().id;
      if (!adding) {
        main.innerHTML = `<p class="plaque prof-sub" data-i18n="prof.who"></p><div class="prof-grid">` +
          list.map((p) => `<button type="button" class="card prof-card ${p.id === act ? 'cur' : ''}" data-id="${p.id}" aria-pressed="${p.id === act}">${avatarSvg(p.avatar, { cls: 'av-lg' })}<span class="pn">${esc(profiles.displayName(p.id))}</span></button>`).join('') +
          (list.length < profiles.max ? `<button type="button" class="card prof-card prof-new" data-new><svg class="av av-lg plus" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="6 7"/><path d="M32 20 V44 M20 32 H44" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg><span class="pn" data-i18n="prof.add"></span></button>` : '') +
          `</div><p class="plaque prof-note">${list.length >= profiles.max ? esc(t('prof.full', { n: profiles.max })) + ' ' : ''}<span data-i18n="prof.grown"></span></p>`;
        main.querySelectorAll('.prof-card[data-id]').forEach((b) => b.addEventListener('click', () => { sfx.sparkle(); profiles.switchTo(b.dataset.id); }));
        const nb = main.querySelector('[data-new]'); if (nb) nb.addEventListener('click', () => { adding = true; chosen = ''; typed = ''; draw(); const i = main.querySelector('.pf-name'); if (i) i.focus(); });
      } else {
        if (!chosen) { const used = new Set(list.map((p) => p.avatar)); chosen = profiles.avatars.find((a) => !used.has(a)) || profiles.avatars[0]; }
        main.innerHTML = `<form class="card prof-form"><label class="pf-l"><span data-i18n="prof.name"></span><input class="pf-name" type="text" maxlength="${profiles.nameMax}" autocomplete="off" autocapitalize="words" spellcheck="false"></label>
          <div class="pf-l"><span data-i18n="prof.pick"></span><div class="pf-av" role="radiogroup" aria-label="${esc(t('prof.pick'))}">${profiles.avatars.map((a) => `<button type="button" class="pf-a ${a === chosen ? 'on' : ''}" role="radio" aria-checked="${a === chosen}" data-a="${a}" aria-label="${esc(t('prof.av.' + a))}">${avatarSvg(a)}</button>`).join('')}</div></div>
          <div class="pf-b"><button type="button" class="btn pf-cancel" data-i18n="prof.cancel"></button><button type="submit" class="btn primary pf-save" data-i18n="prof.save"></button></div></form>`;
        const inp = main.querySelector('.pf-name'); inp.placeholder = t('prof.name.ph'); inp.value = typed; inp.addEventListener('input', () => { typed = inp.value; });
        main.querySelectorAll('.pf-a').forEach((b) => b.addEventListener('click', () => { chosen = b.dataset.a; main.querySelectorAll('.pf-a').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); }));
        main.querySelector('.pf-cancel').addEventListener('click', () => { adding = false; draw(); });
        main.querySelector('form').addEventListener('submit', (ev) => {
          ev.preventDefault(); const id = profiles.add({ name: inp.value, avatar: chosen });
          adding = false; if (id) { sfx.sparkle(); profiles.switchTo(id); } else draw();
        });
      }
      applyDom(main);
    };
    this._off = onUiLang(draw);
    draw();
  },
  unmount() { if (this._off) this._off(); },
});
