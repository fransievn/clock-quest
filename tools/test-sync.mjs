// node tools/test-sync.mjs - the account sync's merge and planning logic (js/sync-core.js, pure, no network)
import { mergeProgress, mergeChild, planSync, toRow, fromRow, sanitizeProgress, isPristine, contentHash } from '../js/sync-core.js';
import * as P from '../js/pstore.js';
let fails = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const ss = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x));
const eq = (a, b) => ss(a) === ss(b);
let k = 0; const mk = () => { k++; const h = k.toString(16).padStart(12, '0'); return `00000000-0000-4000-8000-${h}`; };

// ---- random progress objects
let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const ri = (m) => Math.floor(rnd() * m), pickOf = (a) => a[ri(a.length)];
const STK = ['level1', 'level2', 'boat', 'kite', 'cat', 'cloud', 'bee'];
function randProgress() {
  const p = {};
  if (rnd() < 0.9) { const st = {}; STK.forEach((s) => { if (rnd() < 0.4) st[s] = 1000 + ri(500); }); const day = pickOf(['2026-12-01', '2026-12-02', '2026-12-03']); p.rewards = { stars: ri(200), stickers: st, theme: pickOf(['default', 'ocean', 'sunset']), lastDay: day, streak: 1 + ri(5), best: 5 + ri(9) }; }
  if (rnd() < 0.8) { p['quest.levels'] = {}; for (let i = 1; i <= 8; i++) if (rnd() < 0.5) p['quest.levels'][i] = { medal: ri(4), best: ri(25), plays: ri(10), last: ri(25) }; }
  if (rnd() < 0.5) p['quest.mistakes'] = { read: ri(9), compare: ri(9) };
  if (rnd() < 0.5) p['games.beat'] = { best: ri(30), last: ri(30), plays: ri(9) };
  if (rnd() < 0.4) p['games.match'] = { p6: { done: rnd() < 0.5, best: 8 + ri(20) } };
  if (rnd() < 0.5) p['lessons.done'] = { l1: 5000 + ri(100), l2: 6000 + ri(100) };
  if (rnd() < 0.5) p.look = pickOf(['default', 'heroes', 'space']);
  if (rnd() < 0.5) p.helpers = { quarters: rnd() < 0.5, halves: rnd() < 0.5 };
  if (rnd() < 0.3) p['myday.times'] = { wake: ri(1440) };
  if (rnd() < 0.3) p['myday.plays'] = ri(9);
  if (rnd() < 0.2) p.resetAt = 0;
  return p;
}
const stickers = (p) => Object.keys((p.rewards || {}).stickers || {}).sort().join(',');
const stars = (p) => (p.rewards || {}).stars || 0;

// 1. mergeProgress properties over many random pairs
let comm = 0, idem = 0, never = 0, total = 400, medalOk = 0, bestOk = 0;
for (let i = 0; i < total; i++) {
  const a = randProgress(), b = randProgress(), aAt = ri(5) * 10, bAt = ri(5) * 10;
  const ab = mergeProgress(a, b, { aAt, bAt }), ba = mergeProgress(b, a, { aAt: bAt, bAt: aAt });
  if (eq(ab, ba)) comm++;
  const counters = (x) => ({ s: stars(x), k: stickers(x), l: Object.keys(x['quest.levels'] || {}).map((q) => [q, x['quest.levels'][q].medal, x['quest.levels'][q].best]) });
  if (eq(mergeProgress(ab, ab, { aAt: 7, bAt: 7 }), ab) && eq(counters(mergeProgress(ab, a, { aAt: 99, bAt: 1 })), counters(ab)) && eq(counters(mergeProgress(b, ab, { aAt: 1, bAt: 99 })), counters(ab))) idem++;
  const hasAll = (x) => [...Object.keys((x.rewards || {}).stickers || {})].every((s) => ((ab.rewards || {}).stickers || {})[s]);
  if (stars(ab) >= stars(a) && stars(ab) >= stars(b) && hasAll(a) && hasAll(b)) never++;
  const lv = (x, key, f) => ((x['quest.levels'] || {})[key] || {})[f] || 0;
  let m = true, bb = true; for (let l = 1; l <= 8; l++) { if (lv(ab, l, 'medal') < Math.max(lv(a, l, 'medal'), lv(b, l, 'medal'))) m = false; if (lv(ab, l, 'best') < Math.max(lv(a, l, 'best'), lv(b, l, 'best'))) bb = false; }
  if (m) medalOk++; if (bb) bestOk++;
}
ok(comm === total, `merge(a,b) equals merge(b,a) for ${total} random pairs (${comm})`);
ok(idem === total, `merging a result with itself changes nothing (${idem}/${total})`);
ok(never === total, `never fewer stars or stickers than either side (${never}/${total})`);
ok(medalOk === total && bestOk === total, 'level medals and best scores never go down');

