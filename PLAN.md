# Clock Quest / Klok-Avontuur — plan

A web app that teaches a child (about 5–9 years) to read an analog clock, in English and
Afrikaans. Planned by Fable; built by lower-model agents from this document.

Part A is the feature plan. Part B is the build contract the agents follow.

---

# Part A — Features

## 1. The clock (the heart of the app)

| Feature | What the child sees |
|---|---|
| Every minute numbered | A ring of numbers 1–60 around the face. 15, 30, 45 and 60 are much bigger, each in a coloured badge. |
| Hours numbered | 1–12, large, in their own colour. |
| Two views | **Classic**: a normal clock with a thin minute ring. **Two rings**: the minute ring becomes a wide outer band with bigger numbers; the hours sit in a smaller inner circle. The long hand reaches into the outer minute band, the short hand stops inside the inner hour circle. One button swaps between them. |
| Colour pairing | Long hand, minute ring and the minutes on the digital clock share one colour (blue). Short hand, hour numbers and the hours on the digital clock share another (coral red). The colour tells the child which number belongs to which hand. |
| Four coloured quarters | The face is cut into four soft pastel wedges (0–15, 15–30, 30–45, 45–60), labelled "quarter past", "half past", "quarter to", "o'clock". Can be switched off. |
| Past / to halves | Right half marked PAST (OOR), left half marked TO (VOOR). |
| Pizza slice | A see-through wedge fills from 12 to the long hand, so the child sees how much of the hour has gone. |
| Hour zone | The slice between two hour numbers that the short hand is in glows. Fixes the most common mistake: reading 3:50 as "4:50". |
| Count in fives | Small "5, 10, 15 …" bubbles beside the hour numbers, and a button that counts round the clock out loud. |
| Drag the hands | Drag the long hand round and round: the short hand creeps along and the hour changes when you pass 12, forwards or backwards. The short hand can be dragged too. Tap any minute number and the hand glides there. Works with a finger, mouse or keyboard arrows. |
| Drag handles outside the clock | Each hand continues as a dotted line to a round handle outside the clock face. Drag the handle and the hand follows, so a finger never covers the numbers. The long hand's handle (blue) sits further out than the short hand's (coral), so they never collide. Can be switched off. |
| Digital clock beside it | Changes live while a hand is dragged. Works both ways: arrows above and below the digits move the analog hands. 12-hour or 24-hour. |
| Day and night | With am/pm on, the sky behind the clock changes: sunrise, midday sun, sunset, moon and stars. |

## 2. The voice

- When a hand stops, the voice says the time in the chosen language.
- Two ways of saying it, chosen with a switch:
  - **Clock talk**: "quarter past three" / "kwart oor drie", "twenty to four" / "twintig voor vier".
  - **Digital talk**: "three fifteen" / "drie vyftien".
- The words are written under the clock and light up as they are spoken; the matching hand glows
  at the same moment ("quarter past" lights the long hand, "three" lights the short hand).
- **Both languages** option: says it in English, then Afrikaans.
- Afrikaans "half vier" means 3:30. The app shows the short hand half way *to* four when it says it.
- Recorded on Higgsfield with one voice for both languages. 362 clips cover all 720 times
  in both languages and both ways of talking (see Part B, section 4).

## 3. Sound effects

Made in the browser, so there are no files to load: a soft tick for each minute the hand passes,
a deeper tock on every 5, a chime on each quarter, a bell when the hour changes, a cuckoo on the
hour, pops for buttons, a rising sparkle for a right answer (higher with each one in a row), a
friendly "boing" for a wrong one, a fanfare and confetti for finishing a level.

## 4. Places in the app

1. **Home** — the mascot (Tik the owl) and big buttons: Play, Quest, Games, Stickers.
2. **Play** — the clock with every helper and switch. Plus: "Say it", "Surprise me" (random time),
   "Now" (the real time) and "Count in fives".
3. **Quest** — the quiz game (section 5).
4. **Games** — three quick arcade games (section 6).
5. **Stickers** — sticker book, trophies and clock themes won with stars.
6. **Grown-ups** — hold the button for two seconds to open: progress, the mistakes the child
   makes most, settings, and a **sound check** page that plays every recorded clip so a parent
   can flag any word that is pronounced wrongly.

