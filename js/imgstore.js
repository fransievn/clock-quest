/* imgstore.js - the grown-up's own pictures for the "My own" look: a background and two clock hands, kept per child ON THIS DEVICE ONLY.
 * Nothing is ever sent anywhere: files are read in the browser, shrunk in a canvas and saved as blobs in IndexedDB ('clockquest-pics').
 * No imports, so main.js, scene.js, clock.js and the settings panel can all use it.
 *
 *   SLOTS = ['bg', 'hour', 'min']
 *   imgs.supported()                      -> bool (IndexedDB present; false in some private modes)
 *   imgs.save(profileId, slot, fileOrBlob) -> Promise<{w, h}>   shrinks (bg: longest side 1920, WebP/JPEG ~0.8; hands: within 256 x 1024, keeps transparency)
 *                                          and stores it. SVG files are kept as vectors (max 3 MB), not shrunk. Rejects with Error whose .code is 'type' | 'decode' | 'quota' | 'nodb' | 'fail'.
 *   imgs.remove(profileId, slot) / imgs.removeProfile(profileId) / imgs.clearAll()   -> Promise
 *   imgs.load(profileId)                  -> Promise: reads the child's pictures, makes object URLs (old ones are revoked), then tells the listeners
 *   imgs.current()                        -> {bg, hour, min}: each null or {url, w, h} for the child loaded last
 *   imgs.on(fn)                           -> unsubscribe; fn() runs after every load / save / remove of the loaded child
 */
export const SLOTS = ['bg', 'hour', 'min'];
const DB = 'clockquest-pics', STORE = 'pics';
let dbp = null, loadedFor = null, cur = { bg: null, hour: null, min: null };
const subs = [];
const err = (code, msg) => Object.assign(new Error(msg || code), { code });
const tell = () => subs.slice().forEach((f) => { try { f(); } catch (e) { console.error(e); } });

function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    let rq; try { rq = indexedDB.open(DB, 1); } catch (e) { rej(err('nodb')); return; }
    rq.onupgradeneeded = () => { rq.result.createObjectStore(STORE); };
    rq.onsuccess = () => { const db = rq.result; db.onversionchange = () => { db.close(); dbp = null; }; res(db); };   // never hold up another tab that wants to change or delete the store
    rq.onerror = () => rej(err('nodb'));
    rq.onblocked = () => rej(err('nodb'));
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}
const tx = (mode, fn) => open().then((db) => new Promise((res, rej) => {
  let t; try { t = db.transaction(STORE, mode); } catch (e) { rej(err('fail')); return; }
  const st = t.objectStore(STORE); let out;
  try { out = fn(st); } catch (e) { rej(err('fail')); return; }
  t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
  t.onerror = t.onabort = () => { const n = t.error && t.error.name; rej(err(n === 'QuotaExceededError' ? 'quota' : 'fail')); };
}));
const key = (pid, slot) => pid + ':' + slot;

