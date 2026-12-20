/* pwa.js - install prompt and offline support. No imports, so main.js can load it first and catch 'beforeinstallprompt'.
 * pwa.canInstall() / pwa.install() -> Promise<'accepted'|'dismissed'|'unavailable'>   (the browser's own install prompt, Chrome/Edge/Android)
 * pwa.isInstalled()                  running as an installed app (display-mode standalone, or iOS home-screen)
 * pwa.swState() -> 'off' | 'unsupported' | 'registering' | 'ready' | 'error'     off = not registered on localhost (see below)
 * pwa.on(fn) -> unsubscribe          fn() after any of the above changes
 * pwa.AUDIO_CACHE                    name of the cache the voice clips are saved in (same name as in sw.js)
 * pwa.saveVoices(langCodes, onProgress({done,total,failed})) -> Promise<{done,total,failed}>   download clips into the audio cache
 * pwa.audioCacheCount() -> Promise<number>
 * The service worker is './sw.js' with scope './' (relative, because the app is served from a sub-path). On localhost / 127.0.0.1
 * it is NOT registered (development never fights a cache) unless the address has ?sw=1; opening localhost without ?sw=1 also
 * removes an old registration and its caches.
 */
export const AUDIO_CACHE = 'clockquest-audio-v1';
let deferred = null, state = 'off', installed = false;
const subs = [];
const emit = () => subs.slice().forEach((f) => { try { f(); } catch (e) { console.error(e); } });
const isLocal = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
const wanted = !isLocal || /[?&]sw=1(&|$)/.test(location.search);
const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
installed = standalone();

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; emit(); });
window.addEventListener('appinstalled', () => { deferred = null; installed = true; emit(); });

if (!('serviceWorker' in navigator)) state = 'unsupported';
else if (wanted) {
  state = 'registering';
  const go = () => navigator.serviceWorker.register('./sw.js', { scope: './' })
    .then(() => navigator.serviceWorker.ready).then(() => { state = 'ready'; emit(); })
    .catch((err) => { state = 'error'; console.warn('service worker:', err && err.message); emit(); });
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
} else {
  // development address without ?sw=1: make sure nothing old is serving from a cache
  navigator.serviceWorker.getRegistrations().then((rs) => Promise.all(rs.map((r) => r.unregister()))).catch(() => {});
  if (window.caches) caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('clockquest-')).map((k) => caches.delete(k)))).catch(() => {});
}

export const pwa = {
  AUDIO_CACHE,
  canInstall: () => !!deferred,
  isInstalled: () => installed,
  swState: () => state,
  on(fn) { subs.push(fn); return () => { const i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; },
  async install() {
    if (!deferred) return 'unavailable';
    const d = deferred; deferred = null; emit();
    try { await d.prompt(); const r = await d.userChoice; return r && r.outcome ? r.outcome : 'dismissed'; } catch (e) { return 'dismissed'; }
  },
  async audioCacheCount() { if (!window.caches) return 0; try { return (await (await caches.open(AUDIO_CACHE)).keys()).length; } catch (e) { return 0; } },
  async saveVoices(codes, onProgress = () => {}) {
    const out = { done: 0, total: 0, failed: 0 };
    if (!window.caches) return out;
    const idx = await (await fetch('audio/clips.json')).json();
    const list = Array.isArray(idx) ? idx : (idx.clips || Object.values(idx));
    const files = [...new Set(list.filter((c) => c && c.file && codes.includes(c.lang)).map((c) => c.file))];
    out.total = files.length; onProgress(Object.assign({}, out));
    const cache = await caches.open(AUDIO_CACHE);
    let i = 0;
    const worker = async () => {
      while (i < files.length) {
        const f = files[i++];
        try {
          if (!(await cache.match(f))) { const r = await fetch(f); if (!r.ok) throw new Error(r.status); await cache.put(f, r); }
          out.done++;
        } catch (e) { out.failed++; }
        onProgress(Object.assign({}, out));
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    return out;
  },
};