## 5. Quest: eight levels, with less help each time

Each level is a round of 8 questions. Every question gives up to 3 stars (first try 3, second
try 2, with a hint 1). A level unlocks the next when 15 of 24 stars are won. Nobody "fails": after
three misses the clock shows the answer and the question comes back at the end of the round.

| Level | Times | Hands snap to | Help that is still on | Question types |
|---|---|---|---|---|
| 1 O'clock Meadow | o'clock | hours | Everything: quarters, minute numbers, hour zone, live digital clock, shadow hands showing the answer | Set the clock |
| 2 Half-past Hills | + half past | 30 min | Same, shadow hands only for the first 2 questions | Set the clock |
| 3 Quarter Canyon | + quarter past / to | 15 min | No shadow hands. Quarters, numbers, live digital clock | Set the clock, read the clock (3 choices) |
| 4 Fives Forest | 5-minute steps | 5 min | Fives bubbles on. Live digital clock hidden until "Check" | Set, read (4 choices) |
| 5 Minute Mountain | any minute | 1 min | Minute numbers only | Set, read with tricky wrong answers, match the words |
| 6 To-and-Past Bay | mostly "to" times | 1 min | Minute numbers only, no hour zone | Listen and set (no text), match the words |
| 7 No-Numbers Night | any | 1 min | Hour numbers and tick marks only | All types mixed |
| 8 Master Tower | any, 24-hour | 1 min | Only 12, 3, 6, 9 | All types, plus "what time will it be in 30 minutes?" |

Wrong answers get a useful reply, not just "wrong": "The long hand is right, now fix the short
hand", "Oops, the hands are swapped", "Look at the short hand". After two misses a hint button
glows and switches the helpers back on for that one question.

The app remembers which kind of mistake is made most (wrong hour, wrong minute, swapped hands,
"to" times) and offers **Practise my tricky ones**.

## 6. Games

- **Beat the clock** — 60 seconds, set as many clocks as you can. High score kept.
- **Time match** — memory cards: pair each analog clock with its digital time or its words.
- **Stop the clock** — the hands spin; hit the big button when they show the target time.

## 7. Rewards

Stars, a 24-sticker book, trophies per level, a streak of days played, and clock themes bought
with stars (Space, Jungle, Ocean, Candy).

## 8. More ideas, for a second round

1. **Guided lessons** with Tik narrating: meet the hands, o'clock, half past, quarters, fives, minutes.
2. **My day** — a strip of the child's day (wake up, school, lunch, bath, bed); set the clock for each.
3. **Talking wall clock** — leave it running; it announces every quarter of an hour.
4. **Say it yourself** — the child records their own voice and hears it next to the recorded one.
5. **Two players** — one sets a time, the other reads it.
6. **How long until…?** — elapsed-time puzzles ("how many minutes until 4 o'clock?").
7. **Certificate** to print, with the child's name, when Master Tower is finished.
8. **Several children**, each with their own progress and avatar.
9. **Install on a tablet** and work offline; a web link to share.
10. **Roman numerals** and blank faces as bonus challenges.
11. Easier-reading font, colour-blind check of the palette, and a reduced-motion switch.

---

# Part B — Build contract

## 1. Technology

- Plain static site. No framework, no build step, no npm dependencies, no CDN links, no web
  fonts from the network. Everything works offline once served.
- ES modules. Must be served over http (`python3 -m http.server`); `start.command` does this
  and opens the browser. `.claude/launch.json` holds the same server for previews (port 8137).
- Target: current Chrome and Safari, desktop and tablet (touch). Layout works from 360 px wide
  to a large desktop; on a wide screen the clock and the digital panel sit side by side, on a
  narrow one they stack.
- All state in `localStorage` under one key, `clockquest.v1`.
- Graphics are inline SVG and CSS only (mascot, stickers, sky). No image files, no emoji as the
  only carrier of meaning.

## 2. Files

