/* play.js - the Play screen: clock + digital + voice + helpers. Registers itself as screen 'play'. */
import { registerScreen, go, settings, store, makeHeader, seg } from './main.js';
import { createClock } from './clock.js';
import { createDigital } from './digital.js';
import { createSky } from './sky.js';
import { audio } from './audio.js';
import { sfx } from './sfx.js';
import { t, onUiLang, applyDom } from './i18n.js';
import { words } from './timewords.js';

const rand = (n) => Math.floor(Math.random() * n);
registerScreen('play', {
  mount(el) {
    const S = settings;
    const hdr = makeHeader({ titleKey: 'play.title' }); el.appendChild(hdr);
    const ICO = {
      gear: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2.2"/><circle cx="9" cy="12" r="2.2"/><circle cx="17" cy="18" r="2.2"/></svg>',
      surprise: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><g fill="currentColor" stroke="none"><circle cx="8.5" cy="8.5" r="1.2"/><circle cx="15.5" cy="8.5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="8.5" cy="15.5" r="1.2"/><circle cx="15.5" cy="15.5" r="1.2"/></g></svg>',
      now: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
      count: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5"/><path d="M19.5 4.5V8H16"/><text x="11.5" y="15.2" text-anchor="middle" font-size="9" font-weight="800" fill="currentColor" stroke="none">5</text></svg>',
      say: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h3.5L12 18V6L7.5 10H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
      close: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    };
    const act = (cls, ico, key) => `<button type="button" class="hbtn ${cls}" data-i18n-aria="${key}" data-i18n-title="${key}">${ICO[ico]}<span class="lbl" data-i18n="${key}"></span></button>`;
    const bar = document.createElement('div'); bar.className = 'pactions';
    bar.innerHTML = act('a-settings', 'gear', 'play.settings') + `<span class="pgap"></span><div class="hgroup" role="group">` + act('a-surprise', 'surprise', 'play.surprise') + act('a-now', 'now', 'play.now') + act('a-count', 'count', 'play.count5') + `</div>`;
    hdr.insertBefore(bar, hdr.querySelector('.hslot'));
    const main = document.createElement('main'); main.className = 'play'; el.appendChild(main);
    main.innerHTML = `
      <section class="stage"><div class="skybox"><div class="skyslot"></div><div class="clockslot"></div></div></section>
      <section class="bottom">
        <div class="wbox" role="button" tabindex="0" data-i18n-aria="play.sayit">${ICO.say}<div class="words" aria-live="polite"></div></div>
        <div class="dpanel"><div class="digslot"></div></div>
      </section>`;
    const scrim = document.createElement('div'); scrim.className = 'scrim'; el.appendChild(scrim);
    const panel = document.createElement('aside'); panel.className = 'spanel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('data-i18n-aria', 'play.settings'); panel.inert = true;
    panel.innerHTML = `<div class="sp-head"><h2 data-i18n="play.settings"></h2><button type="button" class="hbtn sp-close" data-i18n-aria="nav.close" data-i18n-title="nav.close">${ICO.close}</button></div>
      <div class="controls">
        <p class="hint" data-i18n="play.hint"></p>
        <div class="ctl"><span class="ctl-l" data-i18n="view.label"></span><div class="c-view"></div></div>
        <div class="ctl"><span class="ctl-l" data-i18n="style.label"></span><div class="c-style"></div></div>
        <div class="ctl"><span class="ctl-l" data-i18n="hours.label"></span><div class="c-hours"></div></div>
        <div class="ctl"><span class="ctl-l" data-i18n="help.label"></span><div class="chips"></div></div>
        <div class="ctl ctl-sound"><span class="ctl-l" data-i18n="sound.label"></span>
          <label class="vol"><span data-i18n="sound.voice"></span><input type="range" min="0" max="1" step="0.05" class="v-voice"></label>
          <label class="vol"><span data-i18n="sound.fx"></span><input type="range" min="0" max="1" step="0.05" class="v-fx"></label></div>
      </div>`;
    el.appendChild(panel);
    const qq = (s) => el.querySelector(s);
    const q = (s) => el.querySelector(s);
    const sky = createSky(q('.skyslot'));
    const clock = createClock(q('.clockslot'), { view: S.get('view') });
    const digital = createDigital(q('.digslot'), { mode: S.get('mode24') ? '24' : '12' });
    const wordsEl = q('.words'), wbox = q('.wbox');
    let total = store.get('play.time', null);
    if (total === null) { const d = new Date(); total = d.getHours() * 60 + d.getMinutes(); }
    let counting = false, lastSoundTotal = total, fitWordsRef = () => {};

    // ---------- labels in the current language
    function relabel() {
      clock.setLabels({ quarters: [t('clock.q1'), t('clock.q2'), t('clock.q3'), t('clock.q4')], past: t('clock.past'), to: t('clock.to') });
      digital.setLabels({ hourUp: t('dig.hourUp'), hourDown: t('dig.hourDown'), minUp: t('dig.minUp'), minDown: t('dig.minDown'), am: t('dig.am'), pm: t('dig.pm'), sr: t('dig.label') });
      renderChips(); if (!counting) renderWords();
    }
    // ---------- word line
    function langs() { const l = S.get('lang'); return l === 'both' ? ['en', 'af'] : [l]; }
    function renderWords() {
      const h12 = Math.floor(total / 60) % 12 || 12, m = total % 60, style = S.get('style');
      wordsEl.classList.remove('counting'); requestAnimationFrame(() => fitWordsRef());
      wordsEl.innerHTML = langs().map((l) => `<div class="wline" data-lang="${l}">${langs().length > 1 ? `<span class="ltag">${l === 'en' ? 'EN' : 'AF'}</span>` : ''}` +
        words(l, style, h12, m, audio.clipsIndex).map((w) => `<span class="w r-${w.role}" data-clip="${w.clip}">${w.text}</span>`).join(' ') + '</div>').join('');
    }
    function clearLit() { wordsEl.querySelectorAll('.now,.done').forEach((e) => e.classList.remove('now', 'done')); clock.highlight(null); }
    function onClip(index, role, lang, id) {
      const line = wordsEl.querySelector(`.wline[data-lang="${lang}"]`); if (!line) return;
      line.querySelectorAll('.now').forEach((e) => { e.classList.remove('now'); e.classList.add('done'); });
      const w = line.querySelector(`[data-clip="${id}"]`); if (w) w.classList.add('now');
      clock.highlight(role);
    }
    let endTimer = null;
    function say({ delay = 0 } = {}) {
      clearTimeout(endTimer); stopCount(true); clearLit();
      const go_ = () => audio.sayTime(total, { lang: S.get('lang'), style: S.get('style'), onClip, onEnd: () => { endTimer = setTimeout(clearLit, 700); } });
      if (delay) { audio.stop(); endTimer = setTimeout(go_, delay); } else go_();
    }
    // ---------- time updates
    function applyTime(src) {
      digital.setTime(total); sky.setTime(total); store.set('play.time', total);
      if (!counting) { renderWords(); clearLit(); }
    }
    function moveSound(newTotal) {
      const m = newTotal % 60; if (newTotal === lastSoundTotal) return; lastSoundTotal = newTotal;
      if (m === 0) sfx.bell(); else if (m % 15 === 0) sfx.chime(); else if (m % 5 === 0) sfx.tock(); else sfx.tick();
    }
    function settled(source) { say({ delay: total % 60 === 0 ? (sfx.cuckoo(), 450) : 0 }); }
    clock.on('change', ({ total: tt, source }) => { total = tt; digital.setTime(total); sky.setTime(total); store.set('play.time', total); stopCount(true); audio.stop(); clearLit(); renderWords(); if (source !== 'api') moveSound(total); });
    clock.on('settle', () => settled('clock'));
    digital.on('change', ({ total: tt }) => { total = tt; clock.setTime(total, { silent: true }); sky.setTime(total); store.set('play.time', total); stopCount(true); audio.stop(); clearLit(); renderWords(); moveSound(total); });
    digital.on('settle', () => settled('digital'));
    function setTo(tt, animate = true) { total = tt; clock.setTime(tt, { animate, silent: true }); applyTime(); }

    // ---------- actions
    wbox.addEventListener('click', () => say());
    wbox.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); say(); } });
    q('.a-surprise').addEventListener('click', () => { sfx.whoosh(); setTo(rand(1440)); say(); });
    q('.a-now').addEventListener('click', () => { const d = new Date(); sfx.whoosh(); setTo(d.getHours() * 60 + d.getMinutes()); say(); });
    const countBtn = q('.a-count');
    function stopCount(quiet) {
      if (!counting) return; counting = false; setCountLabel('play.count5'); countBtn.classList.remove('on');
      if (!quiet) audio.stop(); renderWords(); }
    function setCountLabel(key) { const l = countBtn.querySelector('.lbl'); l.dataset.i18n = key; l.textContent = t(key); countBtn.dataset.i18nAria = key; countBtn.setAttribute('aria-label', t(key)); countBtn.dataset.i18nTitle = key; countBtn.title = t(key);
    }
    function runCount(langList) {
      const lang = langList.shift(), base = Math.floor(total / 60) * 60;
      const ids = ['ui_count5']; for (let k = 1; k <= 11; k++) ids.push('m_' + String(k * 5).padStart(2, '0'));
      wordsEl.classList.add('counting'); requestAnimationFrame(() => fitWordsRef());
      wordsEl.innerHTML = `<div class="wline">` + Array.from({ length: 11 }, (_, k) => `<span class="w r-minute five" data-k="${k + 1}">${(k + 1) * 5}</span>`).join(' ') + '</div>';
      setTo(base, true);
      audio.saySequence(ids, { lang, onClip: (i) => {
        if (!counting) return;
        const ws = wordsEl.querySelectorAll('.five'); ws.forEach((w, k) => { w.classList.toggle('done', k + 1 < i); w.classList.toggle('now', k + 1 === i); });
        if (i >= 1) { setTo(base + i * 5); sfx.tock(); clock.highlight('minute'); }
      }, onEnd: () => { if (!counting) return; if (langList.length) runCount(langList); else { clock.highlight(null); stopCount(true); } } });
    }
    countBtn.addEventListener('click', () => {
      if (counting) { stopCount(); return; }
      counting = true; setCountLabel('play.stop'); countBtn.classList.add('on');
      runCount(langs());
    });

    // ---------- controls
    const viewSeg = seg([{ value: 'classic', key: 'view.classic' }, { value: 'rings', key: 'view.rings' }], S.get('view'), (v) => { S.set('view', v); clock.setView(v); sfx.whoosh(); }, { ariaKey: 'view.label' });
    q('.c-view').appendChild(viewSeg.el);
    const styleSeg = seg([{ value: 'clock', key: 'style.clock' }, { value: 'digital', key: 'style.digital' }], S.get('style'), (v) => { S.set('style', v); renderWords(); say(); }, { ariaKey: 'style.label' });
    q('.c-style').appendChild(styleSeg.el);
    const hoursSeg = seg([{ value: '12', key: 'hours.12' }, { value: '24', key: 'hours.24' }], S.get('mode24') ? '24' : '12', (v) => { S.set('mode24', v === '24'); digital.setMode(v); }, { ariaKey: 'hours.label' });
    q('.c-hours').appendChild(hoursSeg.el);
    const chips = q('.chips');
    const H = () => S.get('helpers');
    const CH = [
      ['quarters', 'help.quarters', 'bool'], ['halves', 'help.halves', 'bool'], ['slice', 'help.slice', 'bool'], ['hourZone', 'help.zone', 'bool'],
      ['fives', 'help.fives', 'bool'], ['handles', 'help.handles', 'bool'], ['minuteNumbers', 'help.minnums', 'mn'], ['hourNumbers', 'help.hournums', 'hn'], ['sky', 'help.sky', 'sky'],
    ];
    function renderChips() {
      chips.innerHTML = '';
      CH.forEach(([k, key, kind]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
        let on = kind === 'sky' ? S.get('sky') : kind === 'mn' ? H().minuteNumbers === 'all' : kind === 'hn' ? H().hourNumbers !== 'none' : H()[k];
        let label = t(key); if (kind === 'hn') label += ': ' + t('hn.' + H().hourNumbers);
        b.textContent = label; b.setAttribute('aria-pressed', !!on); b.classList.toggle('on', !!on);
        b.addEventListener('click', () => {
          const h = Object.assign({}, H());
          if (kind === 'sky') { S.set('sky', !S.get('sky')); sky.setEnabled(S.get('sky')); }
          else {
            if (kind === 'mn') h.minuteNumbers = h.minuteNumbers === 'all' ? 'none' : 'all';
            else if (kind === 'hn') h.hourNumbers = { all: 'quarters', quarters: 'none', none: 'all' }[h.hourNumbers];
            else h[k] = !h[k];
            S.set('helpers', h); S.set('helpersChosen', true); clock.setHelpers(h);
          }
          renderChips();
        });
        chips.appendChild(b);
      });
    }
    const vv = q('.v-voice'), vf = q('.v-fx'); vv.value = S.get('voiceVol'); vf.value = S.get('sfxVol');
    vv.addEventListener('input', () => S.set('voiceVol', +vv.value)); vv.addEventListener('change', () => say());
    vf.addEventListener('input', () => S.set('sfxVol', +vf.value)); vf.addEventListener('change', () => sfx.correct(0));

    // ---------- settings panel (slides in from the left)
    const gear = q('.a-settings'); let lastFocus = null;
    function openPanel() { lastFocus = document.activeElement; panel.inert = false; el.classList.add('sp-open'); setTimeout(() => panel.querySelector('.sp-close').focus(), 30); }
    function closePanel() { el.classList.remove('sp-open'); panel.inert = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); else gear.focus(); }
    gear.addEventListener('click', openPanel); scrim.addEventListener('click', closePanel); panel.querySelector('.sp-close').addEventListener('click', closePanel);
    const onKey = (e) => {
      if (!el.classList.contains('sp-open')) return;
      if (e.key === 'Escape') { e.preventDefault(); closePanel(); return; }
      if (e.key !== 'Tab') return;
      const f = Array.from(panel.querySelectorAll('button, input, [tabindex]:not([tabindex="-1"])')).filter((x) => !x.disabled && x.offsetParent !== null); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } else if (!panel.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    function fitWords() {
      let fs = 40, n = 0; wordsEl.style.fontSize = fs + 'px';
      while ((wordsEl.scrollHeight > wordsEl.clientHeight + 1 || wordsEl.scrollWidth > wordsEl.clientWidth + 1) && fs > 10 && n++ < 40) { fs -= 1; wordsEl.style.fontSize = fs + 'px'; }
    }
    const fitObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fitWords()) : null; if (fitObs) fitObs.observe(wbox);
    fitWordsRef = fitWords;
    // ---------- init
    clock.setHelpers(H()); sky.setEnabled(S.get('sky')); clock.setSnap(1);
    clock.setTime(total, { silent: true }); digital.setTime(total); sky.setTime(total);
    relabel();
    const offUi = onUiLang(() => { applyDom(el); relabel(); });
    const offSet = S.on((k) => { if (k === 'lang') { if (!counting) renderWords(); audio.warm(S.get('lang')); } });
    audio.ready.then(() => { if (!counting) renderWords(); });
    this._cleanup = () => { document.removeEventListener('keydown', onKey); if (fitObs) fitObs.disconnect(); offUi(); offSet(); clearTimeout(endTimer); counting = false; audio.stop(); clock.destroy(); digital.destroy(); };
  },
  unmount() { if (this._cleanup) this._cleanup(); },
});
