# Clock Quest — round 2 plan (21 languages + the second-round features)

Read `PLAN.md` first: it describes the app as it stands. This file adds to it.

**Rules for everyone building this round**

- Work in the folder as it is, on the checked-out branch `round-2`. **Never run `git commit`,
  `git push`, `gh`, or anything that publishes.** The live site must not change.
- Static site, ES modules, no framework, no build step, no CDN, no web fonts, no network
  calls except the app's own files.
- Each `js/*.js` file keeps its API comment at the top up to date.
- Do not touch `audio/` (recorded clips), `tools/make-clips.mjs`, `tools/voice-*`.
- Child-facing text: short, warm, simple words. No slang that a 6-year-old would not know.

---

## R1. Languages

22 languages: the 20 most spoken in the world (Ethnologue 2025, total speakers) plus Afrikaans
and Dutch (added because the user's keyword research shows Dutch as the third-largest search
market for learning to tell the time).

| Code | Language | Native name | Dir | Script | Device voice tags (best first) |
|---|---|---|---|---|---|
| en | English | English | ltr | latn | recorded clips |
| af | Afrikaans | Afrikaans | ltr | latn | recorded clips |
| zh | Mandarin Chinese (Simplified) | 中文 | ltr | hans | zh-CN, cmn-CN, zh |
| hi | Hindi | हिन्दी | ltr | deva | hi-IN, hi |
| es | Spanish | Español | ltr | latn | es-ES, es-MX, es-US, es |
| ar | Standard Arabic | العربية | rtl | arab | ar-SA, ar-001, ar |
| fr | French | Français | ltr | latn | fr-FR, fr-CA, fr |
| bn | Bengali | বাংলা | ltr | beng | bn-IN, bn-BD, bn |
| pt | Portuguese (Brazil) | Português | ltr | latn | pt-BR, pt-PT, pt |
| ru | Russian | Русский | ltr | cyrl | ru-RU, ru |
| id | Indonesian | Bahasa Indonesia | ltr | latn | id-ID, id |
| ur | Urdu | اردو | rtl | arab | ur-PK, ur-IN, ur |
| de | German | Deutsch | ltr | latn | de-DE, de |
| ja | Japanese | 日本語 | ltr | jpan | ja-JP, ja |
| pcm | Nigerian Pidgin | Naijá | ltr | latn | pcm-NG, en-NG, en-GB, en |
| arz | Egyptian Arabic | مصري | rtl | arab | ar-EG, ar |
| mr | Marathi | मराठी | ltr | deva | mr-IN, mr |
| vi | Vietnamese | Tiếng Việt | ltr | latn | vi-VN, vi |
| te | Telugu | తెలుగు | ltr | telu | te-IN, te |
| ha | Hausa | Hausa | ltr | latn | ha-NG, ha |
| tr | Turkish | Türkçe | ltr | latn | tr-TR, tr |
| nl | Dutch | Nederlands | ltr | latn | nl-NL, nl-BE, nl |

### R1.1 Language pack contract — `js/lang/<code>.js`

```js
export default {
  code: 'de', name: 'Deutsch', english: 'German', dir: 'ltr', script: 'latn',
  speech: ['de-DE', 'de'],          // device voice tags to look for, best first
  joiner: ' ',                      // put between time segments on screen ('' for zh and ja)
  strings: { 'app.title': '…', … }, // EVERY key in lang-src/all.json, same {placeholders}
  time(h12, m, style, h24) {        // h12 1..12, m 0..59, style 'clock'|'digital', h24 0..23
    return [{ text: 'Viertel nach', role: 'minute' }, { text: 'drei', role: 'hour' }];
  },
};
```

- `role` is `'hour'`, `'minute'`, `'both'` or `'other'` (small words that belong to neither
  hand). The hour segment is coloured coral and lights the short hand; the minute segment is
  blue and lights the long hand. Split the phrase so that each number or number-word group
  has the right role; glue words go with the part they belong to, or are `'other'`.
