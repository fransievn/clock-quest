/* sync-core.js - the PURE half of the account sync: no DOM, no network, no storage. Tested in Node by tools/test-sync.mjs.
 *
 * A child in the online account is one row {id (= the profile's cloudId), name, avatar, progress, deleted, updated_at}.
 * `progress` is the child's local progress object (see "What is inside progress" in js/sync.js) plus one private field `_u`
 * (milliseconds of the last change on the device that wrote it). Merging NEVER loses a reward:
 *
 *   mergeProgress(a, b, {aAt, bAt})   -> one progress object. Per field (aAt/bAt = the two sides' last-change stamps):
 *     rewards.stars                  the larger number
 *     rewards.stickers               union; if both have the sticker, the earlier date
 *     rewards.lastDay / streak       the side with the later lastDay gives streak (equal days: the larger); best = largest of all
 *     rewards.theme                  the side changed last (preference)
 *     quest.levels[n]                medal, best, plays: the larger; last: the side changed last
 *     quest.mistakes[category]       the larger count (a sum would count the same mistake twice every time two copies meet; the
 *                                    tally is only a hint for grown-ups, never a reward, so a small under-count is acceptable)
 *     games.beat / stop / howlong    best, plays: larger; last: side changed last
 *     games.match[key]               done: either; best (fewest moves): the smaller non-zero number
 *     lessons.done[id]               union; earlier date
 *     myday.times[x], myday.plays    union (same key: side changed last); plays: larger
 *     look, helpers, helpersChosen, two.easier, play.time, any other plain preference: the side changed last
 *     resetAt                        the later one. A reset (Grown-ups > Reset) is a real wish to start again: the side with the
 *                                    later resetAt wins as a whole and the other side's older progress is dropped.
 *     anything else                  numbers: larger, booleans: either, arrays: union, objects: field by field, text: side changed last
 *   Properties (tested): commutative, idempotent, never fewer stars/stickers/medals than either side.
 *
 *   mergeChild(local, remote, opts) -> {name, avatar, progress, updatedAt}      name and avatar: the side changed last
 *   planSync({local, remote, meta, max, now, makeId}) -> what to do (see the function)
 *   toRow(child) / fromRow(row)      shape one child for the database / check one row that came back (cloud data is untrusted)
 */
import { cleanName, AVATARS, isCloudId, MAX_PROFILES } from './pstore.js';

/** progress keys that stay on the device: the pictures of "My own" are only on this device, and the review flags are for the owner. */
export const LOCAL_ONLY = ['customPics', 'parent.flags', 'parent.langflags'];
export const MAX_ROWS = 12;                       // children one account may keep (the database enforces it too)
export const MAX_PROGRESS_BYTES = 150000;         // the database refuses 200000
export const TOMBSTONE_DAYS = 30;

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
const BAD_KEY = /^(__proto__|constructor|prototype)$/;
const stable = (v) => JSON.stringify(v, (k, x) => (isObj(x) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x));
export const hashOf = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

// ---------------------------------------------------------------- cleaning (untrusted data in, plain safe data out)
function clean(v, depth) {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'number') return isFinite(v) ? v : undefined;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.length > 400 ? v.slice(0, 400) : v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  if (depth > 6) return undefined;
  if (Array.isArray(v)) return v.slice(0, 300).map((x) => clean(x, depth + 1)).filter((x) => x !== undefined);
  if (isObj(v)) {
    const o = {}; let n = 0;
    for (const k of Object.keys(v)) {
      if (BAD_KEY.test(k) || k.length > 60 || ++n > 300) continue;
      const c = clean(v[k], depth + 1); if (c !== undefined) o[k] = c;
    }
    return o;
  }
  return undefined;
}
const clampInt = (x, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(num(x))));
/** Plain-data copy of a progress object, with the fields the app understands forced into the right shape. Never throws. */
export function sanitizeProgress(p) {
  const o = isObj(p) ? clean(p, 0) || {} : {};
  delete o._u;
  if ('rewards' in o) {
    const r = o.rewards;
    if (!isObj(r)) delete o.rewards;
    else {
      r.stars = clampInt(r.stars, 0, 10000000);
      const st = {}; if (isObj(r.stickers)) for (const k of Object.keys(r.stickers)) if (/^[A-Za-z0-9_-]{1,32}$/.test(k) && typeof r.stickers[k] === 'number') st[k] = r.stickers[k];
      r.stickers = st;
      if (typeof r.theme !== 'string' || !/^[a-z0-9_-]{1,24}$/i.test(r.theme)) r.theme = 'default';
      if (typeof r.lastDay !== 'string' || !/^(\d{4}-\d{2}-\d{2})?$/.test(r.lastDay)) r.lastDay = '';
      r.streak = clampInt(r.streak, 0, 100000); r.best = clampInt(r.best, 0, 100000);
    }
  }
  if ('quest.levels' in o) {
    const l = o['quest.levels']; const out = {};
    if (isObj(l)) for (const k of Object.keys(l)) if (/^[1-8]$/.test(k) && isObj(l[k])) out[k] = Object.assign({}, l[k], { medal: clampInt(l[k].medal, 0, 3), best: clampInt(l[k].best, 0, 1000), plays: clampInt(l[k].plays, 0, 1000000), last: clampInt(l[k].last, 0, 1000) });
    o['quest.levels'] = out;
  }
  if ('look' in o && !(typeof o.look === 'string' && /^[a-z]{1,16}$/.test(o.look))) delete o.look;
  if ('helpers' in o && !isObj(o.helpers)) delete o.helpers;
  return o;
}
const stripLocalOnly = (p) => { const o = Object.assign({}, p); LOCAL_ONLY.forEach((k) => delete o[k]); return o; };

