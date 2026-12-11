# GapCast design plan

**Idea:** loud in the texture, calm in the data. Black stage, warm white text, one acid focal point per scene. The one signature device is the **hatch**: anything below zero is always acid diagonal lines plus a true minus sign (−).

Style tile: `site/styletile.html`. Screenshots: `design/screenshots/styletile/` (1920×1080, 1024×768).

## 1. Palette (only these three, plus transparencies)

| Token | Value | Use |
|---|---|---|
| `--gc-black` | #0A0A0A | background, about 85% of each frame |
| `--gc-white` | #F4F4EE | text |
| `--gc-acid` | #C6FF00 | one focal point per scene, ticker, hatch |
| `--gc-white-dim` | white 60% | secondary text |
| `--gc-white-faint` | white 40% | persistent layer only (decoration, never needed to read) |
| `--gc-line` | white 18% | grid lines, borders |
| `--gc-acid-dim` | acid 35% | decoration only |

## 2. Contrast (computed by script, WCAG formula, transparencies blended on black)

| Pair | Ratio | Verdict |
|---|---|---|
| white on black | 17.93 | readable text |
| acid on black | 16.69 | readable text |
| black on acid | 16.69 | readable text (top-3 rows, ticker, buttons) |
| black on white | 17.93 | readable text (window title bars) |
| white 60% on black | 6.68 | readable text (secondary) |
| white 40% on black | 3.54 | **not for reading**: persistent-layer decoration only |
| acid 35% on black | 2.81 | **decoration only** |
| white 18% on black | 1.59 | lines only, never text |
| acid on white | 1.07 | **never used** |

## 3. Type

| Role | Font | Sizes (stage px) |
|---|---|---|
| Display | Unbounded 800/700 | wordmark 260, headline 112 / 96, key numbers 96 / 72, lead 56, sub 44 |
| Data | JetBrains Mono 400/700, tabular numbers | body 32, readable 28 |
| Micro | Silkscreen 400 | HUD and stickers 20–28 (decoration only) |

- ₹ comes from Unbounded through the `GC Rupee` face, first in every stack. Verified in Edge with CDP: `₹2,00,000` renders as Unbounded (1 glyph) + JetBrains Mono (8 glyphs), with no system font.
- **Silkscreen has no minus sign (U+2212)**, so numbers never go in Silkscreen.
- Minimums: readable text 28, headlines ≥ 96, key numbers ≥ 72 (Dashboard body ≥ 22). The shoot script checks these on every `data-critical` element.

## 4. Grid and safe areas

- 1920×1080 logical stage, one `transform: scale()`, letterboxed black.
- 12 columns, 96 px margins, 24 px gutters (column 122 px).
- Speaker band: x 480–1440, y ≥ 670 (`speakerBand` in `config.js`). Only ticker, texture and decoration go there.
- Layout is **left-weighted and asymmetric**: headline and chart on the left and top; chips and stickers on the right; the bottom centre stays quiet for the speaker.

## 5. Textures (behind content only, never over numbers)

- Grain: `img/noise.png`, made locally by `scripts/make_noise.py`. Moved only by stepped translate.
- Scanlines: repeating gradient at about 6%.
- Halftone: radial-gradient dots with a mask fade, drifting by transform. Placed bottom-centre, behind the speaker.
- Hatch: SVG pattern of 45° acid lines (chart below zero, negative chips, headline underline).
- Numbers always sit on a solid black plate (chips, chart plate, table rows).

## 6. Components

Y2K window (3 px border, Silkscreen title bar, SVG `_ □ ×`, static 8 px hard shadow) · stickers (the only rotated things, ±3–8°) · stat chips (negative chip has a hatch block) · buttons (acid, ghost) · claims row (top 3 acid with black text) · SVG chart · SVG icons (star, check, arrow, crosshair, barcode) · ticker.

## 7. Motion: "snap and slam"

