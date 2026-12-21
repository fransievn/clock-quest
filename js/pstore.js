/* pstore.js - the storage shape for several children. PURE (no DOM, no imports): tested by tools/test-profiles.mjs.
 *
 * Saved under localStorage key 'clockquest.v1':
 *   { settings: {...shared by every child...},
 *     profiles: [ {id, name, avatar, progress: {...that child's own data...}} ],   1..MAX_PROFILES children
 *     active: '<id of the child who is playing>' }
 * The first version of the app saved { settings, progress }. migrate() turns that into one profile whose progress is the old
 * progress (name '' = "Player 1" until a grown-up or the child names it), and also repairs anything half-written.
 *
 * Exports:
 *   MAX_PROFILES (6), NAME_MAX (12), AVATARS (8 ids)
 *   cleanName(s) -> trimmed, control characters removed, at most NAME_MAX characters
 *   migrate(raw, {makeId?}) -> {settings, profiles, active}          never throws; raw may be null, old shape, new shape or junk
 *   addProfile(data, {name, avatar}, {makeId?}) -> the new profile, or null when MAX_PROFILES is reached
 *   renameProfile(data, id, name) -> bool,  setAvatar(data, id, avatar) -> bool
 *   removeProfile(data, id) -> bool        refuses to remove the last child; if the active child goes, the first one becomes active
 *   switchTo(data, id) -> bool
 *   activeProfile(data) -> profile
 *   isCloudId(s) -> bool    a profile may also carry two optional fields used by the account sync (sync-core.js): cloudId (uuid of the
 *                           same child in the online account) and updatedAt (ms stamp of the last local change). migrate() keeps them
 *                           when they are valid and leaves them out otherwise.
 */
export const MAX_PROFILES = 6;
export const NAME_MAX = 12;
export const AVATARS = ['owl', 'cat', 'fox', 'bear', 'bunny', 'frog', 'robot', 'dino'];

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
export function cleanName(s) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
}
let counter = 0;
const defaultId = () => 'c' + Date.now().toString(36) + (counter++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
export const isCloudId = (s) => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const avatarOr = (a, i) => (AVATARS.includes(a) ? a : AVATARS[i % AVATARS.length]);

export function migrate(raw, { makeId = defaultId } = {}) {
  const src = isObj(raw) ? raw : {};
  const settings = isObj(src.settings) ? src.settings : {};
  let profiles = [];
  if (Array.isArray(src.profiles) && src.profiles.length) {
    const seen = new Set();
    src.profiles.slice(0, MAX_PROFILES).forEach((p, i) => {
      if (!isObj(p)) return;
      let id = typeof p.id === 'string' && p.id && !seen.has(p.id) ? p.id : makeId();
      while (seen.has(id)) id = makeId();
      seen.add(id);
      const q = { id, name: cleanName(p.name), avatar: avatarOr(p.avatar, i), progress: isObj(p.progress) ? p.progress : {} };
      if (isCloudId(p.cloudId)) q.cloudId = p.cloudId.toLowerCase();
      if (typeof p.updatedAt === 'number' && isFinite(p.updatedAt) && p.updatedAt > 0) q.updatedAt = Math.floor(p.updatedAt);
      profiles.push(q);
    });
  }
  if (!profiles.length) {
    // old shape (or nothing saved yet): the existing progress becomes the first child
    profiles = [{ id: makeId(), name: '', avatar: AVATARS[0], progress: isObj(src.progress) ? src.progress : {} }];
  }
  const active = profiles.some((p) => p.id === src.active) ? src.active : profiles[0].id;
  return { settings, profiles, active };
}
export const activeProfile = (data) => data.profiles.find((p) => p.id === data.active) || data.profiles[0];
export function addProfile(data, { name = '', avatar } = {}, { makeId = defaultId } = {}) {
  if (data.profiles.length >= MAX_PROFILES) return null;
  const used = new Set(data.profiles.map((p) => p.avatar));
  const free = AVATARS.find((a) => !used.has(a)) || AVATARS[data.profiles.length % AVATARS.length];
  let id = makeId(); while (data.profiles.some((p) => p.id === id)) id = makeId();
  const p = { id, name: cleanName(name), avatar: AVATARS.includes(avatar) ? avatar : free, progress: {} };
  data.profiles.push(p); return p;
}
export function renameProfile(data, id, name) { const p = data.profiles.find((x) => x.id === id); if (!p) return false; p.name = cleanName(name); return true; }
export function setAvatar(data, id, avatar) { const p = data.profiles.find((x) => x.id === id); if (!p || !AVATARS.includes(avatar)) return false; p.avatar = avatar; return true; }
export function removeProfile(data, id) {
  if (data.profiles.length <= 1) return false;
  const i = data.profiles.findIndex((x) => x.id === id); if (i < 0) return false;
  data.profiles.splice(i, 1);
  if (data.active === id) data.active = data.profiles[0].id;
  return true;
}
export function switchTo(data, id) { if (!data.profiles.some((x) => x.id === id)) return false; data.active = id; return true; }