// ---------------------------------------------------------------- merging
/** which of two values is "newer": the side with the later stamp; equal stamps are settled the same way from either direction */
const newerIsA = (x, y, aAt, bAt) => (aAt !== bAt ? aAt > bAt : stable(x) >= stable(y));
const pref = (x, y, c) => (x === undefined ? y : y === undefined ? x : newerIsA(x, y, c.aAt, c.bAt) ? x : y);
const maxN = (x, y) => Math.max(num(x), num(y));
const minPos = (x, y) => { const a = num(x), b = num(y); return a > 0 && b > 0 ? Math.min(a, b) : Math.max(a, b); };
function unionDates(x, y) {
  const o = {}; for (const src of [x, y]) if (isObj(src)) for (const k of Object.keys(src)) { if (BAD_KEY.test(k)) continue; const v = src[k]; o[k] = k in o ? minPos(o[k], v) || o[k] : v; }
  return o;
}
function generic(x, y, c) {
  if (x === undefined) return y; if (y === undefined) return x;
  if (typeof x === 'number' && typeof y === 'number') return Math.max(x, y);
  if (typeof x === 'boolean' && typeof y === 'boolean') return x || y;
  if (Array.isArray(x) && Array.isArray(y)) { const seen = new Map(); [...x, ...y].forEach((v) => seen.set(stable(v), v)); return [...seen.keys()].sort().map((k) => seen.get(k)); }
  if (isObj(x) && isObj(y)) return mergeObj(x, y, (k, a, b) => generic(a, b, c));
  return pref(x, y, c);
}
function mergeObj(a, b, fn) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (BAD_KEY.test(k)) continue; const v = fn(k, a[k], b[k]); if (v !== undefined) o[k] = v; }
  return o;
}
const withKnown = (x, y, known, c) => mergeObj(isObj(x) ? x : {}, isObj(y) ? y : {}, (k, a, b) => (k in known ? known[k](a, b) : generic(a, b, c)));
const FIELD = {
  rewards: (x, y, c) => {
    if (!isObj(x) || !isObj(y)) return pref(x, y, c);
    const out = withKnown(x, y, { stars: maxN, stickers: unionDates, theme: (a, b) => pref(a, b, c), lastDay: (a, b) => (String(a || '') >= String(b || '') ? a || '' : b || ''), streak: () => 0, best: () => 0 }, c);
    const dx = String(x.lastDay || ''), dy = String(y.lastDay || '');
    out.streak = dx > dy ? num(x.streak) : dy > dx ? num(y.streak) : maxN(x.streak, y.streak);
    out.best = Math.max(num(x.best), num(y.best), out.streak);
    return out;
  },
  'quest.levels': (x, y, c) => mergeObj(isObj(x) ? x : {}, isObj(y) ? y : {}, (k, a, b) => (a === undefined ? b : b === undefined ? a : withKnown(a, b, { medal: maxN, best: maxN, plays: maxN, last: (p, q) => pref(p, q, c) }, c))),
  'quest.mistakes': (x, y) => mergeObj(isObj(x) ? x : {}, isObj(y) ? y : {}, (k, a, b) => maxN(a, b)),
  'games.beat': (x, y, c) => withKnown(x, y, { best: maxN, plays: maxN, last: (a, b) => pref(a, b, c) }, c),
  'games.stop': (x, y, c) => withKnown(x, y, { best: maxN, plays: maxN, last: (a, b) => pref(a, b, c) }, c),
  'games.howlong': (x, y, c) => withKnown(x, y, { best: maxN, plays: maxN, last: (a, b) => pref(a, b, c) }, c),
  'games.match': (x, y, c) => mergeObj(isObj(x) ? x : {}, isObj(y) ? y : {}, (k, a, b) => (a === undefined ? b : b === undefined ? a : withKnown(a, b, { done: (p, q) => !!(p || q), best: minPos }, c))),
  'lessons.done': (x, y) => unionDates(x, y),
  'myday.times': (x, y, c) => mergeObj(isObj(x) ? x : {}, isObj(y) ? y : {}, (k, a, b) => pref(a, b, c)),
  'myday.plays': maxN,
  resetAt: maxN,
  helpersChosen: (x, y) => !!(x || y),
};
export function mergeProgress(a, b, { aAt = 0, bAt = 0 } = {}) {
  a = isObj(a) ? a : {}; b = isObj(b) ? b : {};
  const ra = num(a.resetAt), rb = num(b.resetAt);
  if (ra > rb) { b = {}; bAt = 0; } else if (rb > ra) { a = {}; aAt = 0; }
  const c = { aAt, bAt };
  return mergeObj(a, b, (k, x, y) => (x === undefined ? y : y === undefined ? x : (FIELD[k] || generic)(x, y, c)));
}
/** local / remote: {name, avatar, progress, updatedAt}. opts.hasPics: this device has "My own" pictures (a look of 'custom' from the account is only taken then) */
export function mergeChild(local, remote, { hasPics = false } = {}) {
  const aAt = num(local.updatedAt), bAt = num(remote.updatedAt);
  const pick = (x, y) => (!x ? y : !y ? x : newerIsA(x, y, aAt, bAt) ? x : y);
  const progress = mergeProgress(local.progress, remote.progress, { aAt, bAt });
  if (progress.look === 'custom' && !hasPics) { const own = isObj(local.progress) && typeof local.progress.look === 'string' && local.progress.look !== 'custom' ? local.progress.look : ''; if (own) progress.look = own; else delete progress.look; }
  return { name: pick(cleanName(local.name), cleanName(remote.name)) || '', avatar: AVATARS.includes(local.avatar) && AVATARS.includes(remote.avatar) ? (newerIsA(local.avatar, remote.avatar, aAt, bAt) ? local.avatar : remote.avatar) : (AVATARS.includes(local.avatar) ? local.avatar : remote.avatar), progress, updatedAt: Math.max(aAt, bAt) };
}

