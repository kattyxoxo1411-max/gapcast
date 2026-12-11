# GapCast design plan (redesign, 12 Dec 2026)

**Idea:** a calm money desk. Deep forest Stage with paper-white type for the pitch; a paper Dashboard with forest ink for questions. The playful parts (kinetic hero type, the carton conveyor, the money layer) live only in the Dashboard intro. Inside an open panel everything is still and readable.

The first design (black, white and acid) is kept in `backup_before_redesign/DESIGN_PLAN.md` and `site_backup_before_redesign/`.

Style tile: `site/styletile.html` (opens as a file too). Screenshots: `design/screenshots/redesign/`.

## Colour (only these 9, plus their transparencies)

| Token | Hex | Use |
|---|---|---|
| forest | #003B2F | Stage background, Dashboard ink |
| mint | #C8F2E4 | highlights, good-news chips, focus ring on dark |
| paper | #F3F0E8 | Dashboard background, Stage text |
| paper-shade | #F1EEE3 | slips and cards |
| sage | #4B5A50 | secondary text, on paper only |
| slate | #303B33 | scene wipe panel |
| ember | #F4510B | accent bars, tape, "Claim first" tags |
| alert | #F21D24 | shortfall marks only, always with "−" and the word "Shortfall" |
| alert-press | #F20B0B | pressed alert |

Contrast (computed in the page from the live CSS, and again with a script):

| Pair | Ratio | Use |
|---|---|---|
| paper on forest | 11.06 | all Stage text |
| mint on forest | 10.37 | highlights |
| forest on paper / mint / paper-shade | 11.06 / 10.37 / 10.85 | all Dashboard text |
| sage on paper / paper-shade | 6.41 / 6.28 | secondary text |
| forest on ember | 3.62 | tags, 28 px semibold (large text, AA needs 3:1) |
| alert on paper | 3.71 | shortfall marks (graphic, AA needs 3:1) |
| ember on paper | 3.06 | bars and rules only, never body text |
| **alert on forest** | **2.99** | **below 3:1**: the hatch under zero on Stage. Supplementary only: the zero line (11:1) and the "Shortfall" label carry the meaning |

Red text is never set on forest.

## Type

| Role | Face | Sizes |
|---|---|---|
| Display | Instrument Serif (+ italic) | Stage hero 300, titles 112, lead 60; Dashboard headline 72–172 |
| UI | Inter Tight 400/500/600 | Stage body 34, labels 28; Dashboard body 17–22 |
| Numbers | IBM Plex Mono 400/500/600 | Stage figures 48–72, readouts 28 |

- Instrument Serif has no ₹. "GC Rupee" (the ₹ glyph from Inter Tight) comes first in the display stack. Checked in Edge: every ₹ is drawn by a shipped face, never a system font.
- Indian grouping (₹2,00,000) and lakh wording (₹2 lakh). Other currencies ($, €, £, ¥, AED) appear only as faint texture symbols, never as amounts.
- Stage: every text in the critical layer is ≥ 28 px (checked at 4 sizes). Dashboard: nothing under 12 px at 1280×720.

## Components

- **Carton** (SVG): front view (A, used) or slight isometric (B, in the style tile). Flaps hinge open, tape is cut, label shows 01–04, name and a count.
- **Chart** (SVG): 13 weeks, zero line, hatch below zero in alert, low point marked. DrawSVG draws it on Stage.
- **Chips**: label (28 px caps) + value (mono). Shortfall chip = paper with an alert edge. Good-news chip = mint.
- **Slip, letter, stamp, file tag, ledger, ticker, HUD, presenter buttons.**
- **Money layer** (canvas, Dashboard hero only): original note, coin, bundle and CLAIM-stamped paper sprites, 3 depth layers, max 60 objects (25 on this laptop), fades out near text and buttons.

## Stage scenes (exactly 9)

1. **Boot.** Terminal lines, then the GapCast wordmark rises; "DEMO · FICTIONAL DATA" stamp; four cartons stacked.
2. **Problem.** "PROFITABLE ON PAPER." / "SHORT ON CASH." Three slips: pay now → paid later → the gap. File tags.
3. **Files.** "3 FILES IN." Two engines → 1 screen. The counts line.
4. **Forecast (signature).** "NEXT 13 WEEKS". The line draws itself, dips to −₹2,00,000 in week 2; shortfall card; chips on the left and right of the speaker band.
5. **Money owed.** Counter to ₹63,000. Ledger of 5 claims with bills; top 3 in mint with "Claim first".
6. **What-if.** The line morphs to "top 3 paid". Gap −₹2,00,000 → −₹1,51,800; weeks below zero 3 → 2; +₹48,200. "It doesn't fix everything."
7. **Message.** The rank-1 letter types out; Copy → Copied; stamp "The owner hits send. Not us."
8. **Honest.** Code does the maths. AI reads the PDFs. The owner decides. Four tags.
9. **Outro.** GapCast, tagline, the cartons open.

## Layout rules (checked by `scripts/shoot.mjs`)

- 96 px margin on every edge. Speaker band (x 480–1440, y ≥ 670) holds nothing important; press G to see it.
- Below the scene-4 and scene-6 charts only the two side columns hold chips (x ≤ 480 or x ≥ 1440, 384 px wide).
- No horizontal scroll anywhere; no text covered by another layer.

## Known deviations

- Scene 4's "Lowest · Shortfall" label wraps onto two lines to stay out of the speaker band.
- Tablet and phone layouts are not built (spec Phase 6).