// 2. specific rules
const A = { rewards: { stars: 10, stickers: { boat: 500 }, theme: 'ocean', lastDay: '2026-12-01', streak: 3, best: 3 }, look: 'heroes', 'quest.mistakes': { read: 4 } };
const B = { rewards: { stars: 7, stickers: { kite: 600, boat: 300 }, theme: 'sunset', lastDay: '2026-12-02', streak: 1, best: 5 }, look: 'space', 'quest.mistakes': { read: 2, compare: 1 } };
const M = mergeProgress(A, B, { aAt: 100, bAt: 200 });
ok(M.rewards.stars === 10, 'stars: the larger');
ok(stickers(M) === 'boat,kite' && M.rewards.stickers.boat === 300, 'stickers: union, earlier date kept');
ok(M.rewards.theme === 'sunset' && M.look === 'space', 'preferences: the side changed last wins');
ok(M.rewards.lastDay === '2026-12-02' && M.rewards.streak === 1 && M.rewards.best === 5, 'streak follows the later day, best is the largest');
ok(M['quest.mistakes'].read === 4 && M['quest.mistakes'].compare === 1, 'mistake tallies: the larger count per category');
const R = mergeProgress({ rewards: { stars: 50, stickers: { boat: 1 } }, resetAt: 900 }, { rewards: { stars: 80, stickers: { kite: 1, boat: 1 } }, 'quest.levels': { 1: { medal: 3, best: 20, plays: 3 } }, resetAt: 0 }, { aAt: 1, bAt: 2 });
ok(R.rewards.stars === 50 && stickers(R) === 'boat' && !R['quest.levels'] && R.resetAt === 900, 'a later reset wins as a whole');
ok(eq(mergeProgress({}, {}), {}) && eq(mergeProgress(null, undefined), {}), 'junk and empty input are fine');
ok(Object.keys(mergeProgress(JSON.parse('{"__proto__":{"x":1},"a":1}'), {})).join() === 'a' && ({}).x === undefined, 'prototype pollution keys are ignored');
const L = mergeChild({ name: 'Mia', avatar: 'cat', progress: { look: 'heroes', customPics: { bg: true } }, updatedAt: 5 }, { name: 'Mia', avatar: 'cat', progress: { look: 'custom' }, updatedAt: 9 }, { hasPics: false });
ok(L.progress.look === 'heroes' && L.progress.customPics.bg === true, "a look of 'custom' from the account is not taken on a device without those pictures; local-only fields stay");
const L2 = mergeChild({ name: 'Mia', avatar: 'cat', progress: {}, updatedAt: 5 }, { name: 'Mia', avatar: 'cat', progress: { look: 'custom' }, updatedAt: 9 }, { hasPics: true });
ok(L2.progress.look === 'custom', "'custom' is taken when this device has the pictures");
const N = mergeChild({ name: 'Old', avatar: 'owl', progress: {}, updatedAt: 5 }, { name: 'New', avatar: 'fox', progress: {}, updatedAt: 9 });
ok(N.name === 'New' && N.avatar === 'fox' && N.updatedAt === 9, 'name and avatar: the side changed last wins');
ok(mergeChild({ name: '', avatar: 'owl', progress: {}, updatedAt: 99 }, { name: 'Zed', avatar: 'cat', progress: {}, updatedAt: 1 }).name === 'Zed', 'an empty name never replaces a real one');

