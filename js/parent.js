/* parent.js - Grown-ups corner: progress, mistake statistics, settings, sound check. Registers screen 'parent'.
 * Tabs: Progress, Mistakes, Settings, Sound check (recorded clips), Language check (any of the 21 packs), Children and Install and share
 * (the last two live in parent-f2.js; Settings also holds the three easier-reading/colour/movement switches from a11yui.js).
 * Progress, Mistakes and Reset work on the child who is playing now (store.* points at the active child).
 * Sound-check flags are stored in store key 'parent.flags' = {en:[clipIds], af:[clipIds]}.
 * Language-check flags are stored in store key 'parent.langflags' = {code:[ 'k:<string key>' | 't:<totalMinutes>:<style>' ]}.
 * The Language check finds packs through loadPack(code) in i18n.js for every row of LANGS (js/lang/<code>.js): it shows the state
 * of each (ok / missing file / error), the strings beside the English (raw pack text, missing keys in red; the key list comes from
 * lang-src/all.json, else the registered English table), 12 sample times x 2 styles with Play buttons, the pack's REVIEW comment
 * (read from the file's source), and a copyable "Looks wrong" list.
 */
import { registerScreen, go, settings, store, makeHeader, seg, langSwitch, profiles, applyLook } from './main.js';
import { imgs } from './imgstore.js';
import { t, tIn, addStrings, applyDom, onUiLang, LANGS, ORDERED_LANGS, loadPack, getPack, packStatus, packError, STRINGS } from './i18n.js';
import { audio } from './audio.js';
import { voice } from './voice.js';
import { sfx } from './sfx.js';
import { levelState, getStars, getStreak, STICKERS, setTheme } from './rewards.js';
import { getMistakes } from './quest.js';
import { CATEGORIES, passMark } from './qlogic.js';
import { kidsTab, installTab, whoLine } from './parent-f2.js';
import { a11ySwitches } from './a11yui.js';
import { accountEnabled, accountTab } from './account.js';