function decode(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(u); res(im); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(err('decode')); };
    im.src = u;
  });
}
const toBlob = (cv, type, q) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(err('fail'))), type, q));
// SVG files are kept as they are (vector, sharp at any size), not shrunk in a canvas. They are only ever shown through <img> / SVG <image>,
// where the browser runs no script and loads nothing from the network, so an SVG cannot do anything but draw.
const isSvg = (f) => !!f && (f.type === 'image/svg+xml' || /\.svgz?$/i.test(f.name || '') && !/^image\/(png|jpe?g|webp|gif)/.test(f.type || ''));
const SVG_MAX = 3 * 1024 * 1024;
async function keepSvg(file, slot) {
  if (file.size > SVG_MAX) throw err('quota');
  const text = await file.text();
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw err('decode');
  // size: width/height attributes in plain numbers or px, else the viewBox, else a square
  const num = (v) => { const m = /^\s*([\d.]+)(px)?\s*$/.exec(v || ''); return m ? parseFloat(m[1]) : 0; };
  let w = num(root.getAttribute('width')), h = num(root.getAttribute('height'));
  const vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if ((!w || !h) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) { w = vb[2]; h = vb[3]; }
  if (!w || !h) { w = 512; h = 512; }
  // a drawing without width/height has no size of its own in <img>; write them in so every browser lays it out the same way
  if (vb.length !== 4 || !(vb[2] > 0)) root.setAttribute('viewBox', `0 0 ${w} ${h}`);
  root.setAttribute('width', w); root.setAttribute('height', h);
  if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const blob = new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' });
  const im = await decode(blob);              // must actually draw as a picture
  if (slot !== 'bg') {                        // hands: crop the drawing to its ink by moving the viewBox
    const box = inkBox(im, w, h);
    if (!box) throw err('decode');
    const v = root.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number);
    const nb = [v[0] + box.x * v[2], v[1] + box.y * v[3], box.w * v[2], box.h * v[3]];
    w = Math.max(1, w * box.w); h = Math.max(1, h * box.h);
    root.setAttribute('viewBox', nb.map((n) => +n.toFixed(3)).join(' ')); root.setAttribute('width', +w.toFixed(2)); root.setAttribute('height', +h.toFixed(2));
    root.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    return { blob: new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' }), w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
  }
  return { blob, w: Math.round(w), h: Math.round(h) };
}
// Hands fit themselves: the empty (see-through) border around the drawing is measured and cut away, so whatever size or padding the picture has,
// its tip lands exactly on the hand's tip and it fills the hand's length. Returns {x, y, w, h} as fractions of the picture, or null if it is all empty.
function inkBox(im, W, H) {
  const k = Math.min(1, 256 / W, 1024 / H) || 1, w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return null;
  g.drawImage(im, 0, 0, w, h);
  let d; try { d = g.getImageData(0, 0, w, h).data; } catch (e) { return null; }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
}
async function shrink(file, slot) {
  if (isSvg(file)) return keepSvg(file, slot);
  if (!file || !/^image\//.test(file.type || '')) throw err('type');
  const im = await decode(file), W0 = im.naturalWidth, H0 = im.naturalHeight;
  if (!W0 || !H0) throw err('decode');
  const box = slot === 'bg' ? null : inkBox(im, W0, H0);
  if (slot !== 'bg' && !box) throw err('decode');
  const sx = box ? Math.floor(box.x * W0) : 0, sy = box ? Math.floor(box.y * H0) : 0;
  const W = box ? Math.max(1, Math.ceil(box.w * W0)) : W0, H = box ? Math.max(1, Math.ceil(box.h * H0)) : H0;
  let k, type, q;
  if (slot === 'bg') { k = Math.min(1, 1920 / Math.max(W, H)); type = 'image/webp'; q = 0.8; }
  else { k = Math.min(1, 256 / W, 1024 / H); type = 'image/webp'; q = 0.85; }
  const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), cv = document.createElement('canvas');
  cv.width = w; cv.height = h; const g = cv.getContext('2d'); if (!g) throw err('fail');
  g.imageSmoothingQuality = 'high';
  if (slot === 'bg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
  g.drawImage(im, sx, sy, W, H, 0, 0, w, h);
  let blob = await toBlob(cv, type, q);
  if (blob.type !== type) blob = await toBlob(cv, slot === 'bg' ? 'image/jpeg' : 'image/png', q);   // browsers without WebP encoding
  return { blob, w, h };
}

async function readAll(pid) {
  const rec = { bg: null, hour: null, min: null };
  await tx('readonly', (st) => { SLOTS.forEach((s) => { const r = st.get(key(pid, s)); r.onsuccess = () => { rec[s] = r.result || null; }; }); });
  return rec;
}
function swap(next) {
  SLOTS.forEach((s) => { if (cur[s] && (!next[s] || next[s].url !== cur[s].url)) URL.revokeObjectURL(cur[s].url); });
  cur = next;
}
async function load(pid) {
  let rec; try { rec = await readAll(pid); } catch (e) { rec = { bg: null, hour: null, min: null }; }
  if (loadedFor !== null && loadedFor !== pid) { /* another child was loaded meanwhile */ }
  loadedFor = pid;
  const next = {}; SLOTS.forEach((s) => { next[s] = rec[s] && rec[s].blob ? { url: URL.createObjectURL(rec[s].blob), w: rec[s].w, h: rec[s].h } : null; });
  swap(next); tell();
}
export const imgs = {
  supported: () => { try { return typeof indexedDB !== 'undefined' && !!indexedDB; } catch (e) { return false; } },
  async save(pid, slot, file) {
    if (!SLOTS.includes(slot)) throw err('fail');
    if (!imgs.supported()) throw err('nodb');
    const { blob, w, h } = await shrink(file, slot);
    await tx('readwrite', (st) => st.put({ blob, w, h }, key(pid, slot)));
    if (loadedFor === pid) await load(pid);
    return { w, h };
  },
  async remove(pid, slot) { if (!imgs.supported()) return; await tx('readwrite', (st) => st.delete(key(pid, slot))); if (loadedFor === pid) await load(pid); },
  async removeProfile(pid) { if (!imgs.supported()) return; try { await tx('readwrite', (st) => SLOTS.forEach((s) => st.delete(key(pid, s)))); } catch (e) {} if (loadedFor === pid) await load(pid); },
  async clearAll() { if (!imgs.supported()) return; try { await tx('readwrite', (st) => st.clear()); } catch (e) {} if (loadedFor !== null) await load(loadedFor); },
  load, current: () => cur,
  on(fn) { subs.push(fn); return () => { const i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; },
};
export default imgs;