// 3. rows: cloud data is untrusted
const row = toRow({ name: '  <b>Anna</b> the very long name  ', avatar: 'banana', progress: { rewards: { stars: 5, stickers: {} }, customPics: { bg: true }, 'parent.flags': { en: ['x'] } }, updatedAt: 777 }, mk());
ok(row.name.length <= P.NAME_MAX && !/[<>]/.test(row.name) && P.AVATARS.includes(row.avatar), 'toRow: name cleaned, bad avatar replaced');
ok(!('customPics' in row.progress) && !('parent.flags' in row.progress) && row.progress._u === 777 && row.deleted === false, 'toRow: device-only fields are not uploaded, stamp added');
ok(toRow({ name: 'x', avatar: 'owl', progress: { big: 'x'.repeat(100).repeat(2000).split('').slice(0, 1) , rewards: { stars: 1, stickers: {} } }, updatedAt: 1 }, mk()) !== null, 'toRow: small progress is fine');
const huge = {}; for (let i = 0; i < 40; i++) { huge['k' + i] = {}; for (let j = 0; j < 290; j++) huge['k' + i]['j' + j] = 'y'.repeat(399); }
ok(toRow({ name: 'x', avatar: 'owl', progress: huge, updatedAt: 1 }, mk()) === null, 'toRow: too big a progress is refused (null)');
const bad = fromRow({ id: 'NOT-A-UUID', name: 'x' });
ok(bad === null && fromRow(null) === null && fromRow('x') === null, 'fromRow: junk rows are dropped');
const fr = fromRow({ id: mk().toUpperCase(), name: '<script>alert(1)</script>Bob', avatar: 'hacker', progress: { rewards: { stars: 'lots', stickers: { 'a b': 1, ok: 2, evil: 'x' }, streak: -4 }, '__proto__': { z: 1 }, look: '../../x', _u: 4 }, deleted: 'yes', updated_at: '2026-12-01T10:00:00.123456+00:00' });
ok(fr && fr.name === 'scriptalert(1)/scriptBob'.slice(0, P.NAME_MAX) && !/[<>]/.test(fr.name), 'fromRow: name goes through cleanName (no angle brackets, 12 characters)');
ok(P.AVATARS.includes(fr.avatar) && fr.deleted === false && fr.updatedAt === 4, 'fromRow: avatar checked, deleted must be exactly true, stamp from _u');
ok(fr.progress.rewards.stars === 0 && Object.keys(fr.progress.rewards.stickers).join() === 'ok' && fr.progress.rewards.streak === 0 && !('look' in fr.progress) && !('_u' in fr.progress), 'fromRow: progress is reshaped (numbers, sticker ids, look) and the stamp removed');
const viaMigrate = P.migrate({ profiles: [{ name: fr.name, avatar: fr.avatar, progress: fr.progress, cloudId: fr.cloudId, updatedAt: fr.updatedAt }] });
ok(viaMigrate.profiles[0].cloudId === fr.cloudId.toLowerCase() && viaMigrate.profiles[0].updatedAt === 4, 'migrate() keeps cloudId (lower case) and updatedAt');
ok(!('cloudId' in P.migrate({ profiles: [{ id: 'a', cloudId: 'nope', updatedAt: 'x' }] }).profiles[0]), 'migrate() drops an invalid cloudId / updatedAt');

