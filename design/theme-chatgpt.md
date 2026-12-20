# Tik’s Tidepool Islands

**1. The idea**

A miniature seaside world made from layers of colourful cut paper, where Tik the owl is the keeper of a little island clocktower. Turning the clock hands moves the sun across the sky, brings out the stars and changes the world around the child.

## 2. Colour palette

Warm, tactile and cheerful, with deep indigo replacing harsh black. Keep the learning surfaces consistent across day and night.

| Token | Value |
|---|---|
| Day background | `linear-gradient(180deg,#83D5F5 0%,#C9EFF8 58%,#FFEAC2 100%)` |
| Night background | `linear-gradient(180deg,#19264D 0%,#394C83 58%,#8879AE 100%)` |
| Surface — vanilla paper | `#FFFAEA` |
| Surface-2 — sea glass | `#DDF3EF` |
| Ink | `#202D46` |
| Muted ink | `#495870` |
| Outline | `#344662` |
| Primary — ocean blue | `#1554B5` |
| Secondary — watermelon | `#B52F45` |
| Success — kelp | `#146349` |
| Warning — sunshine | `#FFD16B` |
| Minute hand | `#1554B5` |
| Hour hand | `#B52F45` |
| 12–3 — butter | `#FFF0B5` |
| 3–6 — seafoam | `#CDF2DF` |
| 6–9 — periwinkle | `#E6DFFF` |
| 9–12 — shell | `#FFDFCF` |

**WCAG AA contrast, calculated**

| Text | Surface | Surface-2 |
|---|---:|---:|
| Ink | 13.19:1 | 11.89:1 |
| Muted ink | 6.90:1 | 6.23:1 |

Vanilla text on primary, secondary and success achieves 6.78:1, 5.82:1 and 6.91:1 respectively. Ink on warning achieves 9.56:1. Clock numerals achieve at least 10.73:1 across all quarters. Keep text off the sky.

## 3. The living background

Build six layers, back to front.

1. **Sky.** Full-viewport CSS gradient.
2. **Celestial body.** A `12vmin` golden paper sun with eight rounded rays, or an ivory crescent with three tiny crater circles.
3. **Atmosphere.** Three scalloped SVG clouds by day, 24 scattered four-point stars by night.
4. **Distant islands.** Overlapping curved SVG silhouettes beginning at 72% viewport height, with tiny palms and a striped lighthouse.
5. **Sea.** Bottom 18%, turquoise `#58C5CA` by day, `#304E79` by night. Two overlapping scalloped wave paths.
6. **Foreground.** Sparse shells and sea grass in the bottom corners. Leave the central learning area clear.

Use the **displayed time**, retaining AM/PM internally. Dawn runs 05:00–07:00, daylight 07:00–17:00, sunset 17:00–19:00, then night. Crossfade sky layers through peach `#FFBD91`. Move the sun along a semicircle from left to right, highest at noon. Give the moon the equivalent overnight path.

## 4. Shape and depth

Everything resembles thick paper stacked on a craft table.

- **Cards:** `26px` radius, `2px solid #344662`, vanilla fill.
- **Buttons:** `20px` radius, `2px` outline, minimum `48px` touch target.
- **Card shadow:** `0 5px 0 #344662, 0 10px 18px #202D4620`.
- **Button rest:** `box-shadow:0 4px 0 #202D46,inset 0 3px 0 #FFFFFF38`.
- **Pressed:** `transform:translateY(3px)` and `box-shadow:0 1px 0 #202D46`.
- **Disabled:** sea-glass fill, muted ink, dashed outline, no shadow.
- **Focus:** `3px solid #1554B5` with `3px` offset on vanilla.

The clock gets a `9px` vanilla rim and concentric `2px` indigo borders. Give the long blue hand a pointed tip and the shorter, thicker red hand a rounded tip. A golden centre pin joins them.

## 5. Typography

| Role | Size | Weight |
|---|---|---:|
| Title | `clamp(24px,5vmin,42px)` | 800 |
| Button | `clamp(15px,3vmin,22px)` | 700 |
| Clock numbers | 9% of dial diameter | 800 |
| Body | `clamp(16px,2.6vmin,20px)` | 500 |

**Display:** `ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif`

**Body:** `system-ui,-apple-system,"Segoe UI",sans-serif`

Use `line-height:1.35`, natural casing and tabular digital numerals. Render all labels as live localized text. Mirror navigation in RTL, preserve clockwise geometry.

## 6. Home screen

Tik perches beside the title on a little wooden jetty. Below, eight raised paper tiles form an island collection.

| Play | Quest | Games | Lessons |
|---|---|---|---|
| Clock | Treasure map | Beach ball | Open book |
| **My day** | **Wall clock** | **Two players** | **Stickers** |
| Sunrise | Lighthouse | Two boats | Starfish |

Each tile has a large two-tone SVG illustration, a pastel circular backing and a centred two-line label. Give Play a sunshine fill and a small protruding Tik wing.

Use `100dvh`, safe-area padding and `minmax(0,1fr)` grid tracks. Portrait uses two columns, landscape four. Shrink decorative artwork before text. Below `400px` height, place icons beside labels.

Free play uses a central clock above two paper plaques for words and digital time, side by side with the clock in landscape. Quest connects ten islands with a dotted sailing route. Games use floating paper boards. Stickers occupy a ring-bound explorer’s album with paginated spreads.

## 7. Twelve micro-interactions

| Trigger | Movement | Duration / easing |
|---|---|---|
| Home opens | Tiles rise `8px`, stagger `35ms` | `240ms ease-out` |
| Tile pressed | Sink `3px` | `90ms ease-out` |
| Tile released | Rebound through `scale(1.03)` | `180ms ease-out` |
| Tik idle | Blink every 5–8 seconds | `140ms ease-in-out` |
| Hand grabbed | Tik looks towards its tip | `160ms ease-out` |
| Hand released | Centre pin compresses to 90% | `180ms ease-out` |
| Quarter reached | Corresponding quarter brightens | `320ms ease-in-out` |
| Hour changes | Digital digits rise `5px` | `180ms ease-out` |
| Correct answer | Tik hops `12px`, wings spread | `420ms ease-in-out` |
| Incorrect answer | Tik tilts head `12deg` | `350ms ease-in-out` |
| Island unlocked | Boat follows dotted route | `800ms ease-in-out` |
| Sticker earned | Sticker lands from `scale(1.3)` | `300ms cubic-bezier(.2,.9,.3,1.3)` |

**Reduced motion:** remove idle loops, travel, bounce and rotation. Apply immediate state changes and optional `100ms` opacity fades. Keep hands directly responsive to dragging.

## 8. Sound mood

Soft wooden marimba taps, tiny seashell chimes and an occasional warm owl hoot, with a persistent mute control and silence between actions.