// ---------------------------------------------------------------- rows
/** a local child -> the object sent to the database, or null when it is too big */
export function toRow(child, cloudId, { deleted = false } = {}) {
  if (deleted) return { id: cloudId, name: '', avatar: 'owl', progress: {}, deleted: true };
  const progress = Object.assign(sanitizeProgress(stripLocalOnly(child.progress)), { _u: num(child.updatedAt) });
  if (JSON.stringify(progress).length > MAX_PROGRESS_BYTES) return null;
  return { id: cloudId, name: cleanName(child.name), avatar: AVATARS.includes(child.avatar) ? child.avatar : AVATARS[0], progress, deleted: false };
}
/** a row from the database -> {cloudId, name, avatar, progress, updatedAt, deleted, rev}, or null when it cannot be trusted at all */
export function fromRow(row) {
  if (!isObj(row) || !isCloudId(row.id)) return null;
  const raw = isObj(row.progress) ? row.progress : {};
  const rev = typeof row.updated_at === 'string' ? row.updated_at : '';
  const u = typeof raw._u === 'number' && isFinite(raw._u) && raw._u > 0 ? raw._u : (Date.parse(rev) || 0);
  return { cloudId: row.id.toLowerCase(), name: cleanName(row.name), avatar: AVATARS.includes(row.avatar) ? row.avatar : AVATARS[0], progress: sanitizeProgress(raw), updatedAt: u, deleted: row.deleted === true, rev };
}
/** a child nobody has used yet: no name and nothing earned (the empty "Player 1" every new device starts with) */
export function isPristine(c) {
  const p = isObj(c.progress) ? c.progress : {}, r = isObj(p.rewards) ? p.rewards : {};
  return !cleanName(c.name) && !num(r.stars) && !Object.keys(isObj(r.stickers) ? r.stickers : {}).length
    && !Object.keys(isObj(p['quest.levels']) ? p['quest.levels'] : {}).length && !Object.keys(isObj(p['lessons.done']) ? p['lessons.done'] : {}).length
    && !p['games.beat'] && !p['games.stop'] && !p['games.match'] && !p['games.howlong'] && !num(p['myday.plays']);
}
/** hash of what is saved online for a child (used to see whether a child changed since the last sync) */
export const contentHash = (child) => hashOf(stable({ n: cleanName(child.name), a: child.avatar, p: sanitizeProgress(stripLocalOnly(child.progress)) }));