- A segment may carry `reading` (shown small under it): hiragana for Japanese, pinyin for
  Mandarin. Nowhere else.
- `time()` is pure (no DOM, no imports) and must return a natural, correct phrase for all
  720 times in both styles. **`clock` style is how a person says it** (quarter past, half,
  quarter to, minutes past, minutes to). **`digital` style reads hour then minutes** in order.
- Words, not digits, in `time()` text — except Japanese and Mandarin, which use the normal
  written form (`3時15分`, `三点一刻`) plus `reading`.
- Use the form a parent or primary-school teacher would use with a young child; where a
  language has a common spoken shortcut for quarter/half (Hindi सवा/साढ़े/पौने, German halb,
  Russian половина + genitive), use it.
- `strings` values keep every `{placeholder}` exactly; keep the tone short and warm. Names of
  the app: keep "Clock Quest" unless the language has an obvious friendly equivalent.
- `say.*` keys are the sentences Tik speaks aloud; write them to sound right when spoken.
- Each pack ends with a comment block `/* REVIEW: … */` listing anything the writer was not
  sure of (dialect choices, uncertain words), so a native speaker can check those first.

### R1.2 Anchor examples (clock style unless marked)

These show the pattern expected. If you are confident one is wrong, use the right form and
say so in your report. 3:00 · 3:15 · 3:30 · 3:45 · 3:10 · 3:50 · digital 3:05

- **zh** 三点 · 三点一刻 · 三点半 · 差一刻四点 · 三点十分 · 差十分四点 · 三点零五分. Hour 2 is 两点.
- **hi** तीन बजे · सवा तीन · साढ़े तीन · पौने चार · तीन बजकर दस मिनट · चार बजने में दस मिनट · तीन बजकर पाँच मिनट. 1:30 डेढ़, 2:30 ढाई.
- **es** las tres en punto · las tres y cuarto · las tres y media · las cuatro menos cuarto · las tres y diez · las cuatro menos diez · las tres cero cinco. Hour 1: la una.
- **ar** الساعة الثالثة · الثالثة والربع · الثالثة والنصف · الرابعة إلا الربع · الثالثة وعشر دقائق · الرابعة إلا عشر دقائق · الثالثة وخمس دقائق. 3:20 الثالثة والثلث, 3:40 الرابعة إلا الثلث. Correct dual/plural of دقيقة.
- **fr** trois heures · trois heures et quart · trois heures et demie · quatre heures moins le quart · trois heures dix · quatre heures moins dix · trois heures cinq. 1: une heure. 12: midi when h24 is 12, minuit when h24 is 0.
- **bn** তিনটা · সোয়া তিনটা · সাড়ে তিনটা · পৌনে চারটা · তিনটা বেজে দশ মিনিট · চারটা বাজতে দশ মিনিট বাকি · তিনটা পাঁচ. 1:30 দেড়টা, 2:30 আড়াইটা.
- **pt** três horas · três e quinze · três e meia · quinze para as quatro · três e dez · dez para as quatro · três e cinco. 1: uma hora; 12: meio-dia (h24 12) / meia-noite (h24 0); "para a uma", "para o meio-dia".
- **ru** три часа · четверть четвёртого · половина четвёртого · без четверти четыре · десять минут четвёртого · без десяти четыре · три ноль пять. 1:00 час. Correct genitives and минута/минуты/минут agreement.
- **id** jam tiga · jam tiga lewat seperempat · jam setengah empat · jam empat kurang seperempat · jam tiga lewat sepuluh · jam empat kurang sepuluh · jam tiga nol lima.
- **ur** تین بجے · سوا تین · ساڑھے تین · پونے چار · تین بج کر دس منٹ · چار بجنے میں دس منٹ · تین بج کر پانچ منٹ. 1:30 ڈیڑھ, 2:30 ڈھائی.
- **de** drei Uhr · Viertel nach drei · halb vier · Viertel vor vier · zehn nach drei · zehn vor vier · drei Uhr fünf. 1:00 ein Uhr; "nach eins", "halb eins".
- **ja** 3時 · 3時15分 · 3時半 · 4時15分前 · 3時10分 · 4時10分前 · 3時5分, with hiragana `reading` (さんじ, よじ, しちじ, くじ; ふん/ぷん correct for each minute).
- **pcm** three o'clock · quarter past three · half past three · quarter to four · ten minutes past three · ten minutes to four · three oh five. (Time phrases follow Nigerian English; the UI strings are Pidgin: "Wetin be di time?", "You try well well!", "Try am again".)
- **arz** الساعة تلاتة · تلاتة وربع · تلاتة ونص · أربعة إلا ربع · تلاتة وعشرة · أربعة إلا عشرة · تلاتة وخمسة. 3:20 تلاتة وتلت, 3:40 أربعة إلا تلت, 3:25 تلاتة ونص إلا خمسة, 3:35 تلاتة ونص وخمسة.
- **mr** तीन वाजले · सव्वातीन · साडेतीन · पावणेचार · तीन वाजून दहा मिनिटे · चार वाजायला दहा मिनिटे · तीन वाजून पाच मिनिटे. 1:30 दीड, 2:30 अडीच.
- **vi** ba giờ · ba giờ mười lăm · ba giờ rưỡi · bốn giờ kém mười lăm · ba giờ mười · bốn giờ kém mười · ba giờ năm phút.
- **te** మూడు గంటలు · మూడుంపావు · మూడున్నర · పావు తక్కువ నాలుగు · మూడు గంటల పది నిమిషాలు · నాలుగు గంటలకు పది నిమిషాలు తక్కువ · మూడు గంటల ఐదు నిమిషాలు. 1:00 ఒంటి గంట.
- **ha** ƙarfe uku · ƙarfe uku da kwata · ƙarfe uku da rabi · ƙarfe huɗu saura kwata · ƙarfe uku da minti goma · ƙarfe huɗu saura minti goma · ƙarfe uku da minti biyar.
- **nl** drie uur · kwart over drie · half vier · kwart voor vier · tien over drie · tien voor vier · drie uur vijf. 3:20 tien voor half vier, 3:25 vijf voor half vier, 3:35 vijf over half vier.
- **tr** saat üç · üçü çeyrek geçiyor · üç buçuk · dörde çeyrek var · üçü on geçiyor · dörde on var · üç sıfır beş. Correct accusative/dative suffix for every hour 1–12; 12:30 is "yarım".