```
index.html
start.command
css/styles.css
js/main.js          app shell, screen routing, settings, storage
js/i18n.js          every UI string in en and af; t(key)
js/timewords.js     time -> clip ids + display words   (pure, tested)
js/clock.js         the SVG clock component
js/digital.js       the digital display component
js/audio.js         clip loading, sequencing, speech events
js/sfx.js           synthesised sound effects
js/quest.js         levels, question engine, feedback, scoring
js/games.js         the three mini-games
js/rewards.js       stars, stickers, themes, streak
js/parent.js        grown-ups corner and sound check
audio/clips.json    generated by tools/make-clips.mjs — do not edit by hand
audio/en/*.mp3, audio/af/*.mp3
tools/make-clips.mjs
tools/test-timewords.mjs   node test for js/timewords.js
```

## 3. Time model

- State is `totalMinutes` in 0…1439 (24 hours). `h24 = floor(t/60)`, `m = t % 60`,
  `h12 = h24 % 12 || 12`.
- Minute-hand angle = `m * 6` degrees. Hour-hand angle = `(h24 % 12) * 30 + m * 0.5`.
- Dragging the minute hand: track the pointer angle; convert to a minute (rounded to the level's
  snap step); compare with the previous minute and take the shortest way round, so going from
  58 to 2 adds 4 minutes (and rolls the hour forward) and from 2 to 58 subtracts 4. Accumulate
  into `totalMinutes`, wrapping at 1440.
- Dragging the hour hand: pointer angle → position in the 12-hour circle → `h12` and minutes;
  keep am/pm unless the drag crosses 12.
- "Stopped" means pointer released, or 700 ms after the last keyboard or digital-arrow change.
  That fires one `settle` event, which triggers the voice. Never speak while a hand is moving.

## 4. Voice clips and how times are spoken

`audio/clips.json` lists every clip: `{id, lang, text, say, group, final, file}`.
`text` is what is shown on screen; a spoken time is shown as its clips' `text` joined by spaces.

`timewords.js` exports `speak(lang, style, h12, m)` → `[{clip, role}]` where role is
`"minute"`, `"hour"` or `"both"` (used to glow the matching hand).

Let `next = h12 % 12 + 1`.

| Style | Minute | Clips (in order) | English | Afrikaans |
|---|---|---|---|---|
| clock | 0 | `oclock_{h}` (both) | three o'clock | drie-uur |
| clock | 1–30, en | `past_{m}` (minute), `h_{h}` (hour) | quarter past three, half past three | — |
| clock | 1–29, af | `past_{m}` (minute), `h_{h}` (hour) | — | kwart oor drie |
| clock | 30, af | `past_30` (minute), `h_{next}` (hour) | — | **half vier** (= 3:30) |
| clock | 31–59 | `to_{60-m}` (minute), `h_{next}` (hour) | twenty to four | twintig voor vier |
| digital | 0 | `oclock_{h}` (both) | three o'clock | drie-uur |
| digital | 1–59 | `hs_{h}` (hour), `m_{mm}` (minute) | three oh five | drie nul vyf |

`mm` is two digits (`m_05`). Test vectors that must pass in `tools/test-timewords.mjs`:
3:00, 3:15, 3:30, 3:45, 12:30 (af → "half een"), 12:59 (→ "one minute to one"), 11:31, 1:01,
6:07 digital, 10:10 digital — in both languages, checking both clip ids and joined text.

Playback (`audio.js`): Web Audio API. Fetch and decode clips on demand, cache the buffers, and
warm the cache for the current language after the first tap. A sequence is scheduled back to
back with a 60 ms gap. It emits `clipstart(index, role)` and `end` so the word line and hands
can light up. A new request cancels whatever is playing. If a clip file is missing, show the
words and stay silent for that clip (no browser speech fallback, to avoid a wrong accent).
Voice and effects have separate volume settings.

## 5. Recording the clips (voice agent)

- Higgsfield model `elevenlabs_v4`, one voice for both languages:
  Emily, `voice_type: preset`, `voice_id: 6b3e3642-f7b7-4cb8-9688-51e233c4b92f`.
  Tested 19 Dec 2026: the ElevenLabs engines read Afrikaans correctly; MiniMax drifts into
  Dutch ("acht", "negen", "zeven"); Seed Speech and Seed Audio garble it.
