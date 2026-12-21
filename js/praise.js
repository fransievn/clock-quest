/* praise.js - the encouraging message after a right answer (one system for Quest, games, lessons, My day, How long until, Two players).
 *   const p = praise.give({streak, first, helped}, {speak: true, onEnd})   -> {id, key, text}
 * The text shown and the line spoken are the same string (a say.* key), so every line can be recorded. Streak ones replace the
 * normal message for that answer. Speech uses the normal voice queue (stopped when the child moves on) and honours the sound setting. */
import { t, addStrings } from './i18n.js';
import { voice } from './voice.js';
import * as Q from './qlogic.js';

addStrings({
  'say.praise.exact': { en: "That's exactly right!", af: 'Presies reg!' },
  'say.praise.star': { en: "You're a clock star!", af: "Jy is 'n horlosie-ster!" },
  'say.praise.fantastic': { en: 'Fantastic!', af: 'Fantasties!' },
  'say.praise.going': { en: "Keep going, you're doing great!", af: 'Hou so aan, jy doen goed!' },
  'say.praise.wow': { en: 'Wow, well done!', af: 'Sjoe, mooi so!' },
  'say.praise.first': { en: 'Right the first time!', af: 'Reg met die eerste poging!' },
  'say.praise.worked': { en: 'You worked it out!', af: 'Jy het dit uitgewerk!' },
  'say.praise.three': { en: 'Three in a row!', af: 'Drie op ’n ry!' },
  'say.praise.five': { en: 'Five in a row! Amazing!', af: 'Vyf op ’n ry! Fantasties!' },
  'say.praise.level': { en: 'You finished the level!', af: 'Jy het die vlak klaargemaak!' },
});
const KEY = { c1: 'say.correct1', c2: 'say.correct2', c3: 'say.correct3', c4: 'say.correct4', c5: 'say.correct5', exact: 'say.praise.exact', star: 'say.praise.star', fantastic: 'say.praise.fantastic', going: 'say.praise.going', wow: 'say.praise.wow', first: 'say.praise.first', worked: 'say.praise.worked', three: 'say.praise.three', five: 'say.praise.five' };
const recent = [];
export function give(ctx = {}, { speak = true, onEnd } = {}) {
  const id = Q.pickPraise(Object.assign({}, ctx, { recent }));
  recent.push(id); if (recent.length > 6) recent.shift();
  const key = KEY[id];
  if (speak) voice.sayKey(key, onEnd ? { onEnd } : {});
  return { id, key, text: t(key) };
}
export const level = (speak = true) => { const key = 'say.praise.level'; if (speak) voice.sayKey(key); return { id: 'level', key, text: t(key) }; };
export const praise = { give, level };