### R1.3 How the app uses packs (architecture agent)

- `js/i18n.js`: registry `STR[lang][key]`. `t(key)` looks in the current language, then
  English. `addStrings({key:{en,af}})` keeps working (feature modules use it for en + af).
  `loadPack(code)` does `import('./lang/' + code + '.js')`, merges `pack.strings` over
  anything registered, caches the pack. `LANGS` = the table above (code, name, english, dir).
  English is always loaded. `setUiLang(code)` is async-safe: loads the pack, then sets
  `<html lang dir>` and a class `script-<script>`, then notifies.
- `js/lang/en.js` and `js/lang/af.js`: generated from `lang-src/all.json`; their `time()` is
  built on the existing clip rules in `timewords.js` so text and recorded clips stay in step
  (each segment also carries `clip`).
- `js/voice.js` (new, the only thing screens call for speech):
  `voice.sayTime(total, {lang, style, onPart(index, role), onEnd})`,
  `voice.sayKey(key, {lang, onEnd})` (a `say.*` or any string key), `voice.stop()`,
  `voice.canSpeak(lang)` → `'recorded' | 'device' | 'none'`, `voice.phrase(lang, style, total)`
  → segments. Order of preference per language: recorded clips (en, af, and `say.*` keys
  that have a clip) → device voice (`speechSynthesis`, a voice whose `lang` matches one of the
  pack's `speech` tags; whole phrase in one utterance; `onboundary` drives `onPart` when the
  browser fires it, otherwise light both hands for the length of the utterance) → none (text
  only; show a small "No voice for this language on this device" note once per screen).
  `audio.js` stays as the recorded-clip engine underneath.
