/* sync.js - keeps the children of a signed-in parent account the same on every device. The decisions (merge, plan) are in sync-core.js
 * (pure, tested in Node); this file does the doing: reads and writes the children through main.js (cloudBridge), talks to cloud.js, and
 * decides WHEN to sync. Only loaded when somebody is signed in (main.js, account.js).
 *
 * What is inside a child's `progress` (the object saved per child in 'clockquest.v1'; the same object is the `progress` column online):
 *   rewards{stars, stickers{id: date}, theme, lastDay, streak, best}   quest.levels{1..8: {medal, best, plays, last}}   quest.mistakes{category: n}
 *   games.beat / games.stop / games.howlong {best, last, plays}   games.match{key: {done, best}}   lessons.done{id: date}
 *   myday.times{...}   myday.plays   play.time   look   helpers{...}   helpersChosen   two.easier   resetAt
 *   and, kept ON THE DEVICE ONLY (never uploaded): customPics (which "My own" pictures exist; the pictures are in IndexedDB),
 *   parent.flags and parent.langflags (the owner's sound/language review flags).
 *   How each field merges: see the header of sync-core.js.
 * Not synced at all: `settings` (language, volume, clock style, helper switches... are per device) and the pictures of the "My own" look.
 *
 * When it runs: at app start when signed in, right after signing in, when the page becomes visible again, when the internet comes back,
 * 5 seconds after a change (one run at a time), and when the page is closed (a keepalive write of the changed children, only if nobody
 * else changed that child online meanwhile). If anything fails the local data is untouched and the next run tries again.
 *
 *   init()                          start listening (idempotent)
 *   now() -> Promise                sync now (joins a run that is already going)
 *   status() -> {state:'signedOut'|'syncing'|'synced'|'offline'|'error', at (ms of the last good sync), code, overflow, needsConfirm:[{id,name,avatar}]}
 *   on(fn) -> unsubscribe           fn() after every status change
 *   remoteChildren() -> [{cloudId, name, avatar, here}]   the children in the account (as of the last sync)
 *   localOnly() -> [{id, name, avatar}]                   children on this device that are not in the account
 *   confirmUpload(localIds)         first sign-in: the grown-up's answer to "Add these children to your account?" (others stay on this device only)
 *   uploadLocal(localId) / addFromAccount(cloudId)
 *   willRemove(localId, fromAccount)  call BEFORE removing a child here: fromAccount true = also remove it from the account on every device
 *   signOut({keep})                 keep true: children stay on this device; false: children that are in the account leave this device
 *   deleteAccount() -> {ok, code}   deletes the account online and everything in it; local children stay, as local children
 */
import { cloudBridge } from './main.js';
import * as cloud from './cloud.js';
import { planSync, toRow, fromRow, contentHash } from './sync-core.js';
import { MAX_PROFILES } from './pstore.js';

const META_KEY = 'clockquest.sync';
const blank = () => ({ uid: '', confirmed: false, declined: [], skip: [], pendingTomb: [], rev: {}, h: {} });
let meta = (() => { try { const m = JSON.parse(localStorage.getItem(META_KEY) || 'null'); if (m && typeof m === 'object') return Object.assign(blank(), m); } catch (e) {} return blank(); })();
const saveMeta = () => { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} };
const makeId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

