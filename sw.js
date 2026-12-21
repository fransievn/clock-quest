/* sw.js - Clock Quest service worker. Registered by js/pwa.js with a relative URL and scope ./ (the app lives in a sub-folder
 * on GitHub Pages, so there is not a single absolute path in here).
 *   html / js / css / json / manifest / icons : NETWORK FIRST, the cache is only the fall-back (a new version is never hidden by the cache)
 *   audio/ (the recorded voice clips)         : CACHE FIRST (they never change under the same name; saved on first play or by
 *                                               "Save voices for offline" in the Grown-ups corner)
 * Bump VERSION when this file's behaviour changes; old caches that start with 'clockquest-' are removed on activate.
 * The audio cache name is separate and versioned on its own so a new app version does not throw the downloaded voices away.
 */
const VERSION = 'v7';
const SHELL = 'clockquest-shell-' + VERSION;
const AUDIO = 'clockquest-audio-v1';
const PRECACHE = [
  './', 'index.html', 'manifest.webmanifest', 'audio/clips.json', 'icons/apple-touch-icon.png', 'icons/icon-192.png',
  'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/icon-maskable.svg', 'icons/icon.svg', 'img/themes/heroes-tall.webp', 'img/themes/heroes-wide.webp',
  'img/themes/princess-tall.webp', 'img/themes/princess-wide.webp', 'img/themes/space-tall.webp', 'img/themes/space-wide.webp', 'css/account.css', 'css/explain.css',
  'css/f1.css', 'css/f2.css', 'css/styles.css', 'css/themes.css', 'js/a11yui.js', 'js/account.js',
  'js/actx.js', 'js/audio.js', 'js/cert-lock.js', 'js/certificate.js', 'js/clock.js', 'js/cloud-config.js',
  'js/cloud.js', 'js/custompics.js', 'js/digital.js', 'js/explain.js', 'js/f1util.js', 'js/fit.js',
  'js/fx.js', 'js/games.js', 'js/home.js', 'js/howlong.js', 'js/i18n.js', 'js/imgstore.js',
  'js/langpicker.js', 'js/lessons.js', 'js/main.js', 'js/myday.js', 'js/parent-f2.js', 'js/parent.js',
  'js/play.js', 'js/praise.js', 'js/profiles.js', 'js/pstore.js', 'js/pwa.js', 'js/qlogic.js',
  'js/quest.js', 'js/rewards.js', 'js/sayit.js', 'js/scene.js', 'js/sfx.js', 'js/sky.js',
  'js/sync-core.js', 'js/sync.js', 'js/themes.js', 'js/tik.js', 'js/timewords.js', 'js/twoplayer.js',
  'js/voice.js', 'js/wallclock.js', 'js/lang/af.js', 'js/lang/ar.js', 'js/lang/arz.js', 'js/lang/bn.js',
  'js/lang/de.js', 'js/lang/en.js', 'js/lang/es.js', 'js/lang/fr.js', 'js/lang/ha.js', 'js/lang/hi.js',
  'js/lang/id.js', 'js/lang/ja.js', 'js/lang/mr.js', 'js/lang/nl.js', 'js/lang/pcm.js', 'js/lang/pt.js',
  'js/lang/ru.js', 'js/lang/te.js', 'js/lang/tr.js', 'js/lang/ur.js', 'js/lang/vi.js', 'js/lang/zh.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    // one by one: a file that does not exist (yet) must not stop the install
    await Promise.all(PRECACHE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keep = [SHELL, AUDIO];
    for (const k of await caches.keys()) if (k.startsWith('clockquest-') && !keep.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

const isAudio = (url) => /\/audio\/(en|af|[a-z]{2,3})\/[^/]+\.(mp3|m4a|ogg|wav)$/i.test(url.pathname);
async function networkFirst(req) {
  const c = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res && res.ok) c.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') { const home = (await c.match('index.html')) || (await c.match('./')); if (home) return home; }
    throw err;
  }
}
async function cacheFirst(req) {
  const c = await caches.open(AUDIO);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) c.put(req, res.clone());
  return res;
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return;          // let the browser handle partial requests itself
  e.respondWith(isAudio(url) ? cacheFirst(req) : networkFirst(req));
});