- Settings: `lang` = main language code, `lang2` = second language code or `''`. Old value
  `lang: 'both'` migrates to `lang: 'en', lang2: 'af'`. With a second language, times are
  shown and spoken in both (main first); UI text follows the main language.
- Language picker replaces the EN/AF/Both switch everywhere: a header button (globe icon +
  native name; code only under 900 px) opens a dialog with a grid of the 21 languages
  (native name large, English name small, tick on the current one) and a "Second language"
  row (None + the same list). Each tile's label is in its own language and has `lang` and
  `dir` attributes. Min tap size 48 px; Escape/backdrop closes; focus trapped.
- Right-to-left (`ar`, `arz`, `ur`): `<html dir="rtl">`. Use CSS logical properties so
  headers, panels and rows mirror; the back chevron flips. The analog clock, the digital
  clock and all digits stay left-to-right (`dir="ltr"` on those elements). The settings panel
  slides in from the inline-start side.
- Scripts: system fonts only. Add per-script line-height/size tweaks via `html.script-*`
  (Devanagari, Bengali, Telugu, Arabic script need about 1.5 line-height; Urdu more). Text
  must not clip in the word box, buttons or map labels; `fitWords` must still work.
- Clock digits stay Western (0–9) in every language.
- Grown-ups corner gets a **Language check** tab: pick a language, see every string beside
  the English, plus a table of sample times (12 times × 2 styles) with a Play button, and a
  "Looks wrong" tick that builds a copyable list — so a native speaker can review a pack.
- `tools/test-lang.mjs`: for every file in `js/lang/`: all keys of `lang-src/all.json`
  present and non-empty; placeholders identical to English; `time()` returns segments with
  valid roles and non-empty text for all 720 × 2; no `undefined`/`NaN`/Latin digits (digits
  allowed for ja, zh); exactly one hour-role segment unless role `both` is used; prints the
  seven anchor times for each language so they can be compared with R1.2.

---

## R2. New features

New Home tiles (Home stays a no-scroll grid; group as needed): **Lessons**, **My day**,
**Wall clock**, **Two players**; **Say it yourself** sits under Play's header as a mic button
and as a Games card; **How long until…?** is a fourth Games card; **Certificate** lives in
Stickers. Every new screen: fits the viewport without scrolling at 390×844, 768×1024,
1024×768, 1280×800; has the standard header (back, title, language button); every control
≥ 44 px; all text through `t()` with en + af supplied via `addStrings`.

### Feature set F1 — learning content

1. **Guided lessons** (`js/lessons.js`). Six lessons as data: Meet the hands · O'clock ·
   Half past · Quarter past and quarter to · Counting in fives · Every minute. A lesson is
   5–8 steps; each step has Tik's line (a string key, shown in a speech bubble and spoken with
   `voice.sayKey`), an optional clock action (move hands with animation, glow a hand, switch a
   helper on) and optionally a "your turn" task (tap the long/short hand, set the clock to a
   time, pick one of three answers) that must be done to go on. Next/Back buttons, progress
   dots, a lesson menu with ticks for finished lessons. Finishing a lesson the first time
   awards 2 stars. Lessons are in clock-style wording; where a language says half differently
   (Afrikaans "half vier", German "halb vier") the line must come from `voice.phrase`, never
   from a hard-coded English pattern.
2. **My day** (`js/myday.js`). Eight cards in a strip: wake up, breakfast, school starts,
   lunch, home time, supper, bath, bed — each a simple line-icon and a time (sensible
   defaults, AM/PM shown). Tap a card to set *your* time for it on the clock (saved per
   child). "Play my day" then asks for each event in order: "Set the clock to when you have
   lunch" → check against the saved time; the sky shows day or night. 1 star per event right
   first time.