// ---------------------------------------------------------------- the plan
/**
 * local   [{id, name, avatar, progress, cloudId, updatedAt}]   the children on this device
 * remote  [fromRow(...)]                                        every row of the account (tombstones included)
 * meta    {confirmed, declined:[localId], skip:[cloudId], pendingTomb:[cloudId]}
 * max     most children on this device (MAX_PROFILES)
 * Returns {
 *   merge:    [{localId, cloudId, merged, localChanged, remoteChanged}]   the same child on both sides (also a pristine local child paired with the first account child)
 *   adopt:    [remoteChild]            account children that are new on this device (up to the free room)
 *   overflow: number                   account children that did not fit (they stay in the account)
 *   removeLocal: [localId]             children removed on another device ("also remove from every device")
 *   unlink:   [localId]                same, but it is the only child here: it stays, as a local child
 *   upload:   [{localId, cloudId, isNew}]   local children to create in (or re-create in) the account; cloudId is made with makeId()
 *   candidates: [localId]              local children that need the grown-up's yes before they are uploaded (first sign-in)
 *   tombstones: [cloudId]              children to mark deleted in the account
 *   forget:   [cloudId]                pendingTomb entries that need nothing (row not there / already deleted)
 *   purge:    [cloudId]                tombstones older than TOMBSTONE_DAYS (deleted for good)
 * }
 */
export function planSync({ local, remote, meta = {}, max = MAX_PROFILES, now = Date.now(), makeId }) {
  const declined = new Set(meta.declined || []), skip = new Set(meta.skip || []), pendTomb = new Set(meta.pendingTomb || []);
  const byCloud = new Map(); remote.forEach((r) => byCloud.set(r.cloudId, r));
  const plan = { merge: [], adopt: [], overflow: 0, removeLocal: [], unlink: [], upload: [], candidates: [], tombstones: [], forget: [], purge: [] };
  const live = remote.filter((r) => !r.deleted && !pendTomb.has(r.cloudId));
  const linked = new Set();
  let remaining = local.length;
  const doMerge = (l, r) => {
    const hasPics = !!(isObj(l.progress.customPics) && (l.progress.customPics.bg || l.progress.customPics.hour || l.progress.customPics.min));
    const merged = mergeChild(l, r, { hasPics });
    const localChanged = stable({ n: l.name, a: l.avatar, p: l.progress }) !== stable({ n: merged.name, a: merged.avatar, p: merged.progress });
    const remoteChanged = stable({ n: merged.name, a: merged.avatar, p: sanitizeProgress(stripLocalOnly(merged.progress)) }) !== stable({ n: r.name, a: r.avatar, p: r.progress });
    plan.merge.push({ localId: l.id, cloudId: r.cloudId, merged, localChanged, remoteChanged, linkNeeded: l.cloudId !== r.cloudId });
    linked.add(r.cloudId);
  };
  for (const l of local) {
    if (!l.cloudId) continue;
    const r = byCloud.get(l.cloudId);
    if (!r) { plan.upload.push({ localId: l.id, cloudId: l.cloudId, isNew: false }); linked.add(l.cloudId); continue; }
    linked.add(l.cloudId);
    if (r.deleted) { if (remaining > 1) { plan.removeLocal.push(l.id); remaining--; } else plan.unlink.push(l.id); continue; }
    if (pendTomb.has(l.cloudId)) continue;           // being removed from the account right now: leave it alone
    doMerge(l, r);
  }
  // a brand-new device has one empty child: the first child of the account takes that place
  const unlinkedLocal = local.filter((l) => !l.cloudId);
  const fresh = unlinkedLocal.length === 1 && local.length === 1 && isPristine(unlinkedLocal[0]);
  const todo = live.filter((r) => !linked.has(r.cloudId) && !skip.has(r.cloudId)).sort((x, y) => (x.name + x.cloudId < y.name + y.cloudId ? -1 : 1));
  if (fresh && todo.length) { doMerge(unlinkedLocal[0], todo.shift()); }
  const room = Math.max(0, max - remaining);
  plan.adopt = todo.slice(0, room); plan.overflow = Math.max(0, todo.length - room);
  // local children without an account id
  for (const l of unlinkedLocal) {
    if (plan.merge.some((m) => m.localId === l.id)) continue;
    if (isPristine(l)) continue;                    // nothing worth keeping yet
    if (!meta.confirmed) { plan.candidates.push(l.id); continue; }
    if (declined.has(l.id)) continue;
    plan.upload.push({ localId: l.id, cloudId: makeId ? makeId() : '', isNew: true });
  }
  // rows left in the account beyond what fits are not our business; deleting children
  for (const id of pendTomb) { const r = byCloud.get(id); if (r && !r.deleted) plan.tombstones.push(id); else plan.forget.push(id); }
  for (const r of remote) if (r.deleted && r.rev && now - Date.parse(r.rev) > TOMBSTONE_DAYS * 86400000 && !local.some((l) => l.cloudId === r.cloudId)) plan.purge.push(r.cloudId);
  return plan;
}
