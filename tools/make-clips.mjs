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
  // round 2: lesson narration, My day questions, How long until. Columns 4 and 5 are what was sent to the voice
  // (numbers as words; Afrikaans 'horlosie' spelled 'horloo-sie', the plain spelling came out Dutch).
  ["howlong.q", "How long until", "Hoe lank tot", "How long until...", "Hoe lank tot..."],
  ["lesson.hands1", "This is a clock. It has two hands.", "Dit is 'n horlosie. Dit het twee wysers.", "This is a clock. It has two hands.", "Dit is 'n horloo-sie. Dit het twee wysers."],
  ["lesson.hands4", "Watch! When the long hand goes all the way round, the short hand moves to the next number.", "Kyk! As die lang wyser heeltemal rond gaan, skuif die kort wyser na die volgende getal.", "Watch! When the long hand goes all the way round, the short hand moves to the next number.", "Kyk! As die lang wyser heeltemal rond gaan, skuif die kort wyser na die volgende getal."],
  ["lesson.tapShort", "Tap the short hand.", "Tik op die kort wyser.", "Tap the short hand.", "Tik op die kort wyser."],
  ["lesson.tapLong", "Tap the long hand.", "Tik op die lang wyser.", "Tap the long hand.", "Tik op die lang wyser."],
  ["lesson.hands7", "Well done! The short hand shows the hour. The long hand shows the minutes.", "Mooi so! Die kort wyser wys die uur. Die lang wyser wys die minute.", "Well done! The short hand shows the hour. The long hand shows the minutes.", "Mooi so! Die kort wyser wys die uur. Die lang wyser wys die minute."],
  ["lesson.oc1", "The long hand points straight up, to the 12. Listen to the time.", "Die lang wyser wys reguit op, na die 12. Luister hoe laat dit is.", "The long hand points straight up, to the twelve. Listen to the time.", "Die lang wyser wys reguit op, na die twaalf. Luister hoe laat dit is."],
  ["lesson.oc2", "The long hand is still on the 12. The short hand moves to the 7.", "Die lang wyser is nog op die 12. Die kort wyser skuif na die 7.", "The long hand is still on the twelve. The short hand moves to the seven.", "Die lang wyser is nog op die twaalf. Die kort wyser skuif na die sewe."],
  ["lesson.another", "Here is another one.", "Hier is nog een.", "Here is another one.", "Hier is nog een."],
  ["lesson.oc6", "Wonderful! When the long hand is on the 12, the short hand tells the hour.", "Wonderlik! As die lang wyser op die 12 is, wys die kort wyser die uur.", "Wonderful! When the long hand is on the twelve, the short hand tells the hour.", "Wonderlik! As die lang wyser op die twaalf is, wys die kort wyser die uur."],
  ["lesson.half1", "The long hand goes half way round the clock.", "Die lang wyser gaan halfpad om die horlosie.", "The long hand goes half way round the clock.", "Die lang wyser gaan halfpad om die horloo-sie."],
  ["lesson.half2", "Now it points to the 6. That is 30 minutes.", "Nou wys dit na die 6. Dit is 30 minute.", "Now it points to the six. That is thirty minutes.", "Nou wys dit na die ses. Dit is dertig minute."],
  ["lesson.listen", "Listen to how we say this time.", "Luister hoe ons hierdie tyd sê.", "Listen to how we say this time.", "Luister hoe ons hierdie tyd sê."],
  ["lesson.half4", "Look at the short hand. It is half way between two numbers.", "Kyk na die kort wyser. Dit is halfpad tussen twee getalle.", "Look at the short hand. It is half way between two numbers.", "Kyk na die kort wyser. Dit is halfpad tussen twee getalle."],
  ["lesson.half8", "Super! Half an hour is 30 minutes.", "Wonderlik! 'n Halfuur is 30 minute.", "Super! Half an hour is thirty minutes.", "Wonderlik! 'n Halfuur is dertig minute."],
  ["lesson.q1", "A quarter of an hour is 15 minutes. The long hand goes a quarter of the way round.", "'n Kwartier is 15 minute. Die lang wyser gaan 'n kwart van die pad om.", "A quarter of an hour is fifteen minutes. The long hand goes a quarter of the way round.", "'n Kwartier is vyftien minute. Die lang wyser gaan 'n kwart van die pad om."],
  ["lesson.q3", "Now the long hand goes three quarters of the way round.", "Nou gaan die lang wyser drie kwart van die pad om.", "Now the long hand goes three quarters of the way round.", "Nou gaan die lang wyser drie kwart van die pad om."],
  ["lesson.q8", "Fantastic! Now you know the quarters.", "Fantasties! Nou ken jy die kwarte.", "Fantastic! Now you know the quarters.", "Fantasties! Nou ken jy die kwarte."],
  ["lesson.f1", "Every number on the clock means five more minutes.", "Elke getal op die horlosie beteken vyf minute meer.", "Every number on the clock means five more minutes.", "Elke getal op die horloo-sie beteken vyf minute meer."],
  ["lesson.f3", "The long hand points to the 4. Count in fives: 5, 10, 15, 20.", "Die lang wyser wys na die 4. Tel in vywe: 5, 10, 15, 20.", "The long hand points to the four. Count in fives: five, ten, fifteen, twenty.", "Die lang wyser wys na die vier. Tel in vywe: vyf, tien, vyftien, twintig."],
  ["lesson.f7", "Well done! Counting in fives is quick.", "Mooi so! Dit is vinnig om in vywe te tel.", "Well done! Counting in fives is quick.", "Mooi so! Dit is vinnig om in vywe te tel."],
  ["lesson.e1", "Between two numbers there are little marks. Each mark is one minute.", "Tussen twee getalle is daar klein merkies. Elke merkie is een minuut.", "Between two numbers there are little marks. Each mark is one minute.", "Tussen twee getalle is daar klein merkies. Elke merkie is een minuut."],
  ["lesson.e2", "The long hand passes three little marks. That is three minutes.", "Die lang wyser gaan verby drie klein merkies. Dit is drie minute.", "The long hand passes three little marks. That is three minutes.", "Die lang wyser gaan verby drie klein merkies. Dit is drie minute."],
  ["lesson.e3", "First count in fives. Then count the little marks.", "Tel eers in vywe. Tel dan die klein merkies.", "First count in fives. Then count the little marks.", "Tel eers in vywe. Tel dan die klein merkies."],
  ["lesson.e8", "Brilliant! You can read every minute.", "Briljant! Jy kan elke minuut lees.", "Brilliant! You can read every minute.", "Briljant! Jy kan elke minuut lees."],
  ["explain.look","Let us look at this together.","Kom ons kyk saam hiernaan.","Let us look at this together.","Kom ons kyk saam hiernaan."],
  ["explain.swapped","You mixed up the two hands. The long hand shows the minutes.","Jy het die twee wysers deurmekaar gekry. Die lang wyser wys die minute.","You mixed up the two hands. The long hand shows the minutes.","Jy het die twee wysers deurmekaar gekry. Die lang wyser wys die minute."],
  ["explain.long","Look at the long hand.","Kyk na die lang wyser.","Look at the long hand.","Kyk na die lang wyser."],
  ["explain.short","Look at the short hand.","Kyk na die kort wyser.","Look at the short hand.","Kyk na die kort wyser."],
  ["explain.hour","The short hand shows the hour.","Die kort wyser wys die uur.","The short hand shows the hour.","Die kort wyser wys die uur."],
  ["explain.minutes","The long hand shows the minutes.","Die lang wyser wys die minute.","The long hand shows the minutes.","Die lang wyser wys die minute."],
  ["explain.slow","The short hand moves slowly. It is not at the next number yet.","Die kort wyser beweeg stadig. Dit is nog nie by die volgende getal nie.","The short hand moves slowly. It is not at the next number yet.","Die kort wyser beweeg stadig. Dit is nog nie by die volgende getal nie."],
  ["explain.try","Now you try.","Nou probeer jy.","Now you try.","Nou probeer jy."],
  ["praise.exact","That's exactly right!","Presies reg!","That's exactly right!","Presies reg!"],
  ["praise.star","You're a clock star!","Jy is 'n horlosie-ster!","You're a clock star!","Jy is 'n horloo-sie-ster!"],
  ["praise.fantastic","Fantastic!","Fantasties!","Fantastic!","Fantasties!"],
  ["praise.going","Keep going, you're doing great!","Hou so aan, jy doen goed!","Keep going, you're doing great!","Hou so aan, jy doen goed!"],
  ["praise.wow","Wow, well done!","Sjoe, mooi so!","Wow, well done!","Sjoe, mooi so!"],
  ["praise.first","Right the first time!","Reg met die eerste poging!","Right the first time!","Reg met die eerste poging!"],
  ["praise.worked","You worked it out!","Jy het dit uitgewerk!","You worked it out!","Jy het dit uitgewerk!"],
  ["praise.three","Three in a row!","Drie op ’n ry!","Three in a row!","Drie op 'n ry!"],
  ["praise.five","Five in a row! Amazing!","Vyf op ’n ry! Fantasties!","Five in a row! Amazing!","Vyf op 'n ry! Fantasties!"],
  ["praise.level","You finished the level!","Jy het die vlak klaargemaak!","You finished the level!","Jy het die vlak klaargemaak!"],
  ["myday.wake", "Set the clock to when you wake up.", "Stel die horlosie op die tyd wanneer jy opstaan.", "Set the clock to when you wake up.", "Stel die horloo-sie op die tyd wanneer jy opstaan."],
  ["myday.breakfast", "Set the clock to when you have breakfast.", "Stel die horlosie op die tyd wanneer jy ontbyt eet.", "Set the clock to when you have breakfast.", "Stel die horloo-sie op die tyd wanneer jy ontbyt eet."],
  ["myday.school", "Set the clock to when school starts.", "Stel die horlosie op die tyd wanneer skool begin.", "Set the clock to when school starts.", "Stel die horloo-sie op die tyd wanneer skool begin."],
  ["myday.lunch", "Set the clock to when you have lunch.", "Stel die horlosie op die tyd wanneer jy middagete eet.", "Set the clock to when you have lunch.", "Stel die horloo-sie op die tyd wanneer jy middagete eet."],
  ["myday.home", "Set the clock to when you get home.", "Stel die horlosie op die tyd wanneer jy by die huis kom.", "Set the clock to when you get home.", "Stel die horloo-sie op die tyd wanneer jy by die huis kom."],
  ["myday.supper", "Set the clock to when you have supper.", "Stel die horlosie op die tyd wanneer jy aandete eet.", "Set the clock to when you have supper.", "Stel die horloo-sie op die tyd wanneer jy aandete eet."],
  ["myday.bath", "Set the clock to when you have a bath.", "Stel die horlosie op die tyd wanneer jy bad.", "Set the clock to when you have a bath.", "Stel die horloo-sie op die tyd wanneer jy bad."],
  ["myday.bed", "Set the clock to when you go to bed.", "Stel die horlosie op die tyd wanneer jy gaan slaap.", "Set the clock to when you go to bed.", "Stel die horloo-sie op die tyd wanneer jy gaan slaap."],
];
for (const [id, e, a, se, sa] of UI) {
  clips.push({ id: `ui_${id}`, lang: 'en', text: e, say: se || e, group: 'ui', final: true });
  clips.push({ id: `ui_${id}`, lang: 'af', text: a, say: sa || a, group: 'ui', final: true });
}