3. **Talking wall clock** (`js/wallclock.js`). Full-screen live clock on the real time, with
   words and digital under it. Announces (chime, then voice) every hour / half hour / quarter
   hour / never (setting), quiet between 19:00 and 07:00 by default (setting). Tap the clock
   to hear the time now. Uses the Screen Wake Lock API when the browser has it; releases it on
   leaving. Ticking second hand optional (off when "less movement" is on).
4. **How long until…?** (`js/howlong.js`, a Games card). The clock shows a start time; the
   question names a later time ("How many minutes until 4 o'clock?"). Four answer buttons.
   Rounds of 8: first three within the same hour in steps of 5; then crossing the hour; last
   two any minute, up to 90 minutes ("1 hour 20 minutes"). On an answer the minute hand sweeps
   from start to target while a counter counts the minutes. Stars as in other games; best
   score saved.
5. **Roman numerals and blank faces.** `clock.js`: hour numbers option gains `'roman'`
   (I–XII, IIII not used) beside all / 12-3-6-9 / none; selectable in Play settings. Quest
   gains two bonus islands after Master Tower — "Roman Ruins" (Roman numerals, read and set)
   and "Blank Peak" (no numbers at all, ticks only) — unlocked by passing level 8, not needed
   for the certificate.

### Feature set F2 — people and platform

6. **Several children** (`js/profiles.js`). Up to 6 profiles `{id, name, avatar}` each with
   its own progress, stickers, My-day times and high scores. Storage moves to
   `{settings, profiles: [...], active: id}`; existing progress becomes the first profile
   ("Player 1" until named). `store.*` in `main.js` reads and writes the active profile, so
   existing screens need no change. Home shows the active child's avatar and name; tapping it
   opens "Who is playing?" (pick, or add: name up to 12 characters + one of 8 avatars drawn as
   simple SVG). Renaming and deleting a child only in the Grown-ups corner, with a confirm.
   Settings stay shared by all children.
7. **Two players** (`js/twoplayer.js`). Pass-and-play. Player A sets any time on the clock
   and presses "Hide and pass"; player B sees the analog clock only and enters the time with
   the digital up/down buttons, then checks. Right first time = 1 point; then roles swap.
   First to 5 wins; confetti; play again. Names come from profiles when two exist, else
   "Player 1 / Player 2". An easier switch limits times to 5-minute steps.
8. **Say it yourself** (`js/sayit.js`). Shows a time and its words. The child holds a big mic
   button to record (MediaRecorder; the microphone is asked for only on the first press),
   then two buttons play "Tik" and "Me" one after the other. Nothing is uploaded or saved:
   recordings live in memory and are dropped on leaving. If there is no microphone or it is
   refused, a kind message and the Tik button still works.
9. **Certificate** (`js/certificate.js`). Unlocked by passing level 8. A printable page (A4
   landscape print CSS, colours kept, everything else hidden when printing): Tik, "{name} can
   tell the time!", date, stars and stickers count, a line for a grown-up to sign. A Print
   button (`window.print()`). Offered on the level-8 summary and in Stickers; shown locked
   with the reason before that.
10. **Install and offline.** `manifest.webmanifest` (name, short name, colours, standalone,
    icons), app icons (SVG source in `icons/`, plus 192 and 512 PNG and a 180 apple-touch
    icon if they can be produced on this Mac without installing anything; otherwise SVG only
    and say so), `sw.js`: network-first for html/js/css/json (fall back to cache), cache-first
    for `audio/` clips, versioned cache name, old caches removed on activate. Grown-ups corner
    gets an "Install and share" tab: an Install button when the browser offers
    `beforeinstallprompt`, short how-to lines for iPad/iPhone and Android, "Save voices for
    offline" (fetches the clips of the chosen languages into the cache, with progress), and a
    Share button (`navigator.share`, else copy link).