let st = { state: 'signedOut', at: 0, code: '' }, overflow = 0, needsConfirm = [];
const kids = new Map();               // cloudId -> {cloudId, name, avatar}
const subs = [];
const set = (state, code = '') => { st = { state, at: state === 'synced' ? Date.now() : st.at, code }; emitChange(); };
const emitChange = () => subs.slice().forEach((f) => { try { f(); } catch (e) { console.error(e); } });
export const on = (fn) => { subs.push(fn); return () => { const i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; };
export const status = () => Object.assign({}, st, { overflow, needsConfirm: needsConfirm.slice() });
export const remoteChildren = () => { const here = new Set(cloudBridge.dump().map((c) => c.cloudId)); return [...kids.values()].map((k) => Object.assign({ here: here.has(k.cloudId) }, k)); };
export const localOnly = () => cloudBridge.dump().filter((c) => !c.cloudId).map((c) => ({ id: c.id, name: c.name, avatar: c.avatar }));

let running = null, again = false, timer = 0, lastEnd = 0;
export function now() {
  if (running) { again = true; return running; }
  running = doSync().catch((e) => { console.error('sync failed'); set('error', 'server'); }).finally(() => { running = null; lastEnd = Date.now(); if (again) { again = false; schedule(1500); } });
  return running;
}
function schedule(ms) { clearTimeout(timer); if (cloud.enabled() && cloud.session()) timer = setTimeout(now, ms); }

async function doSync() {
  const s = cloud.session();
  if (!cloud.enabled() || !s) { set('signedOut'); return; }
  set('syncing');
  if (meta.uid !== s.user.id) { meta = Object.assign(blank(), { uid: s.user.id }); cloudBridge.unlink(); saveMeta(); kids.clear(); }   // another account: nothing here belongs to it yet
  const lr = await cloud.listChildren();
  if (!lr.ok) { if (!cloud.session()) set('signedOut'); else set(lr.code === 'offline' ? 'offline' : 'error', lr.code); return; }
  const remote = lr.data.map(fromRow).filter(Boolean);
  const plan = planSync({ local: cloudBridge.dump(), remote, meta, max: MAX_PROFILES, makeId });
  const byLocal = new Map(cloudBridge.dump().map((c) => [c.id, c]));
  const rows = [], sent = {};            // sent: cloudId -> content hash of what we send
  let tooBig = 0;
  const queue = (child, cloudId) => { const row = toRow(child, cloudId); if (!row) { tooBig++; return; } rows.push(row); sent[cloudId] = contentHash(child); };
  kids.clear();
  remote.forEach((r) => { if (!r.deleted) kids.set(r.cloudId, { cloudId: r.cloudId, name: r.name, avatar: r.avatar }); });
  for (const m of plan.merge) {
    if (m.linkNeeded) cloudBridge.link(m.localId, m.cloudId);
    if (m.localChanged) cloudBridge.apply(m.localId, Object.assign({}, m.merged, { cloudId: m.cloudId }));
    kids.set(m.cloudId, { cloudId: m.cloudId, name: m.merged.name, avatar: m.merged.avatar });
    if (m.remoteChanged) queue(m.merged, m.cloudId);
    else { meta.h[m.cloudId] = contentHash(m.merged); meta.rev[m.cloudId] = (remote.find((r) => r.cloudId === m.cloudId) || {}).rev || ''; }
  }
  for (const r of plan.adopt) {
    const id = cloudBridge.importChild(r);
    if (id) { meta.h[r.cloudId] = contentHash(r); meta.rev[r.cloudId] = r.rev; } else plan.overflow++;
  }
  overflow = plan.overflow;
  for (const id of plan.removeLocal) { if (!cloudBridge.removeLocal(id)) cloudBridge.unlink([id]); }
  cloudBridge.unlink(plan.unlink);
  for (const u of plan.upload) {
    const child = byLocal.get(u.localId); if (!child) continue;
    if (u.isNew) cloudBridge.link(u.localId, u.cloudId);
    queue(child, u.cloudId); kids.set(u.cloudId, { cloudId: u.cloudId, name: child.name, avatar: child.avatar });
  }
  for (const id of plan.tombstones) { rows.push(toRow(null, id, { deleted: true })); kids.delete(id); }
  meta.pendingTomb = meta.pendingTomb.filter((id) => !plan.forget.includes(id));
  // the grown-up still has to say which of this device's children may go into the account (first sign-in on this device)
  needsConfirm = plan.candidates.map((id) => byLocal.get(id)).filter(Boolean).map((c) => ({ id: c.id, name: c.name, avatar: c.avatar }));
  if (!meta.confirmed && !needsConfirm.length) meta.confirmed = true;
  saveMeta();
  let failed = '';
  if (rows.length) {
    const up = await cloud.upsertChildren(rows);
    if (up.ok) {
      up.data.map(fromRow).filter(Boolean).forEach((r) => { if (r.deleted) { delete meta.rev[r.cloudId]; delete meta.h[r.cloudId]; } else { meta.rev[r.cloudId] = r.rev; if (sent[r.cloudId]) meta.h[r.cloudId] = sent[r.cloudId]; } });
      meta.pendingTomb = meta.pendingTomb.filter((id) => !plan.tombstones.includes(id));
    } else failed = up.code;
    saveMeta();
  }
  for (const id of plan.purge) await cloud.deleteChild(id);
  if (failed) { set(failed === 'offline' ? 'offline' : 'error', failed); return; }
  if (tooBig) { set('error', 'big'); return; }
  set('synced');
}

// ---------------------------------------------------------------- what the Account page can ask for
export function confirmUpload(localIds) {
  meta.declined = needsConfirm.map((c) => c.id).filter((id) => !(localIds || []).includes(id)); meta.confirmed = true; needsConfirm = []; saveMeta(); emitChange();
  return now();
}
export function uploadLocal(localId) { meta.declined = meta.declined.filter((id) => id !== localId); meta.confirmed = true; saveMeta(); return now(); }
export function addFromAccount(cloudId) { meta.skip = meta.skip.filter((id) => id !== cloudId); saveMeta(); return now(); }
export function willRemove(localId, fromAccount) {
  const cid = cloudBridge.dump().find((c) => c.id === localId);
  if (!cid || !cid.cloudId || !cloud.session()) { meta.declined = meta.declined.filter((id) => id !== localId); saveMeta(); return; }
  if (fromAccount) { if (!meta.pendingTomb.includes(cid.cloudId)) meta.pendingTomb.push(cid.cloudId); }
  else if (!meta.skip.includes(cid.cloudId)) meta.skip.push(cid.cloudId);       // stays in the account; do not bring it back here by itself
  saveMeta(); schedule(1500);
}
export async function signOut({ keep = true } = {}) {
  if (meta.pendingTomb.length && cloud.session()) await now();
  await cloud.signOut();
  if (!keep) { cloudBridge.removeLinked(); meta = blank(); }
  saveMeta(); kids.clear(); needsConfirm = []; overflow = 0; set('signedOut');
}
export async function deleteAccount() {
  const r = await cloud.deleteAccount();
  if (!r.ok) return r;
  cloud.signOutLocal(); cloudBridge.unlink(); meta = blank(); saveMeta(); kids.clear(); needsConfirm = []; overflow = 0; set('signedOut');
  return { ok: true };
}

// ---------------------------------------------------------------- when to sync
function flushOnClose() {
  const s = cloud.session(); if (!cloud.enabled() || !s || s.expires_at - Date.now() / 1000 < 10) return;
  for (const c of cloudBridge.dump()) {
    if (!c.cloudId || !meta.rev[c.cloudId] || meta.h[c.cloudId] === contentHash(c)) continue;
    const row = toRow(c, c.cloudId); if (!row) continue;
    cloud.patchChildIf(c.cloudId, meta.rev[c.cloudId], { name: row.name, avatar: row.avatar, progress: row.progress }, { keepalive: true });
  }
}
let started = false;
export function init() {
  if (started) { if (cloud.session() && !running) now(); return; }
  started = true;
  cloudBridge.onChange(() => schedule(5000));
  let lastUid = cloud.session() ? cloud.session().user.id : '';
  cloud.onSession((s) => { const uid = s ? s.user.id : ''; const changed = uid !== lastUid; lastUid = uid; if (s) { if (changed) now(); } else { clearTimeout(timer); kids.clear(); needsConfirm = []; set('signedOut'); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cloud.session() && Date.now() - lastEnd > 8000) now(); });
  window.addEventListener('online', () => { if (cloud.session()) now(); });
  window.addEventListener('pagehide', flushOnClose);
  if (cloud.session()) now(); else set('signedOut');
}