addStrings({
  'p.title': { en: 'Grown-ups corner', af: 'Grootmense-hoekie' },
  'p.tab.progress': { en: 'Progress', af: 'Vordering' }, 'p.tab.mistakes': { en: 'Mistakes', af: 'Foute' },
  'p.tab.settings': { en: 'Settings', af: 'Instellings' }, 'p.tab.sound': { en: 'Sound check', af: 'Klankkontrole' },
  'p.tab.label': { en: 'Section', af: 'Afdeling' },
  'p.stars': { en: 'Stars won', af: 'Sterre gewen' }, 'p.streak': { en: 'Days in a row (best {n})', af: 'Dae agtereen (beste {n})' },
  'p.stickers': { en: 'Stickers', af: 'Plakkers' },
  'p.level': { en: 'Level', af: 'Vlak' }, 'p.best': { en: 'Best stars', af: 'Beste sterre' }, 'p.plays': { en: 'Rounds', af: 'Rondtes' }, 'p.status': { en: 'Status', af: 'Status' },
  'p.st.locked': { en: 'Locked', af: 'Gesluit' }, 'p.st.open': { en: 'Open', af: 'Oop' }, 'p.st.passed': { en: 'Passed', af: 'Geslaag' },
  'p.games': { en: 'Game high scores', af: 'Hoogste tellings' },
  'p.g.beat': { en: 'Beat the clock: {n} clocks', af: 'Klop die horlosie: {n} horlosies' },
  'p.g.match': { en: 'Time match: fewest moves {a} (6 pairs), {b} (8 pairs)', af: 'Tyd-pare: minste beurte {a} (6 pare), {b} (8 pare)' },
  'p.g.stop': { en: 'Stop the clock: {n} of 500', af: 'Stop die horlosie: {n} van 500' },
  'p.none': { en: 'none yet', af: 'nog geen' },
  'p.mist.intro': { en: 'What your child gets wrong most often. Tik uses this for the "tricky ones" practice round.', af: 'Wat jou kind die meeste verkeerd kry. Tik gebruik dit vir die "moeilike vrae"-oefenrondte.' },
  'p.mist.none': { en: 'No mistakes recorded yet. They appear here as your child plays the Quest.', af: 'Nog geen foute aangeteken nie. Dit verskyn hier soos jou kind die Soektog speel.' },
  'p.mist.swapped': { en: 'Mixes up the two hands (reads the short hand as minutes)', af: 'Verwar die twee wysers (lees die kort wyser as minute)' },
  'p.mist.hour': { en: 'Reads the wrong hour', af: 'Lees die verkeerde uur' },
  'p.mist.minute': { en: 'Reads the wrong minute', af: 'Lees die verkeerde minuut' },
  'p.mist.toTimes': { en: '"To" times: names the hour the hand has already passed (3:50 read as 4:50, or the other way round)', af: '"Voor"-tye: noem die verkeerde uur (3:50 as 4:50 gelees, of andersom)' },
  'p.times': { en: '{n} times', af: '{n} keer' },
  'p.set.lang': { en: 'Language', af: 'Taal' }, 'p.set.style': { en: 'How the voice says the time', af: 'Hoe die stem die tyd sê' },
  'p.set.hours': { en: 'Digital clock', af: 'Digitale horlosie' }, 'p.set.perRound': { en: 'Questions per round', af: 'Vrae per rondte' },
  'p.set.voice': { en: 'Voice volume', af: 'Stem-volume' }, 'p.set.fx': { en: 'Effects volume', af: 'Effekte-volume' },
  'p.reset': { en: 'Reset all progress', af: 'Stel alle vordering terug' },
  'p.reset.q': { en: 'Erase all stars, stickers and scores of the child who is playing now? This cannot be undone.', af: 'Vee al die sterre, plakkers en punte uit van die kind wat nou speel? Dit kan nie ongedaan gemaak word nie.' },
  'p.reset.yes': { en: 'Yes, erase everything', af: 'Ja, vee alles uit' }, 'p.reset.no': { en: 'Cancel', af: 'Kanselleer' }, 'p.reset.done': { en: 'Progress erased.', af: 'Vordering uitgevee.' },
  'p.sc.intro': { en: 'Play every recording and flag any word that sounds wrong.', af: 'Speel elke opname en merk enige woord wat verkeerd klink.' },
  'p.sc.search': { en: 'Search the text or id', af: 'Soek die teks of id' }, 'p.sc.group': { en: 'Group', af: 'Groep' }, 'p.sc.all': { en: 'All', af: 'Alles' },
  'p.sc.play': { en: 'Play', af: 'Speel' }, 'p.sc.id': { en: 'Id', af: 'Id' }, 'p.sc.text': { en: 'Text', af: 'Teks' }, 'p.sc.flag': { en: 'Sounds wrong', af: 'Klink verkeerd' },
  'p.sc.nofile': { en: 'no recording yet', af: 'nog geen opname' },
  'p.sc.list': { en: 'Flagged clips (copy and send to the voice maker)', af: 'Gemerkte snitte (kopieer en stuur aan die stemmaker)' },
  'p.sc.copy': { en: 'Copy list', af: 'Kopieer lys' }, 'p.sc.copied': { en: 'Copied!', af: 'Gekopieer!' }, 'p.sc.count': { en: '{n} clips shown', af: '{n} snitte gewys' },
  'num.4': { en: '4', af: '4' }, 'num.6': { en: '6', af: '6' }, 'num.8': { en: '8', af: '8' }, 'num.10': { en: '10', af: '10' }, 'num.12': { en: '12', af: '12' },
  'p.sc.empty': { en: 'Nothing flagged.', af: 'Niks gemerk nie.' },
  'p.tab.lang': { en: 'Language check', af: 'Taalkontrole' },
  'p.lc.intro': { en: 'Check a language pack: read every string beside the English, play the sample times, and tick anything that looks or sounds wrong.', af: 'Kontroleer \'n taalpakket: lees elke string langs die Engels, speel die voorbeeldtye en merk enigiets wat verkeerd lyk of klink.' },
  'p.lc.pack': { en: 'Pack file', af: 'Pakkie-lêer' },
  'p.lc.ok': { en: 'loaded', af: 'gelaai' }, 'p.lc.missing': { en: 'not written yet (English is used)', af: 'nog nie geskryf nie (Engels word gebruik)' },
  'p.lc.error': { en: 'has an error (English is used)', af: 'het \'n fout (Engels word gebruik)' },
  'p.lc.strings': { en: 'Strings: {n} of {total} present', af: 'Strings: {n} van {total} teenwoordig' },
  'p.lc.voice': { en: 'Voice', af: 'Stem' },
  'p.lc.v.recorded': { en: 'recorded clips', af: 'opgeneemde snitte' },
  'p.lc.v.device': { en: 'device voice: {name}', af: 'toestelstem: {name}' },
  'p.lc.v.none': { en: 'none on this device (text only)', af: 'geen op hierdie toestel nie (net teks)' },
  'p.lc.review': { en: 'Writer\'s notes (check these first)', af: 'Skrywer se aantekeninge (kyk eers hierna)' },
  'p.lc.times': { en: 'Sample times', af: 'Voorbeeldtye' },
  'p.lc.clock': { en: 'Clock talk', af: 'Horlosie-praat' }, 'p.lc.digital': { en: 'Digital talk', af: 'Digitale praat' },
  'p.lc.time': { en: 'Time', af: 'Tyd' }, 'p.lc.strs': { en: 'All strings', af: 'Alle strings' },
  'p.lc.key': { en: 'Key', af: 'Sleutel' }, 'p.lc.english': { en: 'English', af: 'Engels' }, 'p.lc.this': { en: 'This language', af: 'Hierdie taal' },
  'p.lc.wrong': { en: 'Looks wrong', af: 'Lyk verkeerd' },
  'p.lc.list': { en: 'Looks wrong: copy this list for the language writer', af: 'Lyk verkeerd: kopieer hierdie lys vir die taalskrywer' },
  'p.lc.missingkey': { en: 'MISSING', af: 'ONTBREEK' },
  'p.lc.only': { en: 'Only missing or flagged', af: 'Net ontbrekend of gemerk' },
  'p.lc.search': { en: 'Search keys or text', af: 'Soek sleutels of teks' },
});
const rid = (id) => 'p-' + id;