11. **Easier reading, colours, movement.** Three switches (Grown-ups settings and the Play
    panel): *Easy-reading letters* (a wider system font stack — Verdana, Trebuchet MS,
    Tahoma — with a little letter-spacing; Latin and Cyrillic only), *Colour-blind safe
    colours* (a second palette for the four quarters and the two hands chosen to stay distinct
    under deuteranopia, protanopia and tritanopia, plus a light pattern on each quarter so
    colour is never the only cue; state the hex values and how they were checked), *Less
    movement* (also on by default when `prefers-reduced-motion` is set: no confetti, no
    twinkling, hands jump instead of gliding, transitions near zero).

---

## R3. Who builds what

- **Architecture agent (first, alone on shared files):** R1.3 in full, `en`/`af` packs,
  `tools/test-lang.mjs`, the language picker, RTL, `voice.js`, moving every screen from
  `audio.*`/`timewords.*` calls to `voice.*`, and the hooks for the feature agents: Home tiles
  and routes for the new screens (lazy-imported, placeholder until built), a stub file per new
  screen, `css/f1.css` and `css/f2.css` linked from `index.html`.
- **Language agents (in parallel, new files only):** one `js/lang/<code>.js` per language to
  the contract above. They touch nothing else.
- **Feature agent F1 / F2 (after the architecture agent):** fill their own stub files and
  their own CSS file. Shared files they may edit, only where their feature needs it:
  F1 — `clock.js`, `qlogic.js`, `quest.js`, `games.js`; F2 — `main.js`, `parent.js`,
  `rewards.js`, `home.js`, `index.html`, `play.js`. Anything else: ask the lead.
- Browser testing: each feature agent serves the folder on its own port (F1 8141, F2 8142:
  `python3 -m http.server <port>`), uses its own browser tab, and stops its server when done.
  Port 8137 belongs to the lead and the user; leave it and its saved progress alone.
- After the features: `node tools/list-strings.mjs` again; the language agents translate the
  new keys; `node tools/test-lang.mjs` must pass for all 21 packs.

---

## R5. New look and more interaction — "Tik's Tidepool Islands"

The theme was written by ChatGPT at the user's request; the full text is in
`design/theme-chatgpt.md` and is the visual spec (palette, background layers, shape and
depth, type, Home, the twelve micro-interactions, reduced motion, sound mood). Build it as
written unless a point below overrides it.

### R5.1 Tokens (everyone uses these names; nobody hard-codes a colour)

Defined on `:root` in `css/styles.css` by the design agent:
`--sky-a --sky-b --sky-c` (current sky gradient stops, set from JS by the scene),
`--surface #FFFAEA`, `--surface-2 #DDF3EF`, `--ink #202D46`, `--ink-2 #495870`,
`--line #344662`, `--primary #1554B5`, `--secondary #B52F45`, `--ok #146349`,
`--warn #FFD16B`, `--min` (minute hand, = primary), `--hour` (hour hand, = secondary),
`--q1 #FFF0B5 --q2 #CDF2DF --q3 #E6DFFF --q4 #FFDFCF` and their dark label partners
`--q1d … --q4d` (each ≥ 4.5:1 on its quarter), `--r-card 26px`, `--r-btn 20px`,
`--sh-card`, `--sh-btn`, `--sh-btn-press`, `--font` (body), `--font-display`.
`clock.js` reads the hand and quarter colours from these variables (no hex in JS), so a
palette swap is one CSS block. Shared classes: `.card`, `.btn`, `.btn.primary`,
`.btn.ghost`, `.btn:disabled`, `.plaque` (the paper boxes under the clock).

State classes on `<html>` (set by the settings code; the design must honour them):
`less-motion` (also treat `prefers-reduced-motion: reduce` the same), `cb-safe`
(colour-blind palette: overrides the tokens), `easy-read` (wider font stack).

### R5.2 The living scene (`js/scene.js`, one instance behind every screen)