// 4. plans
const kid = (id, name, extra = {}) => Object.assign({ id, name, avatar: 'owl', progress: { rewards: { stars: 3, stickers: {}, streak: 1, best: 1, lastDay: '2026-12-01', theme: 'default' } }, cloudId: '', updatedAt: 10 }, extra);
const rem = (cloudId, name, extra = {}) => Object.assign({ cloudId, name, avatar: 'cat', progress: { rewards: { stars: 3, stickers: {}, streak: 1, best: 1, lastDay: '2026-12-01', theme: 'default' } }, updatedAt: 10, deleted: false, rev: '2026-12-10T10:00:00.000000+00:00' }, extra);
const NOW = Date.parse('2026-12-20T00:00:00Z');
let p = planSync({ local: [kid('l1', 'Mia'), kid('l2', 'Leo')], remote: [], meta: { confirmed: false }, now: NOW, makeId: mk });
ok(p.candidates.join() === 'l1,l2' && p.upload.length === 0 && p.adopt.length === 0, 'first sign-in, local only: both children wait for the grown-up\'s yes, nothing uploads');
p = planSync({ local: [kid('l1', 'Mia'), kid('l2', 'Leo')], remote: [], meta: { confirmed: true, declined: ['l2'] }, now: NOW, makeId: mk });
ok(p.upload.length === 1 && p.upload[0].localId === 'l1' && p.upload[0].isNew && P.isCloudId(p.upload[0].cloudId) && p.candidates.length === 0, 'after the yes: the ticked child uploads with a new cloudId, the declined one stays');
const ids = [mk(), mk()];
p = planSync({ local: [kid('l1', 'Mia')], remote: [rem(ids[0], 'Zoe'), rem(ids[1], 'Ann')], meta: { confirmed: false }, now: NOW, makeId: mk });
ok(p.adopt.length === 2 && p.adopt[0].name === 'Ann' && p.candidates.join() === 'l1', 'cloud only + local: account children are adopted (sorted), the local one waits for a yes');
p = planSync({ local: [kid('l1', '', { progress: {} })], remote: [rem(ids[0], 'Zoe'), rem(ids[1], 'Ann')], meta: { confirmed: false }, now: NOW, makeId: mk });
ok(p.merge.length === 1 && p.merge[0].localId === 'l1' && p.merge[0].merged.name === 'Ann' && p.adopt.length === 1 && p.candidates.length === 0, 'a new device\'s empty child is replaced by the first account child (no pointless question)');
ok(isPristine(kid('x', '', { progress: { rewards: { stars: 0, stickers: {} } } })) && !isPristine(kid('x', 'Mia')) && !isPristine(kid('x', '', { progress: { rewards: { stars: 1 } } })), 'isPristine: nameless with nothing earned');
const seven = Array.from({ length: 8 }, () => rem(mk(), 'c'));
p = planSync({ local: [kid('l1', 'Mia', { cloudId: mk() })], remote: seven, meta: { confirmed: true }, max: 6, now: NOW, makeId: mk });
ok(p.adopt.length === 5 && p.overflow === 3, 'over the limit: 5 adopted (6 - 1 here), 3 stay in the account');
p = planSync({ local: [kid('l1', 'Mia')], remote: seven, meta: { confirmed: true, skip: seven.slice(0, 7).map((r) => r.cloudId) }, max: 6, now: NOW, makeId: mk });
ok(p.adopt.length === 1 && p.overflow === 0, 'children removed from this device stay skipped');
const c1 = mk();
p = planSync({ local: [kid('l1', 'Mia', { cloudId: c1 }), kid('l2', 'Leo')], remote: [rem(c1, 'Mia', { deleted: true })], meta: { confirmed: true }, now: NOW, makeId: mk });
ok(p.removeLocal.join() === 'l1' && p.merge.length === 0, 'tombstone: the child is removed on this device');
p = planSync({ local: [kid('l1', 'Mia', { cloudId: c1 })], remote: [rem(c1, 'Mia', { deleted: true })], meta: { confirmed: true }, now: NOW, makeId: mk });
ok(p.removeLocal.length === 0 && p.unlink.join() === 'l1', 'tombstone for the only child here: it stays, unlinked');
p = planSync({ local: [kid('l1', 'Mia', { cloudId: c1 })], remote: [], meta: { confirmed: true }, now: NOW, makeId: mk });
ok(p.upload.length === 1 && p.upload[0].cloudId === c1 && !p.upload[0].isNew, 'a linked child whose row is gone is uploaded again under the same cloudId');
p = planSync({ local: [kid('l1', 'Mia', { cloudId: c1, progress: { rewards: { stars: 9, stickers: { a: 1 }, theme: 'default', lastDay: '', streak: 0, best: 0 } } })], remote: [rem(c1, 'Mia', { progress: { rewards: { stars: 4, stickers: { b: 1 }, theme: 'default', lastDay: '', streak: 0, best: 0 } } })], meta: { confirmed: true }, now: NOW, makeId: mk });
ok(p.merge.length === 1 && p.merge[0].localChanged && p.merge[0].remoteChanged && p.merge[0].merged.progress.rewards.stars === 9 && stickers(p.merge[0].merged.progress) === 'a,b', 'same child on two devices: both sides get the union (more stars, all stickers)');
const synced = p.merge[0].merged;
p = planSync({ local: [kid('l1', synced.name, { cloudId: c1, progress: synced.progress, updatedAt: synced.updatedAt, avatar: synced.avatar })], remote: [rem(c1, synced.name, { progress: fromRow(Object.assign(toRow({ progress: synced.progress, name: synced.name, avatar: synced.avatar, updatedAt: 1 }, c1), { updated_at: '2026-12-10T10:00:00+00:00' })).progress, avatar: synced.avatar })], meta: { confirmed: true }, now: NOW, makeId: mk });
ok(!p.merge[0].localChanged && !p.merge[0].remoteChanged, 'after a sync both sides are equal: the next sync changes nothing (no endless uploads)');
p = planSync({ local: [kid('l1', 'Mia', { cloudId: c1 })], remote: [rem(c1, 'Mia'), rem(ids[0], 'Old', { deleted: true, rev: '2026-10-01T00:00:00+00:00' }), rem(ids[1], 'New', { deleted: true, rev: '2026-12-15T00:00:00+00:00' })], meta: { confirmed: true, pendingTomb: [c1, 'gone'] }, now: NOW, makeId: mk });
ok(p.tombstones.join() === c1 && p.forget.join() === 'gone' && p.merge.length === 0, 'pending tombstones: sent for rows that exist, dropped for the rest, the child itself is left alone');
ok(p.purge.join() === ids[0], 'tombstones older than 30 days are deleted for good');
// cloudId assignment
const a1 = planSync({ local: [kid('l1', 'A'), kid('l2', 'B')], remote: [], meta: { confirmed: true }, makeId: mk }).upload.map((u) => u.cloudId);
ok(a1.length === 2 && a1[0] !== a1[1] && a1.every(P.isCloudId), 'cloudIds are unique valid uuids');
ok(contentHash(kid('a', 'Mia')) === contentHash(kid('b', 'Mia', { cloudId: mk(), updatedAt: 99 })) && contentHash(kid('a', 'Mia')) !== contentHash(kid('a', 'Mio')), 'contentHash ignores ids and stamps, sees real changes');
ok(eq(sanitizeProgress({ a: [1, 2, { b: 3 }], c: null, d: undefined, e: NaN }), { a: [1, 2, { b: 3 }] }), 'sanitizeProgress drops null/NaN/undefined');

console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