registerScreen('parent', {
  mount(el) {
    el.appendChild(makeHeader({ titleKey: 'p.title' }));
    const main = document.createElement('main'); main.className = 'parent'; el.appendChild(main);
    main.innerHTML = '<div class="pt"></div><div class="pbody"></div>';
    let tab = this._tab || 'progress', scLang = 'en', scGroup = '', scQuery = '';
    let body = main.querySelector('.pbody');
    const tabs = seg([{ value: 'progress', key: 'p.tab.progress' }, { value: 'mistakes', key: 'p.tab.mistakes' }, { value: 'settings', key: 'p.tab.settings' }, { value: 'sound', key: 'p.tab.sound' }, { value: 'lang', key: 'p.tab.lang' }, { value: 'kids', key: 'p.tab.kids' }, { value: 'install', key: 'p.tab.install' }].concat(accountEnabled() ? [{ value: 'account', key: 'p.tab.account' }] : []), tab, (v) => { tab = v; this._tab = v; draw(); }, { ariaKey: 'p.tab.label' });
    main.querySelector('.pt').appendChild(tabs.el);

    function progress() {
      const lv = levelState(), st = getStreak(), g = { beat: store.get('games.beat', {}), match: store.get('games.match', {}), stop: store.get('games.stop', {}) };
      const owned = Object.keys((store.get('rewards', {}).stickers) || {}).length, N = Math.max(4, Math.min(12, +settings.get('perRound') || 8));
      const rows = Array.from({ length: 8 }, (_, i) => { const n = i + 1, d = lv[n] || {}, open = n === 1 || ((lv[n - 1] || {}).medal || 0) >= 1;
        return `<tr><td>${n}. ${t('q.lv' + n)}</td><td>${'★'.repeat(d.medal || 0) + '☆'.repeat(3 - (d.medal || 0))}</td><td>${d.best || 0} / ${3 * N}</td><td>${d.plays || 0}</td><td>${d.medal ? t('p.st.passed') : open ? t('p.st.open') : t('p.st.locked')}</td></tr>`; }).join('');
      body.innerHTML = `<div class="pcards"><div class="pcard"><b>${getStars()}</b><span>${t('p.stars')}</span></div><div class="pcard"><b>${st.current}</b><span>${t('p.streak', { n: st.best })}</span></div><div class="pcard"><b>${owned}/${STICKERS.length}</b><span>${t('p.stickers')}</span></div></div>
        <table class="ptable"><thead><tr><th>${t('p.level')}</th><th>★</th><th>${t('p.best')}</th><th>${t('p.plays')}</th><th>${t('p.status')}</th></tr></thead><tbody>${rows}</tbody></table>
        <h3>${t('p.games')}</h3><ul class="plist"><li>${t('p.g.beat', { n: g.beat.best || 0 })}</li><li>${t('p.g.match', { a: (g.match.p6 || {}).best || t('p.none'), b: (g.match.p8 || {}).best || t('p.none') })}</li><li>${t('p.g.stop', { n: g.stop.best || 0 })}</li></ul>`;
    }
    function mistakes() {
      const m = getMistakes(), tot = CATEGORIES.reduce((s, c) => s + (m[c] || 0), 0), max = Math.max(1, ...CATEGORIES.map((c) => m[c] || 0));
      body.innerHTML = `<p>${t('p.mist.intro')}</p>` + (tot ? `<div class="mbars">${CATEGORIES.slice().sort((a, b) => (m[b] || 0) - (m[a] || 0)).map((c) => `<div class="mbar"><div class="mb-t">${t('p.mist.' + c)}</div><div class="mb-r"><i style="width:${Math.round((m[c] || 0) / max * 100)}%"></i><b>${t('p.times', { n: m[c] || 0 })}</b></div></div>`).join('')}</div>` : `<p class="pnone">${t('p.mist.none')}</p>`);
    }
    function settingsTab() {
      body.innerHTML = `<div class="pset"><div class="ctl"><span class="ctl-l">${t('p.set.lang')}</span><div class="s-lang"></div></div><div class="ctl"><span class="ctl-l">${t('p.set.style')}</span><div class="s-style"></div></div>
        <div class="ctl"><span class="ctl-l">${t('p.set.hours')}</span><div class="s-hours"></div></div><div class="ctl"><span class="ctl-l">${t('p.set.perRound')}</span><div class="s-per"></div></div>
        <div class="ctl"><label class="vol"><span>${t('p.set.voice')}</span><input type="range" min="0" max="1" step="0.05" class="v-voice"></label><label class="vol"><span>${t('p.set.fx')}</span><input type="range" min="0" max="1" step="0.05" class="v-fx"></label></div>
        <div class="ctl"><span class="ctl-l">${t('a11y.title')}</span><div class="s-a11y"></div></div>
        <div class="ctl preset"><button type="button" class="btn rs">${t('p.reset')}</button><div class="rs-c" hidden><p>${t('p.reset.q')}</p><button type="button" class="btn rs-yes">${t('p.reset.yes')}</button> <button type="button" class="btn rs-no">${t('p.reset.no')}</button></div><p class="rs-done" hidden>${t('p.reset.done')}</p></div></div>`;
      const q = (s) => body.querySelector(s);
      q('.s-lang').appendChild(langSwitch()); q('.s-a11y').appendChild(a11ySwitches({ grownup: true }));
      q('.s-style').appendChild(seg([{ value: 'clock', key: 'style.clock' }, { value: 'digital', key: 'style.digital' }], settings.get('style'), (v) => settings.set('style', v), { ariaKey: 'style.label' }).el);
      q('.s-hours').appendChild(seg([{ value: '12', key: 'hours.12' }, { value: '24', key: 'hours.24' }], settings.get('mode24') ? '24' : '12', (v) => settings.set('mode24', v === '24'), { ariaKey: 'hours.label' }).el);
      const per = seg([4, 6, 8, 10, 12].map((n) => ({ value: String(n), key: 'num.' + n })), String(settings.get('perRound') || 8), (v) => settings.set('perRound', +v), { ariaKey: 'p.set.perRound' }); q('.s-per').appendChild(per.el);
      const vv = q('.v-voice'), vf = q('.v-fx'); vv.value = settings.get('voiceVol'); vf.value = settings.get('sfxVol');
      vv.addEventListener('input', () => settings.set('voiceVol', +vv.value)); vv.addEventListener('change', () => voice.sayKey('say.welcome'));
      vf.addEventListener('input', () => settings.set('sfxVol', +vf.value)); vf.addEventListener('change', () => sfx.correct(0));
      q('.rs').addEventListener('click', () => { q('.rs').hidden = true; q('.rs-c').hidden = false; q('.rs-no').focus(); });
      q('.rs-no').addEventListener('click', () => { q('.rs').hidden = false; q('.rs-c').hidden = true; });
      q('.rs-yes').addEventListener('click', () => {
        const all = store.all(); Object.keys(all).forEach((k) => delete all[k]); store.set('resetAt', Date.now()); setTheme('default'); imgs.removeProfile(profiles.active().id); applyLook();
        q('.rs-c').hidden = true; q('.rs').hidden = false; q('.rs-done').hidden = false;
      });
    }
    const flags = () => store.get('parent.flags', { en: [], af: [] });
    function sound() {
      body.innerHTML = `<p>${t('p.sc.intro')}</p><div class="scbar"><div class="sc-lang"></div><label>${t('p.sc.group')} <select class="sc-g"></select></label><input type="search" class="sc-q" placeholder="${t('p.sc.search')}" aria-label="${t('p.sc.search')}"><span class="sc-n"></span></div>
        <div class="sctable-wrap"><table class="ptable sctable"><thead><tr><th>${t('p.sc.play')}</th><th>${t('p.sc.id')}</th><th>${t('p.sc.text')}</th><th>${t('p.sc.flag')}</th></tr></thead><tbody></tbody></table></div>
        <h3>${t('p.sc.list')}</h3><textarea class="sc-list" readonly rows="4"></textarea><button type="button" class="btn sc-copy">${t('p.sc.copy')}</button>`;
      const q = (s) => body.querySelector(s);
      q('.sc-lang').appendChild(seg([{ value: 'en', key: 'lang.en' }, { value: 'af', key: 'lang.af' }], scLang, (v) => { scLang = v; fill(); }, { ariaKey: 'lang.label' }).el);
      const sel = q('.sc-g'), groups = ['', ...new Set(Object.values(audio.clipsIndex.en).map((c) => c.group))];
      sel.innerHTML = groups.map((g) => `<option value="${g}">${g || t('p.sc.all')}</option>`).join(''); sel.value = scGroup;
      sel.addEventListener('change', () => { scGroup = sel.value; fill(); }); const sq = q('.sc-q'); sq.value = scQuery; sq.addEventListener('input', () => { scQuery = sq.value; fill(); });
      const missing = {};
      function listText() { const f = flags(); const out = []; ['en', 'af'].forEach((l) => (f[l] || []).forEach((id) => out.push(l + '/' + id))); return out.length ? out.join('\n') : t('p.sc.empty'); }
      function fill() {
        const tb = q('tbody'), f = flags(), query = scQuery.trim().toLowerCase();
        const clips = Object.values(audio.clipsIndex[scLang] || {}).filter((c) => (!scGroup || c.group === scGroup) && (!query || c.id.toLowerCase().includes(query) || (c.text || '').toLowerCase().includes(query)));
        q('.sc-n').textContent = t('p.sc.count', { n: clips.length });
        tb.innerHTML = clips.map((c) => `<tr data-id="${c.id}" class="${missing[scLang + c.id] ? 'nofile' : ''}"><td><button type="button" class="btn sc-p" aria-label="${t('p.sc.play')} ${c.id}">&#9654;</button></td><td><code>${c.id}</code></td><td>${c.text}<small class="nf">${t('p.sc.nofile')}</small></td><td><label class="flag"><input type="checkbox" ${(f[scLang] || []).includes(c.id) ? 'checked' : ''}><span>${t('p.sc.flag')}</span></label></td></tr>`).join('');
        q('.sc-list').value = listText();
      }
      body.addEventListener('click', onPlay); function onPlay(ev) {
        const b = ev.target.closest('.sc-p'); if (!b) return; const tr = b.closest('tr'), id = tr.dataset.id, c = audio.clipsIndex[scLang][id];
        audio.sayClip(id, { lang: scLang });
        fetch(c.file, { method: 'HEAD' }).then((r) => { missing[scLang + id] = !r.ok; tr.classList.toggle('nofile', !r.ok); }).catch(() => { tr.classList.add('nofile'); });
      }
      body.addEventListener('change', (ev) => {
        const cb = ev.target.closest('.flag input'); if (!cb) return; const id = cb.closest('tr').dataset.id;
        store.update('parent.flags', (f) => { f = f || { en: [], af: [] }; const a = new Set(f[scLang] || []); cb.checked ? a.add(id) : a.delete(id); f[scLang] = [...a]; return f; });
        q('.sc-list').value = listText();
      });
      q('.sc-copy').addEventListener('click', () => {
        const ta = q('.sc-list'), txt = flags().en.length + flags().af.length ? ta.value : '';
        const done = () => { q('.sc-copy').textContent = t('p.sc.copied'); setTimeout(() => { q('.sc-copy').textContent = t('p.sc.copy'); }, 1500); };
        if (navigator.clipboard && txt) navigator.clipboard.writeText(txt).then(done, () => { ta.select(); document.execCommand('copy'); done(); }); else { ta.select(); try { document.execCommand('copy'); } catch (e) {} done(); }
      });
      fill();
    }
    // ---------- Language check
    const SAMPLES = [60, 90, 150, 180, 185, 195, 200, 210, 225, 230, 720, 0]; // 1:00 1:30 2:30 3:00 3:05 3:15 3:20 3:30 3:45 3:50 12:00 0:00
    const sampleLabel = (tt) => { const h = Math.floor(tt / 60) % 24, m = tt % 60; return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const lflags = () => store.get('parent.langflags', {});
    let allKeys = null;
    async function keyList() {
      if (allKeys) return allKeys;
      try { const r = await fetch('lang-src/all.json'); if (!r.ok) throw new Error(r.status); allKeys = Object.keys(await r.json()); } catch (e) { allKeys = Object.keys(STRINGS); }
      return allKeys;
    }
    const selfDef = this; let lcCode = this._lc || null, lcQuery = '', lcOnly = false;
    function langCheck() {
      const codes = ORDERED_LANGS.filter((l) => l.code !== 'en').map((l) => l.code);
      if (!lcCode || !codes.includes(lcCode)) lcCode = codes.includes(settings.get('lang')) ? settings.get('lang') : codes[0];
      const node = body; const my = node;
      node.innerHTML = `<p>${t('p.lc.intro')}</p><div class="lc-pick" role="radiogroup" aria-label="${t('p.tab.lang')}"></div><div class="lc-info"></div><div class="lc-main"></div>`;
      const pick = node.querySelector('.lc-pick');
      const drawPick = () => { pick.innerHTML = codes.map((c) => { const l = LANGS.find((x) => x.code === c), st = packStatus(c); return `<button type="button" class="lc-chip ${c === lcCode ? 'on' : ''} st-${st}" role="radio" aria-checked="${c === lcCode}" data-c="${c}" lang="${c === 'zh' ? 'zh-Hans' : c}" dir="${l.dir}">${l.name}<i class="lc-dot" aria-hidden="true"></i></button>`; }).join(''); };
      drawPick();
      // find out which packs exist (loads them all in the background; missing files are fine)
      Promise.all(codes.map((c) => loadPack(c))).then(() => { if (body === my) drawPick(); });
      pick.addEventListener('click', (ev) => { const b = ev.target.closest('.lc-chip'); if (!b) return; lcCode = b.dataset.c; selfDef._lc = lcCode; langCheck(); });
      showPack(node, lcCode);
    }
    async function showPack(node, code) {
      const info = node.querySelector('.lc-info'), main = node.querySelector('.lc-main');
      info.innerHTML = '...'; await loadPack(code); if (!node.isConnected || lcCode !== code) return;
      const L = LANGS.find((x) => x.code === code), pack = getPack(code), st = packStatus(code), keys = await keyList(); if (!node.isConnected || lcCode !== code) return;
      const have = pack ? keys.filter((k) => pack.strings && pack.strings[k]).length : 0;
      const mode = voice.canSpeak(code); const dv = voice.pickVoice(code);
      const vtxt = mode === 'recorded' ? t('p.lc.v.recorded') : mode === 'device' ? t('p.lc.v.device', { name: dv ? dv.name + ' (' + dv.lang + ')' : '?' }) : t('p.lc.v.none');
      info.innerHTML = `<ul class="plist"><li><b>${t('p.lc.pack')}:</b> js/lang/${code}.js, ${t('p.lc.' + (st === 'ok' ? 'ok' : st === 'missing' ? 'missing' : 'error'))}${st === 'error' ? ' <code>' + esc(packError(code)) + '</code>' : ''}</li>` +
        (pack ? `<li>${t('p.lc.strings', { n: have, total: keys.length })}</li>` : '') + `<li><b>${t('p.lc.voice')}:</b> ${esc(vtxt)}</li></ul><div class="lc-review" hidden></div>`;
      if (!pack) { main.innerHTML = ''; return; }
      fetch('js/lang/' + code + '.js').then((r) => r.text()).then((src) => { const m = /\/\*\s*REVIEW:([\s\S]*?)\*\//.exec(src); const box = info.querySelector('.lc-review'); if (m && box && node.isConnected) { box.hidden = false; box.innerHTML = `<h3>${t('p.lc.review')}</h3><pre>${esc(m[1].trim())}</pre>`; } }).catch(() => {});
      const flags = () => (lflags()[code] || []);
      const flagBox = (id) => `<label class="flag"><input type="checkbox" data-f="${esc(id)}" ${flags().includes(id) ? 'checked' : ''}><span>${t('p.lc.wrong')}</span></label>`;
      const cell = (tt, style) => { const segs = voice.phrase(code, style, tt), j = voice.joiner(code); return `<td class="lc-t" lang="${code === 'zh' ? 'zh-Hans' : code}" dir="${L.dir}"><button type="button" class="btn sc-p lc-play" data-t="${tt}" data-s="${style}" aria-label="${t('p.sc.play')} ${sampleLabel(tt)}">&#9654;</button> ${segs.map((s) => `<span class="w r-${s.role}"><span class="wt">${esc(s.text)}</span>${s.reading ? `<small class="rd">${esc(s.reading)}</small>` : ''}</span>`).join(j === '' ? '' : ' ')}${flagBox('t:' + tt + ':' + style)}</td>`; };
      main.innerHTML = `<h3>${t('p.lc.times')}</h3><div class="sctable-wrap"><table class="ptable sctable lctable"><thead><tr><th>${t('p.lc.time')}</th><th>${t('p.lc.clock')}</th><th>${t('p.lc.digital')}</th></tr></thead><tbody>${SAMPLES.map((tt) => `<tr><td dir="ltr"><b>${sampleLabel(tt)}</b></td>${cell(tt, 'clock')}${cell(tt, 'digital')}</tr>`).join('')}</tbody></table></div>
        <h3>${t('p.lc.strs')}</h3><div class="scbar"><input type="search" class="lc-q" placeholder="${t('p.lc.search')}" aria-label="${t('p.lc.search')}"><label class="flag"><input type="checkbox" class="lc-only" ${lcOnly ? 'checked' : ''}><span>${t('p.lc.only')}</span></label></div>
        <div class="sctable-wrap"><table class="ptable sctable lctable"><thead><tr><th>${t('p.lc.key')}</th><th>${t('p.lc.english')}</th><th>${t('p.lc.this')}</th><th>${t('p.lc.wrong')}</th></tr></thead><tbody class="lc-rows"></tbody></table></div>
        <h3>${t('p.lc.list')}</h3><textarea class="sc-list lc-list" readonly rows="5"></textarea><button type="button" class="btn lc-copy">${t('p.sc.copy')}</button>`;
      const rows = main.querySelector('.lc-rows'), ta = main.querySelector('.lc-list'), en = (k) => (STRINGS[k] && STRINGS[k].en) || '';
      const fillRows = () => {
        const q = lcQuery.trim().toLowerCase(), fl = flags();
        const list = keys.filter((k) => { const own = pack.strings && pack.strings[k]; if (lcOnly && own && !fl.includes('k:' + k)) return false; return !q || k.toLowerCase().includes(q) || String(own || '').toLowerCase().includes(q) || en(k).toLowerCase().includes(q); });
        rows.innerHTML = list.map((k) => { const own = pack.strings && pack.strings[k]; return `<tr><td><code>${esc(k)}</code></td><td dir="ltr" lang="en">${esc(en(k))}</td><td lang="${code === 'zh' ? 'zh-Hans' : code}" dir="${L.dir}" class="${own ? '' : 'lc-miss'}">${own ? esc(own) : t('p.lc.missingkey')}</td><td>${flagBox('k:' + k)}</td></tr>`; }).join('');
      };
      const listText = () => { const fl = flags(); if (!fl.length) return t('p.sc.empty'); return fl.map((id) => { if (id.startsWith('k:')) { const k = id.slice(2); return code + ' string ' + k + ': ' + ((pack.strings && pack.strings[k]) || '(missing)'); } const [, tt, style] = id.split(':'); return code + ' time ' + sampleLabel(+tt) + ' (' + style + '): ' + voice.phraseText(code, style, +tt); }).join('\n'); };
      fillRows(); ta.value = listText();
      main.querySelector('.lc-q').addEventListener('input', (e) => { lcQuery = e.target.value; fillRows(); });
      main.querySelector('.lc-only').addEventListener('change', (e) => { lcOnly = e.target.checked; fillRows(); });
      main.addEventListener('click', (ev) => { const b = ev.target.closest('.lc-play'); if (!b) return; voice.sayTime(+b.dataset.t, { lang: code, style: b.dataset.s }); });
      main.addEventListener('change', (ev) => {
        const cb = ev.target.closest('.flag input[data-f]'); if (!cb) return; const id = cb.dataset.f;
        store.update('parent.langflags', (f) => { f = f || {}; const a = new Set(f[code] || []); cb.checked ? a.add(id) : a.delete(id); f[code] = [...a]; return f; }); ta.value = listText();
      });
      main.querySelector('.lc-copy').addEventListener('click', (ev) => {
        const txt = flags().length ? ta.value : '', btn = ev.currentTarget;
        const done = () => { btn.textContent = t('p.sc.copied'); setTimeout(() => { btn.textContent = t('p.sc.copy'); }, 1500); };
        if (navigator.clipboard && txt) navigator.clipboard.writeText(txt).then(done, () => { ta.select(); document.execCommand('copy'); done(); }); else { ta.select(); try { document.execCommand('copy'); } catch (e) {} done(); }
      });
    }
    const renderers = { progress, mistakes, settings: settingsTab, sound, lang: langCheck, kids: () => kidsTab(body), install: () => installTab(body), account: () => accountTab(body) };
    // each draw gets a fresh body element, so listeners from the previous tab are dropped
    function draw() {
      const nb = document.createElement('div'); nb.className = 'pbody'; body.replaceWith(nb); body = nb;
      renderers[tab](); if (tab === 'progress' || tab === 'mistakes') body.insertAdjacentHTML('afterbegin', whoLine()); applyDom(main);
    }
    this._off = onUiLang(draw);
    draw();
  },
  unmount() { if (this._off) this._off(); },
});