The six layers of the theme as one fixed, full-viewport inline SVG + CSS gradient behind
`#app`, replacing the sky that used to sit inside the clock's square. API:
`scene.setTime(totalMinutes)` (Play, lessons, quest questions, wall clock call it; other
screens use the real time), `scene.setMode('full' | 'calm')` (calm = dimmed and still, for
quiz questions and text-heavy screens). Sun/moon travel, dawn/dusk crossfade and night
stars as specified. The centre of the screen stays clear; text never sits directly on the
sky — always on a card or plaque.

Things in the scene the child can touch (each ≥ 44 px, each with a small sound):
sun/moon (spins; on Play it flips AM/PM), clouds (puff and drift off, come back), the
lighthouse (beam sweeps once), the boat (sails to the other side), stars at night (twinkle
and ring a note of a scale), shells (pop open). A tap on empty background makes a small
paper-star burst at the finger.

### R5.3 Interaction upgrades in the existing screens

- **Tik is alive everywhere he appears**: blinks, eyes follow the finger or the hand being
  dragged, hops on a right answer, tilts on a wrong one, waves on Home; tap him for a hoot
  and a short spoken line (`voice.sayKey`).
- **Clock**: the twelve micro-interactions that concern it; grabbing a hand lifts it
  (slight scale + shadow); a soft marimba tick every 5 minutes passed and a brighter note on
  each quarter; the quarter the long hand enters brightens; hour numbers bounce when the
  short hand reaches them; tapping an hour number still moves the hand and now bounces.
- **Buttons and tiles**: the pressed/rebound behaviour from the theme, everywhere.
- **Rewards**: paper-confetti burst, stars fly to the star counter, sticker lands as
  specified; quest map gets the dotted sailing route and the boat.
- **Sound** (`js/sfx.js`): re-voice the synthesised effects to the marimba / shell-chime
  mood; nothing longer than 1.2 s; all respect the effects volume.
- Home as the theme describes (Tik on the jetty, eight raised paper tiles with two-tone
  inline-SVG pictures), still no scrolling at the four test sizes, still with the
  Grown-ups hold button and the language button.

### R5.4 Limits

- No images, no web fonts, no libraries. All art is inline SVG/CSS, built in code.
- Clock numbers and the words under the clock stay at least as large and as readable as
  now; contrast ≥ 4.5:1 for all text, ≥ 3:1 for the hands against every quarter colour.
- Animations use only `transform` and `opacity`; no layout shift; 60 fps on a mid-range
  tablet — keep the scene to a few dozen SVG nodes and CSS animations, no per-frame JS
  except while dragging.
- Works mirrored in right-to-left languages; the clock itself never mirrors.
- Every screen still fits the viewport at 390×844, 768×1024, 1024×768, 1280×800.

---

## R4. As built (architecture agent)

**Languages: 22**, not 21: Dutch (`nl`) was added. `MAIN_LANGS = ['en','de','nl','ja','es','pt','af']` are shown first in the picker (large tiles), the other 15 follow under "More languages" (`ORDERED_LANGS` in `i18n.js`; used by the picker, the second-language row and the Language check).

**i18n.js**: `LANGS`, `MAIN_LANGS`, `ORDERED_LANGS`, `langInfo(code)`, `t(key, vars)`, `tIn(code, key, vars)`, `addStrings({key:{en,af}})` (en/af from code win over `js/lang/en.js|af.js`; extra codes in the object are accepted), `loadPack(code) -> Promise<pack|null>`, `getPack`, `packStatus(code)`, `packError`, `setUiLang(code) -> Promise` (never throws; sets `<html lang dir>` + classes `script-<script> lang-<code>`), `onUiLang(fn)`, `applyDom`. Missing/broken pack = English text.