- **Never record a short word on its own.** Alone, "nege", "ses" and "een" come out anglicised.
  Record clips of the same `group` as one list of up to 8 `say` texts joined by a space
  (each `say` already ends in "." or "..."), then cut the list apart at the pauses.
  Tested: a 12-word Afrikaans list gives 11 clean pauses of 0.29–0.5 s and every word correct.
- `group: "ui"` clips are whole sentences: record each on its own, do not cut.
- Cutting: `ffmpeg silencedetect=noise=-35dB:d=0.25`. A list of N items must give exactly N−1
  inner pauses; cut at the middle of each. If the count is wrong, re-record that list as two
  smaller lists. Then per clip: trim silence at both ends, 15 ms fade in and out, level to about
  −20 dB mean with peaks no higher than −1 dB, export mono 44.1 kHz MP3 at 96 kbps.
- Check each list with `whisper-cli` (model at
  `~/Library/Application Support/Transcriber/models/ggml-large-v3-turbo.bin`, `-l af` or `-l en`)
  before cutting. Whisper writes numbers as digits ("kwart oor 8"); compare loosely.
  Re-record a list that is clearly wrong, at most twice.
- Write `audio/REPORT.md`: per clip the duration and whether it passed, and a list of clips a
  person should listen to.

## 6. Clock drawing

One SVG, `viewBox="0 0 1000 1000"`, centre (500, 500). Starting geometry — tune it by looking
at screenshots until nothing overlaps:

| Part | Classic view | Two-rings view |
|---|---|---|
| Minute band | thin, radius 410–480 | wide tinted band, radius 345–490 |
| Minute numbers 1–60 | radius 447, 24 px | radius 430, 30 px |
| 15 / 30 / 45 / 60 | 46 px bold in a badge that pushes outward | 56 px bold in a badge that pushes outward |
| Tick marks | radius 388–408 (5-minute ticks longer) | at the inner edge of the band, 345–368 |
| Hour numbers | radius 315, 84 px | inside a tinted inner disc of radius 335; radius 262, 66 px |
| Minute hand | length 395 | length 405, its tip well inside the minute band |
| Hour hand | length 225 | length 190, never leaves the inner disc |

- Minute numbers stay upright (not rotated). 60 sits at the top.
- Minute numbers take the colour of their quarter when quarters are on; otherwise blue.
- Hands: rounded, with a wide invisible stroke (about 70 px) as the grab area;
  `touch-action: none`; pointer capture while dragging; a small "grab me" wiggle on first load.
- Drag handles (helper `handles`, default on): for each hand, a dotted line in the hand's colour
  runs from the hand's tip, along the same angle, to a round handle outside the face. Both
  handles orbit beyond the 15/30/45/60 badges; the hour handle on an inner track, the minute
  handle on an outer track at least one handle-diameter further out, so they never overlap each
  other or a badge, even at 12:00. Handles are at least 56 px across on screen. Dragging a handle
  runs the same code as dragging its hand (same snap, same hour carry, same `settle`). A handle
  is hidden when its hand is locked or the clock is not interactive. Shadow hands have none.
  Enlarge the viewBox to make room; keep the face as large as the layout allows.
- Swapping views animates over about 400 ms.
- Layers, bottom to top: face, quarter wedges, past/to halves, pizza slice, hour zone, rings and
  ticks, numbers, shadow (ghost) hands, hour hand, minute hand, centre cap.
- Each helper is a setting the Quest can force on or off per level: `quarters`, `halves`,
  `slice`, `hourZone`, `fives`, `minuteNumbers` (`all` | `none`), `hourNumbers`
  (`all` | `quarters` | `none`), `ghost`.
- Keyboard: the clock is focusable; ←/→ one minute, Shift+←/→ five minutes, PageUp/PageDown one hour.

## 6b. Play screen layout (no scrolling)

The Play screen always fits the viewport exactly (`100dvh`); nothing scrolls, at any size.