for (const c of clips) c.file = `audio/${c.lang}/${c.id}.mp3`;

// Other languages (lang-src/voice-plan.json): listed once their recording exists. Kept small: id, lang, text, group.
{
  const { readFileSync, existsSync } = await import('node:fs');
  const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pf = join(root, 'lang-src', 'voice-plan.json');
  if (existsSync(pf)) { const full = new Map(); for (const c of JSON.parse(readFileSync(pf, 'utf8')).clips) { const k = c.lang; full.set(k, (full.get(k) || []).concat(c)); }
    for (const [lang, list] of full) { const have = list.filter((c) => existsSync(join(root, 'audio', lang, c.id + '.mp3')));
      // a language is only switched on when it is complete; a half-recorded one would mix recorded and device voices
      if (have.length === list.length) for (const c of list) clips.push({ id: c.id, lang: c.lang, text: c.text, group: c.group, file: `audio/${c.lang}/${c.id}.mp3` });
      else if (have.length) console.log(`(${lang}: ${have.length}/${list.length} recorded, not listed yet)`); } }
}

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'clips.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ version: 1, clips }, null, 1) + '\n');
const count = (l) => clips.filter((c) => c.lang === l).length;
console.log(`wrote ${out}: ${clips.length} clips (en ${count('en')}, af ${count('af')})`);