**Strings**: add keys with `addStrings` in your own module (en + af). New Home/Games keys are in `i18n.js`. After features are done run `node tools/list-strings.mjs && node tools/gen-packs.mjs` (gen-packs rewrites only `en.js` and `af.js`); the language agents then translate what `node tools/test-lang.mjs` reports missing. `lang-src/all.json` now has 320 keys (the language agents started from 277). The keys added by the architecture agent (picker, voice note, Home tiles, Games cards and the whole Language-check tab: `p.tab.lang`, `p.lc.*`) include (lang.btn, lang.pick.title, lang.more, lang.second, lang.second.hint, lang.none, lang.current, lang.done, voice.none, home.lessons/myday/wallclock/twoplayer/sayit/howlong/certificate/profiles/more, g.howlong(.d), g.sayit(.d), g.soon) and are missing from the 20 hand-written packs (they fall back to English; `test-lang.mjs` lists them). 5 old keys (lang.en.s, lang.af.s, lang.both.s, lang.both, one more) were removed and show as 'extra keys' in the packs.

**voice.js** (the only speech API; never call `audio.*` from a screen):
- `voice.sayTime(total, {lang?, style?, onPart?(index, role, {lang, seg}), onEnd?, onStart?})` - `lang` = code or array, default = chosen main + second language, spoken in turn.
- `voice.sayKey(key, {lang?, vars?, onEnd?})` - `say.X` uses clip `ui_X` (en, af) else device voice speaks the translated text. Any string key works (device voice).
- `voice.say([{key, vars?} | {time: total, style?}], {lang?, onPart?, onEnd?})` - sequences (keys in the main language, times in all chosen languages).
- `voice.sayCount5({lang, onPart(i), onEnd})`, `voice.stop()`, `voice.isSpeaking()`, `voice.canSpeak(lang) -> 'recorded'|'device'|'none'`, `voice.phrase(lang, style, total) -> segments`, `voice.phraseText(...)`, `voice.joiner(lang)`, `voice.wordsHtml(lang, style, total, {tag?}) -> '<div class="wline" data-lang>...'`, `voice.lightWords(root, index, role, info)` (use as `onPart`), `voice.clearLit(root)`, `voice.warm()`, `voice.setVolume(v)`, `voice.voices()`, `voice.pickVoice(lang)`.
- When a device voice gives no word boundaries, `onPart` fires once with role `'both'` and `info.seg === -1`. If no voice at all, a small "No voice" toast shows once per screen and parts are fired on a timer.
- `main.js` exports `langs()` (`[main, second?]`), `uiLang()` (main code), `whenLangReady()`; `sayUi()` is a deprecated shim.

**Screens and tiles**: new screens already have stub files `js/lessons.js myday.js wallclock.js twoplayer.js sayit.js howlong.js certificate.js profiles.js` (each `registerScreen(name, ...)` with `mountSoon`; title key `home.<name>`); replace `mount()`. Routes live in `LAZY` in `main.js`. Home tiles live in `TILES` in `home.js` (tier 1 = four big, tier 2 = small row; add icon, string key, entry). Games cards for `howlong` and `sayit` are in `ROUTED` in `games.js` (`soon: true` -> set false). `css/f1.css`, `css/f2.css` are linked and empty. The profile avatar goes into `.home-top .pslot`.

**Storage**: unchanged: one key `clockquest.v1` = `{settings, progress}`; `store.*` reads/writes `progress`. New settings: `lang`, `lang2` (old `'both'` migrates to en + af). Language-check flags: `store` key `parent.langflags`.

**Language check tab** (`parent.js`): calls `loadPack(code)` for every row of `LANGS` (so it finds `js/lang/<code>.js` by name), reads the key list from `lang-src/all.json`, shows pack state, raw strings beside English (missing in red), 12 sample times x 2 styles with Play, the pack's `/* REVIEW: */` comment (fetched from the source), and a copyable "Looks wrong" list.

**RTL/scripts**: logical CSS properties; `html[dir=rtl]`, `html.script-*`, `html.lang-ur` blocks at the end of `styles.css`. Clock, digital clock and digits are forced `direction: ltr`. Words with a `reading` render as `.w` with `<small class="rd">`.

**Tests**: `node tools/test-lang.mjs [--all] [--quiet] [codes]` (exit 1 when any present pack fails; `--all` also requires all 22 files).
