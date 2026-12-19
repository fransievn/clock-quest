// Single source of truth for every recorded voice clip.
// Run:  node tools/make-clips.mjs   ->  writes audio/clips.json
//
// The app never records a full sentence per time. It plays 2 clips back to back:
//   clock talk  : [past_N | to_N] + h_H        e.g. "quarter past" + "three"
//                 oclock_H                     e.g. "three o'clock"
//   digital talk: hs_H + m_NN                  e.g. "three" + "oh five"
// 12 hours x 60 minutes = 720 times per language from ~155 clips.
//
// Fields per clip:
//   id     stable id, also the file name:  audio/<lang>/<id>.mp3
//   lang   "en" | "af"
//   text   what the app shows on screen for this clip (lower case, no full stop)
//   say    the exact text sent to the speech engine for this clip
//   group  clips with the same group are recorded together as one list and cut apart
//   final  true = the clip ends a sentence (falling voice), false = more follows

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const EN_ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = { 20: 'twenty', 30: 'thirty', 40: 'forty', 50: 'fifty' };
function en(n) {
  if (n < 20) return EN_ONES[n];
  const t = Math.floor(n / 10) * 10, o = n % 10;
  return o ? `${EN_TENS[t]}-${EN_ONES[o]}` : EN_TENS[t];
}

const AF_ONES = ['', 'een', 'twee', 'drie', 'vier', 'vyf', 'ses', 'sewe', 'agt', 'nege', 'tien',
  'elf', 'twaalf', 'dertien', 'veertien', 'vyftien', 'sestien', 'sewentien', 'agtien', 'negentien'];
const AF_TENS = { 20: 'twintig', 30: 'dertig', 40: 'veertig', 50: 'vyftig' };
function af(n) {
  if (n < 20) return AF_ONES[n];
  const t = Math.floor(n / 10) * 10, o = n % 10;
  return o ? `${AF_ONES[o]}-en-${AF_TENS[t]}` : AF_TENS[t];
}
// "drie-uur" but "vieruur": hyphen only where two vowels would meet.
const AF_UUR = ['', 'eenuur', 'twee-uur', 'drie-uur', 'vieruur', 'vyfuur', 'sesuur', 'sewe-uur',
  'agtuur', 'nege-uur', 'tienuur', 'elfuur', 'twaalfuur'];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const clips = [];
const add = (lang, id, text, group, final, say) =>
  clips.push({ id, lang, text, say: say ?? cap(text) + (final ? '.' : '...'), group, final });

// ---------- English ----------
for (let h = 1; h <= 12; h++) add('en', `oclock_${h}`, `${en(h)} o'clock`, 'oclock', true);
for (let n = 1; n <= 30; n++) {
  const t = n === 15 ? 'quarter past' : n === 30 ? 'half past' : n === 1 ? 'one minute past'
    : n % 5 === 0 ? `${en(n)} past` : `${en(n)} minutes past`;
  add('en', `past_${n}`, t, 'past', false);
}
for (let n = 1; n <= 29; n++) {
  const t = n === 15 ? 'quarter to' : n === 1 ? 'one minute to'
    : n % 5 === 0 ? `${en(n)} to` : `${en(n)} minutes to`;
  add('en', `to_${n}`, t, 'to', false);
}
for (let h = 1; h <= 12; h++) add('en', `h_${h}`, en(h), 'h', true);
for (let h = 1; h <= 12; h++) add('en', `hs_${h}`, en(h), 'hs', false);
for (let m = 1; m <= 59; m++) {
  add('en', `m_${String(m).padStart(2, '0')}`, m < 10 ? `oh ${en(m)}` : en(m), 'm', true);
}

