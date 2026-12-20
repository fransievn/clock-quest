// node tools/test-profiles.mjs - storage migration for several children (js/pstore.js, pure)
import * as P from '../js/pstore.js';
let fails = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
let k = 0; const makeId = () => 'id' + (++k);

// 1. old shape in -> new shape out, progress preserved
const oldShape = { settings: { lang: 'af', sfxVol: 0.4 }, progress: { rewards: { stars: 42, stickers: { owl: 1 } }, 'quest.levels': { 1: { medal: 3, best: 24, plays: 2 } } } };
const snapshot = JSON.stringify(oldShape.progress);
const m = P.migrate(oldShape, { makeId });
ok(Array.isArray(m.profiles) && m.profiles.length === 1, 'old shape becomes exactly one profile');
ok(JSON.stringify(m.profiles[0].progress) === snapshot, 'old progress is kept unchanged inside the first profile');
ok(m.profiles[0].name === '' && P.AVATARS.includes(m.profiles[0].avatar), 'first profile: no name yet (shown as Player 1), valid avatar');
ok(m.active === m.profiles[0].id, 'the first profile is active');
ok(m.settings.lang === 'af' && m.settings.sfxVol === 0.4, 'settings are kept');
ok(!('progress' in m), 'the old top-level progress key is gone');

// 2. nothing saved / junk
for (const junk of [null, undefined, 5, 'x', [], { profiles: [] }, { profiles: 'no' }, { progress: 7 }]) {
  const r = P.migrate(junk, { makeId });
  ok(r.profiles.length === 1 && typeof r.profiles[0].progress === 'object' && r.active === r.profiles[0].id, 'junk input repaired: ' + JSON.stringify(junk));
}

// 3. second child starts empty and is separate
const two = P.migrate(oldShape, { makeId });
const b = P.addProfile(two, { name: '  Mia  ', avatar: 'cat' }, { makeId });
ok(b && b.name === 'Mia' && b.avatar === 'cat', 'second child added (name trimmed)');
ok(Object.keys(b.progress).length === 0, 'second child starts with empty progress');
b.progress.rewards = { stars: 3 };
ok(two.profiles[0].progress.rewards.stars === 42, 'first child is not touched by the second child');
ok(P.switchTo(two, b.id) && P.activeProfile(two).id === b.id, 'switching makes the other child active');
ok(!P.switchTo(two, 'nope') && P.activeProfile(two).id === b.id, 'switching to an unknown id is refused');

// 4. already new shape survives a second migrate (idempotent), through JSON
const again = P.migrate(JSON.parse(JSON.stringify(two)), { makeId });
ok(JSON.stringify(again) === JSON.stringify(two), 'migrating the new shape again changes nothing');

// 5. limits and edits
const many = P.migrate(null, { makeId });
while (P.addProfile(many, { name: 'x' }, { makeId })) { /* fill up */ }
ok(many.profiles.length === P.MAX_PROFILES, 'at most ' + P.MAX_PROFILES + ' children');
ok(new Set(many.profiles.map((p) => p.id)).size === many.profiles.length, 'ids are unique');
ok(P.cleanName('A'.repeat(40)).length === P.NAME_MAX, 'names are cut at ' + P.NAME_MAX + ' characters');
ok(P.cleanName('<b>Hi</b>\n\t there') === 'bHi/b there', 'angle brackets and control characters are removed');
ok(P.renameProfile(many, many.profiles[1].id, 'Zed') && many.profiles[1].name === 'Zed', 'rename works');
ok(P.setAvatar(many, many.profiles[1].id, 'robot') && !P.setAvatar(many, many.profiles[1].id, 'banana'), 'avatar must be one of the eight');
many.active = many.profiles[3].id;
const gone = many.profiles[3].id;
ok(P.removeProfile(many, gone) && many.profiles.length === P.MAX_PROFILES - 1 && many.active === many.profiles[0].id, 'removing the active child makes the first child active');
const solo = P.migrate(null, { makeId });
ok(!P.removeProfile(solo, solo.profiles[0].id) && solo.profiles.length === 1, 'the last child cannot be removed');

// 6. half-broken new shape: duplicate ids, bad avatar, missing progress, bad active
const broken = P.migrate({ settings: {}, profiles: [{ id: 'a', name: 'A', avatar: 'zzz' }, { id: 'a', name: 'B', progress: { x: 1 } }, 'junk'], active: 'gone' }, { makeId });
ok(broken.profiles.length === 2 && broken.profiles[0].id !== broken.profiles[1].id, 'duplicate ids and junk entries repaired');
ok(P.AVATARS.includes(broken.profiles[0].avatar) && typeof broken.profiles[0].progress === 'object', 'bad avatar and missing progress repaired');
ok(broken.active === broken.profiles[0].id, 'unknown active id falls back to the first child');

console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