```
+--------------------------------------------------+
| < Back   [gear] Settings      actions    EN|AF|… |   header, one row
+--------------------------------------------------+
|                                                  |
|                 CLOCK SQUARE                     |   100% of the screen width,
|        (sky, face, drag handles)                 |   shrunk only as far as needed
|                                                  |   for the rows above and below
+------------------------+-------------------------+
|  words (tap = Say it)  |      digital clock      |   50% / 50%
+------------------------+-------------------------+
```

- Clock square side = `min(100vw, 100dvh − header − bottom row)`; centred when the height is the
  limit (landscape). It never causes a scrollbar.
- Bottom row: the word line on the left half, the digital clock on the right half, equal width,
  same height. The word box is the "Say it" button (speaker icon); its text shrinks to fit two
  lines at most (both-languages mode shows one line each).
- Header is a slim toolbar, one row, never wraps: 56 px tall from 768 px wide, 48 px below.
  No screen title on Play. Left to right: Back, Settings, a gap, the action group, the language
  switch.
  - Every control is 40 px tall (36 px below 768 px), white, 2 px ink border, 12 px radius,
    at most a 2 px bottom shadow. All the same height, aligned on one centre line.
  - Icons are 20 px line icons: `fill="none" stroke="currentColor" stroke-width="2.25"`,
    round caps and joins, 24×24 viewBox. Never a filled blob.
  - Label sits beside the icon (14 px, weight 700), never under it. Below 900 px wide the
    labels hide and the buttons become 40 px squares with `aria-label` and `title`.
  - Surprise me, Now and Count in fives share one pill-shaped group with thin dividers.
  - Language switch: same height; "EN / AF / EN+AF" below 900 px, full words above.
  - At 390 px wide the whole row must fit with 8 px side padding.
- Everything else (clock view, way of talking, 12/24 hour, all helper switches including
  handles, day and night, voice and effects volume) lives in a **settings panel that slides in
  from the left**, opened by a gear button labelled "Settings" / "Instellings". It overlays the
  clock with a dimmed backdrop, closes on backdrop tap, Escape or its close button, traps focus
  while open, and scrolls inside itself if tall. Changes apply live behind it.
- Quest and game screens that show a clock use the same skeleton: clock as large as fits, the
  prompt and the digital clock or answer buttons below, no page scrolling.
- Check at 390×844, 768×1024, 1024×768 and 1280×800: `document.documentElement.scrollHeight`
  must equal `innerHeight`.

## 7. Look and feel

- Bright, friendly, chunky: rounded shapes, thick outlines, soft shadows, big touch targets
  (at least 56 px), a rounded system font stack (`ui-rounded, "SF Pro Rounded", "Nunito",
  "Baloo 2", system-ui`).
- Colour identity: minutes blue `#2F6BFF`, hours coral `#FF5A5F`. Quarter wedges are pastels that
  are neither blue nor red: lemon `#FFE89A`, mint `#BDECC6`, lilac `#DCCBFF`, peach `#FFD3B0`.
  Check contrast of every number against its background.
- Motion is short and bouncy; honour `prefers-reduced-motion`.
- Every control has a text label or an `aria-label` in the current language.

## 8. Quest engine

- Levels are data (one table) matching Part A section 5: allowed minutes, snap step, forced
  helpers, question types and their weights, number of choices.
- Wrong choices in "read the clock" are built on purpose: hands swapped (3:10 → 2:15), hour one
  too high on "to" times (3:50 → 4:50), minute off by 5, mirror minute (3:20 → 3:40).
- Checking a "set the clock" answer classifies the miss as `swapped`, `hourOnly` (minute right),
  `minuteOnly` (hour right), or `both`, plays the matching `ui_*` clip and counts it in the
  mistake statistics.
- Easy levels (1–3) check automatically when the hands settle on the right time; later levels
  need the Check button.

## 9. Done means

- `node tools/test-timewords.mjs` passes.
- No console errors on any screen.
- Dragging the minute hand twice round forwards and once back moves the hour by +2 then −1.
- Both views look right at 1280×800 and 390×844, with no overlapping numbers.
- A full Quest level 1 and level 5 round can be played to the end; progress survives a reload.
- Switching language changes every visible string and the voice.