// ---------- Afrikaans ----------
for (let h = 1; h <= 12; h++) add('af', `oclock_${h}`, AF_UUR[h], 'oclock', true, `${cap(af(h))}-uur.`);
for (let n = 1; n <= 30; n++) {
  // NOTE: past_30 is "half" and is followed by the NEXT hour: 3:30 = "half vier".
  const t = n === 15 ? 'kwart oor' : n === 30 ? 'half' : n === 1 ? 'een minuut oor'
    : n % 5 === 0 ? `${af(n)} oor` : `${af(n)} minute oor`;
  add('af', `past_${n}`, t, 'past', false);
}
for (let n = 1; n <= 29; n++) {
  const t = n === 15 ? 'kwart voor' : n === 1 ? 'een minuut voor'
    : n % 5 === 0 ? `${af(n)} voor` : `${af(n)} minute voor`;
  add('af', `to_${n}`, t, 'to', false);
}
for (let h = 1; h <= 12; h++) add('af', `h_${h}`, af(h), 'h', true);
for (let h = 1; h <= 12; h++) add('af', `hs_${h}`, af(h), 'hs', false);
for (let m = 1; m <= 59; m++) {
  add('af', `m_${String(m).padStart(2, '0')}`, m < 10 ? `nul ${af(m)}` : af(m), 'm', true);
}

// ---------- Whole sentences (recorded one by one, never cut) ----------
const UI = [
  ['welcome', "Hello! Let's learn to tell the time!", 'Hallo! Kom ons leer om die tyd te lees!'],
  ['whattime', 'What time is it?', 'Hoe laat is dit?'],
  ['setclock', 'Set the clock to', 'Stel die horlosie op'],
  ['itis', 'It is', 'Dit is'],
  ['listen', 'Listen carefully.', 'Luister mooi.'],
  ['correct1', 'Well done!', 'Mooi so!'],
  ['correct2', 'Great job!', 'Baie goed!'],
  ['correct3', 'You got it!', 'Jy het dit!'],
  ['correct4', 'Super!', 'Uitstekend!'],
  ['correct5', 'Brilliant!', 'Skitterend!'],
  ['try1', 'Try again.', 'Probeer weer.'],
  ['try2', 'Almost! Have another go.', 'Amper! Probeer nog een keer.'],
  ['try3', 'Not quite.', 'Nie heeltemal nie.'],
  ['hint_minute', 'Look at the long hand.', 'Kyk na die lang wyser.'],
  ['hint_hour', 'Look at the short hand.', 'Kyk na die kort wyser.'],
  ['hint_swapped', 'Oops, the hands are swapped.', 'Oeps, die wysers is omgeruil.'],
  ['minute_right', 'The long hand is right. Now fix the short hand.', 'Die lang wyser is reg. Maak nou die kort wyser reg.'],
  ['hour_right', 'The short hand is right. Now fix the long hand.', 'Die kort wyser is reg. Maak nou die lang wyser reg.'],
  ['long_hand', 'The long hand shows the minutes.', 'Die lang wyser wys die minute.'],
  ['short_hand', 'The short hand shows the hours.', 'Die kort wyser wys die ure.'],
  ['showme', 'Let me show you.', 'Kom ek wys jou.'],
  ['go', 'Ready, steady, go!', 'Een, twee, drie, gaan!'],
  ['timeup', "Time's up!", 'Die tyd is verby!'],
  ['levelup', 'Level complete!', 'Vlak voltooi!'],
  ['newsticker', 'You won a new sticker!', "Jy het 'n nuwe plakker gewen!"],
  ['newrecord', 'A new high score!', "'n Nuwe rekord!"],
  ['count5', "Let's count in fives.", 'Kom ons tel in vywe.'],
];
for (const [id, e, a] of UI) {
  clips.push({ id: `ui_${id}`, lang: 'en', text: e, say: e, group: 'ui', final: true });
  clips.push({ id: `ui_${id}`, lang: 'af', text: a, say: a, group: 'ui', final: true });
}

for (const c of clips) c.file = `audio/${c.lang}/${c.id}.mp3`;

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'clips.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ version: 1, clips }, null, 1) + '\n');
const count = (l) => clips.filter((c) => c.lang === l).length;
console.log(`wrote ${out}: ${clips.length} clips (en ${count('en')}, af ${count('af')})`);