- Entrances 0.25–0.5 s `expo.out`, or `steps(6)` for pixel moves. Stickers slam 1.4 → 1 with `back.out(2)`. Text: SplitText chars or lines, stagger 0.02–0.04 s.
- Chart draw 1.8 s `power2.inOut`. Counters 1.4 s, integer steps, end on the exact string.
- At most one glitch slice (≤ 0.3 s) and one shake (3 px) per scene. Idle loops ≥ 1.2 s, low amplitude.
- Transitions 0.5 s stepped wipe; 9 → 1 uses a 2-frame glitch slice.
- Reduced motion: every scene is a 0.2 s crossfade to its finished state; no marquee, shake, glitch or scramble.
- Only `transform` and `opacity` animate (plus SVG stroke offset and the 13-point path).

## 8. Storyboard

1. **Boot.** Terminal lines type in top-left. A halftone burst, then GAPCAST slams in letter by letter, acid. `SEE THE GAP. CLAIM THE CASH.` Sticker top-right.
2. **Problem.** `PROFITABLE ON PAPER.` / `SHORT ON CASH.` (acid, hatch underline). Three windows with arrows: pay now → paid later → the gap (acid). Second beat: money stuck in PDFs, plus three file stickers. No statistics.
3. **3 files in.** Three windows fly in with stepped progress bars. A scan line sweeps across, counts scramble in, the windows collapse into two engines, and an arrow points to `1 SCREEN`.
4. **Forecast.** `NEXT 13 WEEKS`. The headline sentence comes from the data. The line draws, the hatch fills below zero, one shake, and the `−₹2,00,000` sticker slams onto week 2. Chips on the right.
5. **Money owed.** A counter runs ₹0 → ₹63,000. Five claim rows stagger in; the top 3 turn acid with a `CLAIM FIRST` sticker.
6. **What-if.** The baseline becomes a dashed ghost and the line rises by ₹48,200 from week 2. Callouts show before → after. Honest line.
7. **Message.** A `DRAFT_01.TXT` window types the rank-1 message. COPY is pressed and changes to COPIED. Sticker: the owner hits send.
8. **Honest.** Three slam lines, 01–03, then four chips.
9. **Outro.** Wordmark, tagline, `Built for India's FMCG distributors.`, footer disclaimer.

## 9. Skill conflicts (the brief wins)

- **frontend-design** flags acid-on-near-black, monospace data labels and `A · B · C` middle-dot strings as AI defaults. The brief pins all three (§8.1, §8.2, §6.3), so they stay. Where I had a free choice I went left-aligned and asymmetric, used one signature device (the hatch), and kept data plates calm.
- **design-taste-frontend** (second opinion) is built for company websites: photos, one section per screen, real logos and hover layers. Most of it does not fit a projector backdrop, and the brief forbids photos and logos. What I took from it:
  - one entrance per scene, then a calm idle;
  - nothing blinks randomly;
  - under reduced motion everything rests and nothing stays hidden;
  - a pause control for anything that runs long (the `A` key and the `B` blank).

## 10. Deviations from the brief (reasons in SECURITY.md)

- **ScrambleTextPlugin is not used.** It writes `innerHTML` and would break the Trusted Types policy. A small textContent-only scrambler gives the same effect.
- **CustomEase is not vendored**: it isn't needed.
- **SplitText is never reverted**: its revert writes `innerHTML`. Timelines are killed instead.
- **The ₹ file check uses a Node WOFF2 parser** (`scripts/font_check.mjs`) instead of fontTools, so no extra dependency is needed.

### Layout deviations (found by the screenshot checks; the speaker band and 96 px margin win)

- **Scene 2:** the headline is 104 px, not about 120, so both lines fit inside the margin.
- **Scene 3:** the engine labels sit on two lines (`CASH ENGINE` over `13-WEEK FORECAST`) instead of one line with "·", so the boxes fit beside `1 SCREEN`.
- **Scene 4:** the sticker number is 80 px, not 96, and it sits beside the dip rather than on the week-2 point, so it doesn't hide the line. The chips moved from top-right to the side columns below the chart: the top-right is the headline sentence.
- **Scene 6:** the callout arrows are drawn as SVG (the font has no arrow glyph in every face).
- **Scenes 4, 6 and the dashboard:** the right-hand chips form one column with a shared width and sit on the right margin.
- **Dashboard:** the first Esc closes an open message; the next Esc returns to Stage. Each claim's reason runs under the supplier and the amount, so it shows in full.
