# GAPCAST: build brief for Claude Code

**What:** a stage backdrop (motion demo) and a demo dashboard
**Version:** v1 · 10 Dec 2026

> Save this file as `GAPCAST_BUILD.md` in the project root. It is the single source of truth. Where any older file (for example `SPEC.md`) disagrees with it, this file wins.

---

## 0. How you (Claude Code) must work

1. Read this whole file before you do anything. Read it again at the start of every phase, and again after any context compaction.
2. Work in the phases in §13. At the end of a phase:
   - run every check listed for that phase;
   - show me the real output;
   - then **STOP and WAIT for my "OK"**.
   Never start the next phase on your own.
3. **Never invent numbers.** Every rupee amount, date, count and percentage on screen must come from `site/data/demo.json`, which the Python engine generates. Hard-coded numbers are allowed only in two places: the engine's answer-key tests and this brief.
4. **Never say something works unless you ran it and saw the result.** Show me the evidence: test output, a screenshot, or the console log.
5. If anything in this brief is wrong, contradictory or impossible on this laptop, **STOP and tell me**. Do not quietly work around it, weaken a security rule, or swap a library.
6. Install only what §12 lists, and pin exact versions. Ask before adding anything else.
7. Use the installed skills (§12.4). If a skill's advice conflicts with this brief, this brief wins. Tell me about the conflict.
8. Keep a `CHANGELOG.md` with one line per change, grouped by phase.
9. The laptop is weak: 4 GB RAM, dual-core i3, Windows.
   - Run one dev server at a time.
   - Close any browser you open from a script.
   - Keep every build step light.
10. Never use `--dangerously-skip-permissions` or bypass mode.

> **REMEMBER: MAKE IT SECURE. NO ONE SHOULD BE ABLE TO HACK IT. ADD AS MUCH SECURITY AS YOU CAN: EVERYTHING IN OUR PLAN AND EVERYTHING POSSIBLE ON THIS LAPTOP. MAKE NO MISTAKES. DOUBLE-CHECK EVERYTHING.**
>
> No software is "unhackable". So security here works in two ways:
> - **Leave nothing worth attacking:** no server code we wrote, no login, no database, no cookies, no API keys, no real data, no third-party requests.
> - **Harden everything that is left.** §10 lists every measure. All of them are required.

---

## 1. What we are building

**GapCast** is for small Indian FMCG distributors. It does four things:
- shows the week their cash runs short (a 13-week forecast);
- shows how much money suppliers owe them (scheme rebates, damage credit notes, price-drop differences, short supply, expiry returns), ranked, with the bill numbers behind each claim;
- shows a what-if line: cash if the top 3 claims are paid;
- drafts a polite claim message that **the owner** copies and sends.

Plain Python code does every rupee calculation. AI only reads messy PDFs and drafts text, and code checks the AI's numbers. The tool is read-only: no money moves, and nothing is sent without the owner.

**The one-screen story:** "Your cash goes ₹2 lakh short in the week of 21 December. Suppliers owe you ₹63,000. Claim these 3 first."

**Where this is used:** this plays on the projector or TV **behind us while we speak**. It is also screen-recorded for our pitch video. One static website has two modes:

| Mode | Priority | What it is |
|---|---|---|
| **STAGE** (default) | P0 | 9 full-screen motion scenes that tell the story and show the product working. The presenter advances with the keyboard or a clicker. An optional auto-play loop (about 98 s) is for recording. |
| **DASHBOARD** | P0, built after Stage | One interactive screen for Q&A and live demo: cash chart, what-if toggle, claims list, drafted message with a Copy button. |

Everything runs **offline** on our laptop from `127.0.0.1`. The data is fictional only.

**Vibe:**
- grunge Y2K × cybercore × halftone;
- only black, white and acid green;
- Gen Z energy with finance-grade discipline: a clean grid, crisp numbers, and nothing wobbly where money is shown;
- loud in the texture, calm in the data.

---

## 2. Non-negotiables

Tick each one at the end of every phase.

- [ ] All numbers come from `demo.json`. Nothing is hard-coded in HTML, CSS or JS. A script (§14) proves this.
- [ ] The engine matches the answer key in §3 to the rupee. pytest proves it.
- [ ] Zero network requests to anything except `127.0.0.1:8000`. No CDNs, no Google Fonts, no analytics.
- [ ] Zero console errors, zero warnings and zero CSP violations in Edge and Chrome.
- [ ] Only 3 colours appear (§8.1), plus their transparencies.
- [ ] Critical content never enters the speaker band (§6.2). An automated check proves it.
- [ ] Readable from the back of a room: minimum text sizes in §8.2.
- [ ] Runs smoothly on this laptop: performance budget in §9.4.
- [ ] `prefers-reduced-motion` is fully supported.
- [ ] No flashing more than 3 times per second, and no full-screen white flashes.
- [ ] "Fictional data" is visible on every scene.
- [ ] Every item in §10 is done.

---

## 3. The story and the answer key (exact numbers; tests must match)

### 3.1 The fictional distributor

| Field | Value |
|---|---|
| Name | Demo Distributors (fictional), Jaipur |
| As-of date | Monday 14 Dec 2026 |
| Forecast window | 13 weeks, Monday to Sunday: week 1 starts Mon 14 Dec 2026, week 13 starts Mon 08 Mar 2027 and ends Sun 14 Mar 2027 |
| Opening bank balance on 14 Dec 2026 | ₹1,20,000 |
| Money | Whole rupees as Python `int`. **Never floats.** |

### 3.2 Weekly cash (closing = previous closing + cash in − cash out)

| Wk | Starts (Mon) | Label | Cash in | Cash out | Closing | Closing if top 3 paid |
|---|---|---|---|---|---|---|
| 1 | 2026-12-14 | 14 DEC | 1,85,000 | 2,70,000 | 35,000 | 35,000 |
| 2 | 2026-12-21 | 21 DEC | 1,40,000 | 3,75,000 | **−2,00,000** | **−1,51,800** |
| 3 | 2026-12-28 | 28 DEC | 2,10,000 | 1,32,000 | −1,22,000 | −73,800 |
| 4 | 2027-01-04 | 04 JAN | 2,25,000 | 1,34,000 | −31,000 | 17,200 |
| 5 | 2027-01-11 | 11 JAN | 2,05,000 | 1,28,000 | 46,000 | 94,200 |
| 6 | 2027-01-18 | 18 JAN | 1,90,000 | 1,48,000 | 88,000 | 1,36,200 |
| 7 | 2027-01-25 | 25 JAN | 1,70,000 | 1,97,000 | 61,000 | 1,09,200 |
| 8 | 2027-02-01 | 01 FEB | 2,15,000 | 1,71,000 | 1,05,000 | 1,53,200 |
| 9 | 2027-02-08 | 08 FEB | 1,95,000 | 1,68,000 | 1,32,000 | 1,80,200 |
| 10 | 2027-02-15 | 15 FEB | 1,60,000 | 1,98,000 | 94,000 | 1,42,200 |
| 11 | 2027-02-22 | 22 FEB | 1,85,000 | 1,61,000 | 1,18,000 | 1,66,200 |
| 12 | 2027-03-01 | 01 MAR | 2,00,000 | 1,67,000 | 1,51,000 | 1,99,200 |
| 13 | 2027-03-08 | 08 MAR | 1,90,000 | 1,65,000 | 1,76,000 | 2,24,200 |

- Total cash in is ₹24,70,000. Total cash out is ₹24,14,000.
- Week 2's cash out includes one big supplier payment: **"Zorbo Foods · year-end stock · ₹2,60,000"**.
- What-if rule: the top 3 claims (₹48,200 in total) arrive in **week 2**, so every closing from week 2 onward rises by ₹48,200. Week 1 is unchanged.

### 3.3 Money suppliers owe: open claims (ranked by amount high→low, ties broken by oldest first)

| Rank | Supplier (fictional) | Reason | Bills | Pending since | Days pending (at 14 Dec) | Amount |
|---|---|---|---|---|---|---|
| 1 | Zorbo Foods | Scheme rebate · Sep quarter target met | ZF/26/0412, ZF/26/0433, ZF/26/0458 | 2026-10-14 | 61 | ₹21,500 |
| 2 | Quillo Snacks | Damaged stock · credit note promised | QS-7781, QS-7804 | 2026-10-30 | 45 | ₹14,800 |
| 3 | Brightmint Care | Price drop · old stock difference | BMC/1192 | 2026-11-06 | 38 | ₹11,900 |
| 4 | Fizzlo Drinks | Short supply · billed 120 cases, got 112 | FD-20931 | 2026-11-23 | 21 | ₹8,600 |
| 5 | Masala Orbit | Expired stock · return accepted | MO/556 | 2026-10-05 | 70 | ₹6,200 |

- Total owed: **₹63,000**. Top 3: **₹48,200**.
- Claims logic is **expected − received** for each item; only non-zero open amounts appear.
- The fixtures must also contain **at least 3 credits that were already received** (settled). These must NOT appear in the claims list, and a test checks this. Examples:
  - Quillo Snacks, August damage, ₹4,200, received;
  - Fizzlo Drinks, Diwali scheme, ₹9,000, received;
  - Brightmint Care, display rent, ₹3,500, received.

### 3.4 Derived headline numbers (the engine computes these; tests assert them)

| Key | Value |
|---|---|
| Lowest closing | −₹2,00,000 in week 2 (21 DEC) |
| Weeks below zero | 3 (weeks 2, 3, 4) |
| First week back above zero | week 5 (11 JAN) |
| Lowest closing if top 3 paid | −₹1,51,800 in week 2 |
| Weeks below zero if top 3 paid | 2 |
| First week back above zero if top 3 paid | week 4 (04 JAN) |
| Gap reduction | ₹48,200 = 24.1% of ₹2,00,000 (one decimal place) |

**Honesty rule:** ₹63,000 owed does **not** cover a ₹2 lakh gap. No copy, animation or caption may suggest that claiming fixes the shortfall. The what-if message is: *the gap shrinks by ₹48,200 and there is one fewer week below zero*.

### 3.5 Drafted claim message for rank 1 (exact text; the engine builds it from data)

```
Namaste Zorbo Foods team,

Our scheme rebate of ₹21,500 for the September quarter is still pending (bills ZF/26/0412, ZF/26/0433, ZF/26/0458). Could you please issue the credit note this week?

Thank you,
Demo Distributors
```

Write one template message per claim, built from that claim's fields. Each reason type gets its own template. A test checks that every message contains its claim's exact amount and every one of its bill numbers.

### 3.6 Rupee formatting (Indian grouping). Implement the same rules in Python and JS, and test both.

- `inr(200000)` → `₹2,00,000`
- `inr(-200000)` → `−₹2,00,000`. The sign is **U+2212 MINUS SIGN**, not a hyphen. `Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0})` outputs a hyphen-minus (U+002D), so replace it.
- `inr(-151800)` → `−₹1,51,800` · `inr(63000)` → `₹63,000` · `inr(999)` → `₹999` · `inr(0)` → `₹0` · `inr(1234567)` → `₹12,34,567` · `inr(10000000)` → `₹1,00,00,000`
- Short form for headlines:
  - `inr_lakh(200000)` → `₹2 lakh`
  - `inr_lakh(151800)` → `₹1.52 lakh` (2 decimal places, trailing zeros stripped)
- Chart axis form:
  - `axis(100000)` → `₹1L`
  - `axis(-200000)` → `−₹2L`
  - `axis(0)` → `₹0`
- Dates on screen:
  - week labels in the uppercase form above (`21 DEC`);
  - long form `Mon 14 Dec 2026`;
  - never American format.

---

## 4. Engine (Python 3.11+, standard library only)

There is no pandas in this build: fewer dependencies means a smaller attack surface, and the demo doesn't need it.

```
engine/
  money.py      inr(), inr_lakh(), axis(): integer maths only
  fixtures.py   deterministic fictional data (fixed seed 2026)
  forecast.py   weekly aggregation → closings, what-if, summary
  claims.py     expected − received → open claims → ranking
  messages.py   template drafts per reason type
  validate.py   checks the output shape before writing (stdlib, no jsonschema)
  build.py      writes site/data/demo.json (UTF-8, ensure_ascii=False, indent=2, sorted keys)
tests/
  test_answer_key.py   every number in §3, all formatting cases
  test_rules.py        ranking, settled credits excluded, Mondays, 13 weeks,
                       message contents, the committed demo.json equals a fresh build
```

**Fixtures.** Generate individual fictional transactions that sum **exactly** to each week's cash in and cash out in §3.2:
- inflows: shop receipts, 8–14 per week, multiples of ₹100, all positive, deterministic;
- outflows: supplier payments, salaries, rent, transport;
- counts for scene 3, stored in `meta.counts`: purchase bills, credit notes, scheme circulars, sales invoices, bank lines.

The UI shows only the counts the engine wrote; it never makes up its own.

**Commands:**
- `python -m engine.build`
- `python -m pytest -q`

Both must pass before any UI work.

---

## 5. `demo.json` contract (schema_version 1)

```json
{
  "schema_version": 1,
  "meta": {
    "product": "GapCast",
    "distributor": "Demo Distributors (fictional)",
    "city": "Jaipur",
    "as_of": "2026-12-14",
    "currency": "INR",
    "fictional": true,
    "counts": {"purchase_bills": 0, "credit_notes": 0, "scheme_circulars": 0, "sales_invoices": 0, "bank_lines": 0}
  },
  "assumptions": ["Top 3 claims assumed paid in week 2", "..."],
  "opening_balance": 120000,
  "weeks": [
    {"n": 1, "start": "2026-12-14", "label": "14 DEC", "cash_in": 185000, "cash_out": 270000, "closing": 35000, "closing_if_top3": 35000}
  ],
  "big_payments": [{"week": 2, "payee": "Zorbo Foods", "note": "year-end stock", "amount": 260000}],
  "summary": {
    "lowest": {"week": 2, "amount": -200000},
    "weeks_below_zero": 3,
    "first_week_above_zero_after_gap": 5,
    "lowest_if_top3": {"week": 2, "amount": -151800},
    "weeks_below_zero_if_top3": 2,
    "first_week_above_zero_after_gap_if_top3": 4,
    "gap_reduction_pct": 24.1
  },
  "claims": [
    {"rank": 1, "supplier": "Zorbo Foods", "reason_type": "scheme_rebate", "reason": "Scheme rebate · Sep quarter target met",
     "bills": ["ZF/26/0412", "ZF/26/0433", "ZF/26/0458"], "pending_since": "2026-10-14", "days_pending": 61,
     "amount": 21500, "top3": true, "message": "Namaste Zorbo Foods team, ..."}
  ],
  "totals": {"owed": 63000, "top3": 48200}
}
```

- The `counts` values above are placeholders (0). The engine writes the real counts.
- The JS loader (`site/js/data.js`) validates this shape **before** anything renders:
  - types, value ranges, exactly 13 weeks, 1–20 claims;
  - string length caps (supplier ≤ 40, message ≤ 600);
  - no unknown top-level keys.
- On failure, show one plain screen: "Demo data failed its check. Run the engine again." No stack traces on screen.

---

## 6. STAGE mode

### 6.1 Frame and scaling
- Design on a fixed **1920×1080 logical stage** that scales with one CSS `transform: scale()` to fit any screen, letterboxed in black, centred.
- It must look right on:
  - 1920×1080;
  - 1366×768 (common laptops);
  - **1024×768**, because many Indian college projectors are 4:3. It letterboxes there; nothing is cut off.
- No scrolling anywhere in Stage mode.

### 6.2 Speaker band and safe areas
- **Projector margin:** keep 5% (96 px) clear on every edge for critical content. Decoration may bleed.
- **Speaker band:** the speaker stands in front of the bottom-centre of the screen.
  - Default box: x 25%–75%, y 62%–100%.
  - Make it a config value (`speakerBand` in `site/js/config.js`), because we will adjust it at the venue.
  - Inside the band: **only** ambient things (ticker, texture, decoration).
  - Every headline, number, chart line, claim row and message must sit outside the band.
- Mark every critical element with `data-critical`. An automated check (§14) fails if any `data-critical` box overlaps the band.
- Key `G` toggles an overlay that outlines the band and the margins, for rehearsal.
- **Mostly black backgrounds:** bright frames light up the speaker's face and wash them out. White areas stay small.

### 6.3 Persistent layer (the "extra text" that makes it feel alive)

These sit at 40–60% opacity and stay quieter than the scene content. All text must be real and relevant. No lorem ipsum. No fake metrics, users, testimonials or logos.

**Top-left:**
- `GAPCAST.EXE` plus a ✦ (SVG) and `v0.1`.

**Top-right HUD** (Silkscreen 20 px):
- `03/09 · MANUAL` or `03/09 · AUTO`;
- a 4 px progress bar along the very top edge;
- key `H` hides it.

**Left edge, vertical text:**
- `13-WEEK CASH FORECAST // MONEY SUPPLIERS OWE`.

**Bottom-left micro-readout**, updated per scene:
- for example `AS OF 14.12.2026 · WK 02 · DEMO DISTRIBUTORS (FICTIONAL)`.

**Bottom-right:**
- a decorative SVG barcode;
- the text `ALL NAMES & NUMBERS FICTIONAL`.

**Corners:**
- registration crosshairs.

**Bottom ticker** (marquee, full width, 64 px tall, acid bar, black text, constant speed, seamless loop):
- `SEE THE GAP ✦ CLAIM THE CASH ✦ 13-WEEK CASH FORECAST ✦ MONEY SUPPLIERS OWE YOU ✦ CODE DOES THE MATHS ✦ THE OWNER DECIDES ✦ DEMO · FICTIONAL DATA ✦`

**Background:**
- static film grain (pre-made tile, moved with stepped transforms);
- faint scanlines;
- a halftone dot field that drifts slowly.

### 6.4 Controls (keyboard and presenter clicker)

| Key | Action |
|---|---|
| `→` `Space` `PageDown` `Enter` | Next. If the scene is still animating in, the first press finishes the entrance instantly; the next press moves on. |
| `←` `PageUp` `Backspace` | Previous scene, shown in its finished state (no replay) |
| `1`–`9` | Jump to that scene (finished state) |
| `A` | Toggle auto-advance (default **off**). When on, scenes advance on their durations and loop 9 → 1. |
| `B` or `.` | Black screen on/off (clicker "blank" buttons send these) |
| `F` | Fullscreen on/off |
| `H` | Hide/show HUD |
| `G` | Speaker-band and margin overlay |
| `D` | Switch to Dashboard mode (`D` or `Esc` returns) |
| `R` | Restart from scene 1 |

Other behaviour:
- Most presenter clickers send `PageDown`/`PageUp`; test them (§15).
- The mouse does nothing in Stage mode, so a stray click can't skip a scene.
- Hide the cursor after 1.5 s without movement.
- Request a **Screen Wake Lock** while in Stage mode so the laptop doesn't sleep mid-pitch. If the browser refuses, show a small HUD note: `WAKE LOCK OFF: SET SCREEN SLEEP TO NEVER`.

### 6.5 URL parameters (strict whitelist)

| Parameter | Effect |
|---|---|
| `?auto=1` | Start in auto-advance with the HUD hidden (for recording) |
| `?scene=N` | Start at scene N (1–9) |
| `?still=1` | Render each scene's finished state with no motion (for screenshot tests) |
| `?mode=dashboard` | Open in Dashboard mode |

Parsing rules:
- Integers are range-checked.
- Unknown parameters are ignored.
- URL values are **never** put into the page.

### 6.6 Scenes

Durations live in `config.js` so we can retime them to our speech. "Copy" is exact text; `{…}` means "filled from demo.json".

| # | Name | Duration |
|---|---|---|
| 1 | Boot + logo | 8 s |
| 2 | The problem | 10 s |
| 3 | 3 files in | 10 s |
| 4 | The forecast | 14 s |
| 5 | Money owed | 14 s |
| 6 | What-if | 12 s |
| 7 | The claim message | 12 s |
| 8 | How it stays honest | 10 s |
| 9 | Outro | 8 s |
| | **Total** | **98 s** |

**Scene 1: Boot + logo**
- Terminal lines type on at top-left (JetBrains Mono, 32 px, ScrambleText for the values):
  ```
  > booting GAPCAST.EXE
  > files: 3 · engines: 2 · screens: 1
  > forecast window: 13 weeks
  > status: READY
  ```
- Then a halftone burst from upper centre, and the wordmark **GAPCAST** slams in:
  - Unbounded 800, about 260 px, acid on black;
  - letters drop in with a stepped ease.
- Under it, in white: `SEE THE GAP. CLAIM THE CASH.`
- Sticker, rotated −6°, top-right: `DEMO · FICTIONAL DATA`.
- Idle: the cursor blinks after the last terminal line, and the halftone drifts.

**Scene 2: The problem**
- Headline, 2 lines, about 120 px:
  - `PROFITABLE ON PAPER.`
  - `SHORT ON CASH.`
  - The second line is acid, with a hatch underline.
- Flow row: three Y2K window cards connected by SVG arrows, appearing in turn:
  1. `YOU PAY SUPPLIERS NOW`
  2. `SHOPS PAY YOU LATER`
  3. `THE GAP IN BETWEEN` (this card is acid)
- Second beat: `Plus money suppliers owe you, stuck in PDFs, paper and WhatsApp.`
- Three file-chip stickers: `SCHEME_CIRCULAR.PDF` · `CREDIT NOTE · PENDING` · `PAPER LEDGER`.
- **No statistics** on this scene. We haven't measured these pains for Indian distributors yet.

**Scene 3: 3 files in**
- Headline: `3 FILES IN.`
- Three Y2K windows fly in, each with a stepped progress bar:
  - `purchase_bills.pdf`, subline "bills · credit notes · scheme terms";
  - `sales_invoices.xlsx`, subline "Tally / Excel export";
  - `bank_statement.csv`, subline "+ opening balance {inr(opening_balance)}".
- A scan line sweeps across them, then the counts resolve with ScrambleText: `READ: {purchase_bills} bills · {credit_notes} credit notes · {scheme_circulars} scheme circulars · {sales_invoices} invoices · {bank_lines} bank lines`.
- The windows then collapse into two labelled engines:
  - `CASH ENGINE · 13-WEEK FORECAST`
  - `CLAIMS ENGINE · MONEY OWED`
- Then an arrow points to `1 SCREEN`.
- Footnote: `Demo files are fictional.`

**Scene 4: The forecast**
- Title: `NEXT 13 WEEKS`, with subtitle `{distributor} · as of {Mon 14 Dec 2026}`.
- Headline sentence (white, 56 px): `Cash goes {inr_lakh(-lowest)} short in the week of {21 December}.`
- Chart: hand-built SVG, plotted area about x 5–95%, y 22–60%.
  - 13 week labels; zero line white, 2 px, dashed.
  - The line draws left to right (DrawSVG, 1.8 s) and the points pop in.
  - When the line crosses below zero:
    - the region below zero fills with the acid diagonal **hatch**;
    - the stage does one 3 px shake (0.25 s);
    - a sticker slams onto the week-2 point: `{inr(lowest)}` (Unbounded, 96 px) over `WEEK OF {21 DEC}`.
- Stat chips, top-right:
  - `LOWEST {inr(lowest)}`
  - `WEEKS BELOW ZERO {3}`
  - `BACK ABOVE ZERO WK {05} · {11 JAN}`
- Idle: the week-2 point pulses (scale 1 → 1.15, yoyo, 1.2 s) and the hatch stripes slide slowly.

**Scene 5: Money owed**
- Headline: `SUPPLIERS OWE YOU` plus a counter that counts up from ₹0 to `{inr(totals.owed)}`.
  - 1.4 s, integer steps, Indian format throughout.
  - It must end on the exact string.
- Claims table: rank · supplier · reason · bills · days pending · amount.
  - Rows stagger in (0.08 s apart).
  - The top 3 rows turn acid with black text, and each gets a `CLAIM FIRST` sticker.
- Caption: `Ranked by amount, then oldest first. Every claim shows its bills.`
- Footnote: `Suppliers and bills are fictional.`

**Scene 6: What-if**
- Headline: `WHAT IF THE TOP 3 PAY?`
- Same chart:
  - the baseline turns into a dashed white "ghost";
  - the acid line rises from week 2 onward by `{inr(totals.top3)}`;
  - animate this by tweening the 13 point values and rebuilding the path (no paid plugin needed).
- Callouts:
  - `GAP {inr(lowest)} → {inr(lowest_if_top3)}`
  - `WEEKS BELOW ZERO {3} → {2}`
  - `+{inr(top3)} BACK FROM 3 CLAIMS`
- Honest line (white, 44 px): `It doesn't fix everything. It shows which {inr(top3)} to chase first.`

**Scene 7: The claim message**
- Headline: `DRAFTED. NOT SENT.`
- A Y2K window titled `DRAFT_01.TXT · {supplier}`. The rank-1 message from `demo.json` types on at about 40 characters per second.
- Then a `COPY` button press is animated (scale 0.96 → 1); it changes to `COPIED` with an SVG check icon.
- Sticker: `THE OWNER HITS SEND. NOT US.`

**Scene 8: How it stays honest**
- Three lines slam in one at a time (Unbounded, about 96 px), each with an index label:
  - `01 CODE DOES THE MATHS.`
  - `02 AI READS THE PDFs.`
  - `03 THE OWNER DECIDES.`
- Chips: `READ-ONLY` · `NO MONEY MOVES` · `NOTHING SENT WITHOUT THE OWNER` · `AI TEXT CHECKED AGAINST THE NUMBERS`

**Scene 9: Outro**
- `GAPCAST` wordmark and `SEE THE GAP. CLAIM THE CASH.`
- Under it: `Built for India's FMCG distributors.`
- Optional team line from config (`teamLine`, default empty).
- Footer: `Prototype on fictional data. Not legal, tax or financial advice.`
- In auto mode, loop back to scene 1 with a short glitch transition.

### 6.7 Transitions between scenes
- 0.4–0.6 s per transition.
- Use one of: a stepped wipe, a hard cut with a 2-frame glitch slice, or a halftone dissolve.
- Previous scene content leaves completely; nothing piles up.
- Kill finished timelines (`timeline.kill()`) so memory stays flat across 30+ loops.

### 6.8 No audio
None at all. We are talking over it.

---

## 7. DASHBOARD mode

**Layout:** the same 1920×1080 scaled frame and the same design tokens.

**Top bar:**
- wordmark;
- `{distributor} · as of {date}`;
- sticker `DEMO · FICTIONAL DISTRIBUTOR · NOT REAL DATA`;
- button `LOAD DEMO FILES`.

**Before loading:** the empty state reads `No files loaded yet.` with the button. Clicking it:
- plays a 3-second compressed version of scene 3;
- then reveals the dashboard;
- **does not upload anything.** There is no `<input type=file>` in this build.

**Left (62%): the cash chart.**
- Segmented toggle: `NOW` | `IF TOP 3 PAID`. It switches between the two precomputed lines, with a 0.5 s tween. JS does **no** money maths; the engine already computed both.
- Three stat chips that update with the toggle.

**Right (38%): the claims list.**
- 5 rows; the top 3 are marked.
- Clicking a row (or pressing Enter on it) opens its drafted message in a panel.
- `COPY` uses `navigator.clipboard.writeText()`; `127.0.0.1` counts as a secure context. On success show `COPIED`. On failure, select the text and show `Press Ctrl+C`.

**Keyboard and accessibility:**
- Everything is keyboard reachable with a visible 3 px acid focus ring and a logical tab order.
- The chart has a text alternative: a visually hidden table of the weeks.

**Rules:**
- No scrolling at 1920×1080.
- Body text ≥ 22 px here, because this is closer viewing.

---

## 8. Design system

> **Superseded by §17 (visual redesign, 12 Dec 2026).** Kept as the record of the first design.

### 8.1 Colour (only these, plus their transparencies)

```css
--gc-black: #0A0A0A;   /* background, about 85% of every frame */
--gc-white: #F4F4EE;   /* text; warm white glares less on projectors */
--gc-acid:  #C6FF00;   /* ONE focal point per scene + the ticker */
--gc-white-dim: rgb(244 244 238 / .6);
--gc-line:  rgb(244 244 238 / .18);
--gc-acid-dim: rgb(198 255 0 / .35);
```

- There is no red. **"Below zero" is always shown the same way:** acid diagonal hatch plus a true minus sign. Use it for the chart area under zero and for negative stat chips.
- Compute and report the contrast ratio of every text and background pair. Readable text needs ≥ 4.5:1.

### 8.2 Type (self-hosted, OFL licences, from npm, see §12)

| Role | Font | Use |
|---|---|---|
| Display | **Unbounded** 700/800 | wordmark, headlines, big numbers |
| Data | **JetBrains Mono** 400/700 | tables, terminal, readouts; `font-variant-numeric: tabular-nums` |
| Micro labels | **Silkscreen** 400 | HUD, stickers, tiny caps labels |

**The ₹ glyph problem (verified 10 Dec 2026, Fontsource 5.3.1):**
- JetBrains Mono has **no ₹ glyph** in any subset.
- Unbounded has ₹ **only in its `latin-ext` subset** file.
- None of the three fonts has ✦, ✓ or →.

Fixes:
1. Self-host Unbounded **latin + latin-ext** woff2 files with the correct `unicode-range`.
2. Add `@font-face { font-family: "GC Rupee"; src: url(…unbounded-latin-ext-700-normal.woff2); unicode-range: U+20B9; }` and put `"GC Rupee"` **first** in the mono and display stacks, so ₹ always renders from Unbounded.
3. Draw every symbol (✦ ✓ → arrows, stars, crosshairs) as **inline SVG**, never as font glyphs.
4. Verify: a Playwright check renders "₹2,00,000" and confirms no fallback font is used. Also run `fontTools` on the shipped woff2 files to confirm ₹ (U+20B9) is present in the file mapped to it.

**Minimum sizes at 1920×1080 logical, Stage mode** (Dashboard: body text ≥ 22 px, §7):

| Text | Minimum |
|---|---|
| Readable text | 28 px |
| Headlines | ≥ 96 px |
| Key numbers | ≥ 72 px |
| Decoration | may be smaller, never critical |

Use no font weight below 400 on the projector. Uppercase is for labels and headlines; explanatory lines use sentence case.

### 8.3 Textures and components
- **Halftone:** CSS `radial-gradient` dot pattern with a gradient `mask-image` for the fade. Static, or drifted with transform only.
- **Grain:** one small noise tile generated **locally** by a Python script (stdlib PNG writer) into `site/img/noise.png`. Never downloaded. Animate it only with stepped `translate`.
- **Scanlines:** a static `repeating-linear-gradient` overlay at about 6% opacity.
- **Hatch:** an SVG `<pattern>` of 45° acid lines.
- **Y2K window:**
  - 3 px border;
  - title bar with the file name in Silkscreen plus `_ □ ×` drawn in SVG;
  - a hard offset shadow (`8px 8px 0` acid or white), static, never animated.
- **Stickers:** rounded or star-shaped labels, Silkscreen text, rotated ±3–8°. **Only stickers rotate**; headlines and numbers never do.
- **Grid:** 12 columns, 96 px outer margins, 24 px gutters.
- **Restraint rules:**
  - max 2 textures behind any reading text;
  - **never texture over numbers**;
  - one acid focal point per scene;
  - no emoji;
  - no gradients except halftone;
  - no glassmorphism, no blur filters;
  - at most one static acid text-shadow glow per scene.
- **Forbidden:** stock photos, people, brand logos, real company names, invented metrics or testimonials.

### 8.4 Design approval gate (Phase 2)

Before building any scene, deliver:
1. `design/DESIGN_PLAN.md`: palette, contrast table, type scale, grid, textures, components, motion language, and a storyboard line for each of the 9 scenes.
2. `site/styletile.html`: one static page showing every token and component.
3. Playwright screenshots of the style tile at 1920×1080 and 1024×768.

Then wait for my OK.

---

## 9. Motion system

> **Superseded by §17 (visual redesign, 12 Dec 2026).** Kept as the record of the first design.

### 9.1 Library
- GSAP 3, vendored locally, with these plugins only:
  - SplitText (text splits),
  - DrawSVGPlugin (chart draw),
  - ScrambleTextPlugin (terminal and readouts),
  - CustomEase (if needed).
- All are free and included in the `gsap` npm package.
- No ScrollTrigger and no ScrollSmoother (Stage mode has no scrolling).
- No Three.js or WebGL.

### 9.2 Language: "snap and slam"

| Element | Timing and ease |
|---|---|
| Entrances | 0.25–0.5 s, `expo.out` or `steps(6)` for Y2K pixel moves |
| Sticker slams | scale 1.4 → 1 with a little overshoot, `back.out(2)` |
| Text | SplitText chars or lines, stagger 0.02–0.04 s |
| Chart draw | 1.8 s, `power2.inOut` |
| Counters | 1.2–1.4 s, integer snapping, final frame set to the exact formatted string |
| Glitch slices | ≤ 0.3 s, at most once per scene |
| Idle loops (after the entrance) | low amplitude, slow (≥ 1.2 s cycles) |

The screen is never static, and never distracting.

### 9.3 Reduced motion

With `gsap.matchMedia()` and `(prefers-reduced-motion: reduce)`:
- every scene becomes a 0.2 s opacity crossfade;
- no marquee, no shake, no glitch, no scramble;
- counters show the final value at once.

The test suite runs once with reduced motion emulated.

### 9.4 Performance budget (this laptop is the target)
- Animate **only `transform` and `opacity`**. The exceptions are SVG `strokeDashoffset` (DrawSVG) and the path `d` rebuild for 13 points.
- Never animate filters, box-shadow, width/height/top/left, or `background-position` on large layers.
- At most about 150 elements animating at once. One `requestAnimationFrame` loop: GSAP's ticker.
- `will-change` only on the ticker and grain layers.
- Targets in Edge at 1920×1080:
  - ≥ 50 fps during transitions;
  - ≥ 30 fps with Chrome DevTools **4× CPU throttling**;
  - no long tasks > 50 ms during transitions;
  - JS heap flat (±10%) after 3 full auto loops.
- Photosensitivity: no flashes faster than 3 per second, and no full-screen white flashes (WCAG 2.3.1).

---

## 10. Security (all required)

### 10.1 Attack surface: keep it near zero
- Static files only. No backend we wrote, no login, no forms, no database, no cookies.
- No `localStorage`, `sessionStorage` or IndexedDB.
- No file upload, no API keys, no live AI calls, no real data.
- **No API key exists on this laptop for this build.** If you ever think you need one, stop and ask.
- Zero third-party requests at runtime: no CDN, Google Fonts, analytics, embeds or iframes.

### 10.2 Code rules (a grep check enforces these, §14)
- Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, string `setTimeout`/`setInterval`, or inline event handlers (`onclick=` etc.).
- Build DOM only with `createElement` and `textContent`, or with SVG created through `createElementNS`.
- No inline `<script>` or `<style>` blocks, and no `style=""` attributes in HTML (inline styles break the CSP). GSAP setting `element.style` from JS is fine.
- If a vendored GSAP plugin causes a `style-src` CSP violation:
  - stop and tell me;
  - the options are to avoid that plugin or to use a hash;
  - **never** add `'unsafe-inline'` or `'unsafe-eval'`.
- ES modules, `"use strict"` semantics, no global variables except GSAP's.
- Try adding `require-trusted-types-for 'script'` to the CSP. If it breaks a vendored GSAP plugin, **do not** write a pass-through policy. Remove that one directive and record why in `SECURITY.md`.

### 10.3 Content Security Policy

**In `index.html`** (meta tag):
```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; media-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'
```

**From `serve.py`** (HTTP header): the same policy plus `frame-ancestors 'none'`.

Since the redesign (§17) the policy is `connect-src 'none'` (the page makes no requests after load), plus `require-trusted-types-for 'script'; trusted-types 'none'`.

The page must run with **zero CSP violations**. Check the console in Edge and Chrome.

### 10.4 Local server: `scripts/serve.py` (Python stdlib only)

**Binding and access:**
- Use `ThreadingHTTPServer` bound to **127.0.0.1:8000 only**, never `0.0.0.0`.
- Check the `Host` header: allow only `127.0.0.1:8000` and `localhost:8000`, otherwise return 421. This blocks DNS-rebinding attacks.
- Allow GET and HEAD only. Anything else returns 405 with an `Allow` header.

**What it serves:**
- Files only from `site/`. Resolve the real path and reject anything outside `site/`: `..`, encoded traversal, absolute paths, symlinks that leave the folder. All return 404.
- **No directory listings** (404).
- Explicit MIME map. Any other file type returns 404.

| Extension | Content-Type |
|---|---|
| `.html` | `text/html; charset=utf-8` |
| `.css` | `text/css` |
| `.js` | `text/javascript` |
| `.json` | `application/json` |
| `.woff2` | `font/woff2` |
| `.svg` | `image/svg+xml` |
| `.png` | `image/png` |
| `.ico` | `image/x-icon` |

This also fixes the Windows wrong-MIME problem for `.js`. Never loosen the CSP to work around it.

**Headers on every response:**
- the CSP above;
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `X-Frame-Options: DENY`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`
- `Cache-Control: no-store`
- `Permissions-Policy`: deny camera, microphone, geolocation, payment and usb; allow `fullscreen=(self)` and `screen-wake-lock=(self)`. Use **only feature names the browser recognises**: the console must show no "Unrecognized feature" warnings. If clipboard needs a policy entry, verify it in Edge before adding it.

**Logging and banner:**
- Hide the server version banner.
- Log to the terminal only, never to files.

**Tests:** `tests/test_serve.py` starts the server on a free port and asserts:
- traversal is blocked;
- listings are blocked;
- a bad Host header is rejected;
- POST is rejected;
- headers are present;
- unknown file types return 404.

### 10.5 Supply chain
- **npm:** only `gsap`, `@fontsource/unbounded`, `@fontsource/jetbrains-mono`, `@fontsource/silkscreen` (runtime assets, copied into `site/`) and `playwright` (dev, tests only).
  - Use exact versions (§12) and a committed `package-lock.json`.
  - `.npmrc` contains `ignore-scripts=true`, `save-exact=true` and `fund=false`.
  - Install with `npm ci`.
- **Vendoring:** `scripts/vendor.mjs` copies only the needed files from `node_modules` into `site/vendor/` and `site/fonts/`, together with their LICENSE files. It writes `site/vendor/VENDOR.md` with each file's package, version and **SHA-256**. A test checks the hashes.
- **Python:** the engine and server use the stdlib only. Dev tools (`pytest`, `pip-audit`, `detect-secrets`) are installed in a `.venv` from `requirements-dev.txt` at the exact versions you installed.
- `npm audit` and `pip-audit` must both report **0 vulnerabilities** at the end of every phase that changes dependencies.

### 10.6 Secrets and git
- Use a **private** GitHub repo.
- `.gitignore` covers: `.env*`, `.venv/`, `node_modules/`, `.edge-profile/`, `__pycache__/`, `*.log`, `data/real/`, `recordings/`.
- Set up a `detect-secrets` baseline and a **pre-commit hook** that blocks secrets.
- Every teammate's GitHub account uses **2FA**.
- In the repo settings, turn on **secret scanning with push protection** and **Dependabot alerts**.
- Never commit real distributor data. `data/real/` must stay empty and ignored.

### 10.7 Claude Code guard rails: `.claude/settings.json`

```json
{
  "permissions": {
    "deny": [
      "Read(./.env)", "Read(./.env.*)", "Read(./data/real/**)",
      "Bash(curl *)", "Bash(wget *)",
      "PowerShell(Invoke-WebRequest *)", "PowerShell(Invoke-RestMethod *)", "PowerShell(iwr *)", "PowerShell(irm *)"
    ],
    "ask": ["Bash(git push *)"],
    "disableBypassPermissionsMode": "disable"
  }
}
```

- After writing this file, check it is valid JSON and that Claude Code loads it with no startup warnings. Tell me what `/permissions` shows.
- These rules are a speed bump, not a wall. A deny rule doesn't catch the same program called by path or through `sh -c`. **Never approve a command you don't understand.** Ask me first.

### 10.8 Security docs
`SECURITY.md` explains, in plain English:
- what is protected and how;
- what is not protected and why;
- how to run the security checks.

---

## 11. Folder layout

> **Superseded by §17 (visual redesign, 12 Dec 2026).** Kept as the record of the first design.

```
gapcast/
  GAPCAST_BUILD.md   CLAUDE.md   CHANGELOG.md   SECURITY.md   README.md
  .claude/settings.json   .gitignore   .npmrc   package.json   package-lock.json   requirements-dev.txt
  start-gapcast.bat
  engine/   tests/   scripts/ (serve.py, vendor.mjs, make_noise.py, shoot.mjs, check_static.py)
  design/ (DESIGN_PLAN.md, screenshots/)
  site/
    index.html   styletile.html
    css/ (tokens.css, base.css, stage.css, dashboard.css)
    js/ (main.js, config.js, data.js, format.js, stage.js, keys.js, dashboard.js, chart.js, scenes/01-boot.js … 09-outro.js)
    data/demo.json
    fonts/  vendor/gsap/  img/
  docs/archive/      ← move any old SPEC.md here; don't delete it
```

**`CLAUDE.md`** must contain:
- "Before any change, re-read GAPCAST_BUILD.md. Section 10 (Security) is non-negotiable. Never invent numbers; all on-screen numbers come from site/data/demo.json."
- The run and test commands.

---

## 12. Stack, versions, skills

### 12.1 Versions checked on the npm registry on 10 Dec 2026

| Package | Version | Kind |
|---|---|---|
| `gsap` | `3.15.1` | runtime, vendored |
| `@fontsource/unbounded` | `5.3.1` | runtime, vendored |
| `@fontsource/jetbrains-mono` | `5.3.1` | runtime, vendored |
| `@fontsource/silkscreen` | `5.3.1` | runtime, vendored |
| `playwright` | `1.65.2` | dev only |

- Use exactly these. If `npm audit` flags one, stop and tell me before changing it.
- The gsap package's `dist/` contains `gsap.min.js`, `SplitText.min.js`, `DrawSVGPlugin.min.js`, `ScrambleTextPlugin.min.js` and `CustomEase.min.js`. Its licence is GSAP's "Standard 'no charge' license". Copy that licence notice into `site/vendor/gsap/`.

### 12.2 Front end
- Plain HTML, CSS and vanilla JS ES modules. No framework, no bundler, no build step.
- GSAP is loaded as local classic scripts before the app module.

### 12.3 Playwright
- Use the **already-installed Microsoft Edge** with `channel: 'msedge'`, so no browser download is needed.
- If Edge isn't found, stop and ask.

### 12.4 Installed skills: use them
- **frontend-design:** for the design plan in Phase 2.
- **design-taste-frontend** (taste skill): second opinion on the design plan.
- **gsap-skills:** all GSAP code.
- **Emil Kowalski's skills:** dashboard micro-interactions (buttons, toggle, copy).
- **impeccable:** final design review in Phase 7.

---

## 13. Phases (STOP and WAIT after each)

**Phase 0: Set-up and inventory**
1. Tell me what already exists in this folder and what you will reuse.
2. Move any old `SPEC.md` to `docs/archive/`.
3. Run `git init` if needed.
4. Create `.gitignore`, `.npmrc`, `.claude/settings.json` and `CLAUDE.md`.
5. Create the venv and install the pinned dev tools.
6. Run `npm ci` with the exact versions.
7. Set up the detect-secrets baseline and the pre-commit hook.

Checks:
- the JSON files parse;
- `npm audit` and `pip-audit` report 0;
- the pre-commit hook blocks a fake test secret (then remove the fake).

**Phase 1: Engine**
- Build all of §3–§5.

Checks:
- `python -m pytest -q` passes, and you show me the output;
- print the weekly table and the claims table from `demo.json` side by side with §3, so I can see they match.

**Phase 2: Design plan**
- Vendor the fonts and GSAP (with SHA-256 hashes).
- Generate the noise tile.
- Build `serve.py` and its tests.
- Write `DESIGN_PLAN.md` and `styletile.html`.

Checks:
- server tests pass;
- style tile screenshots;
- the ₹ glyph check;
- the contrast table.

**Wait for my design approval.**

**Phase 3: Stage engine plus scenes 1–3**
- Scaling, speaker band, persistent layer, all controls, URL params, wake lock, reduced motion.

Checks: the §14 suite for these scenes.

**Phase 4: Scenes 4–9**

Checks:
- the full §14 suite;
- one full auto loop recorded as screenshots every 2 s.

**Phase 5: Dashboard mode**

Checks:
- the §14 suite on the dashboard;
- keyboard-only walkthrough;
- the copy action works.

**Phase 6: Security hardening pass**
- Go through §10 line by line.
- Add `require-trusted-types-for` if possible.
- Write `SECURITY.md`.

Checks: show proof for every §10 item.

**Phase 7: Final double-check**
- Run the whole §14 suite.
- Do the performance profile.
- Get the impeccable review and fix what it finds.
- Write `README.md` with the show-day checklist (§15) and `start-gapcast.bat`.

Report the final scorecard: every non-negotiable in §2 with PASS/FAIL and its evidence.

---

## 14. Double-check suite (automated wherever possible)

1. **Engine:** `pytest` passes: answer key, rules, server tests, vendor hashes.
2. **No hard-coded numbers:** `scripts/check_static.py` scans `site/**/*.html|css|js` (excluding `vendor/` and `data/`) and fails if it finds:
   - any ₹ amount;
   - any number with Indian grouping (`\d{1,2},\d{2},\d{3}`);
   - any of the §3 amounts as bare integers.
3. **Banned APIs:** the same script fails on `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval(`, `new Function`, `on\w+=` in HTML, `style="`, inline `<script>` with content, and inline `<style>`.
4. **External URLs:** it also fails on any `http://` or `https://` URL in `site/` outside licence files and SVG `xmlns`.
5. **Playwright (`scripts/shoot.mjs`, Edge):** for each scene 1–9 with `?still=1` and for the dashboard, at **1920×1080, 1366×768 and 1024×768**:
   - save screenshots to `design/screenshots/`;
   - fail on any console error or warning, page error, CSP violation, or request to a host other than `127.0.0.1:8000`;
   - fail if any `[data-critical]` bounding box overlaps the speaker band or the 5% margin, or overflows the stage;
   - read the visible ₹ figures and confirm they equal `inr()` of the `demo.json` values.
6. **Reduced motion:** repeat the run with `reducedMotion: 'reduce'` emulated.
7. **Look at the screenshots yourself** (open the PNGs). Report anything clipped, overlapping, unreadable or off-palette, then fix it.
8. **Copy check:**
   - spelling in Indian/British English ("maths", "cheque");
   - every sentence matches §6.6 exactly;
   - "fictional" appears on every scene.
9. **Performance:** record one auto loop in the Edge DevTools Performance panel at 4× CPU throttle and report fps, long tasks and the heap after 3 loops.
10. **Security:**
    - run the `serve.py` tests; `tests/test_serve.py` also prints every response header for one HTML file, one JS file and one font file (curl is blocked by the deny rules, so don't use it);
    - `npm audit` = 0 and `pip-audit` = 0;
    - `detect-secrets scan` is clean.

---

## 15. Show-day checklist (put this in `README.md`)

**1. Run it.** Double-click `start-gapcast.bat`. It:
- starts `serve.py` in its own window;
- opens Edge with a **separate clean profile** (`--user-data-dir="%~dp0.edge-profile" --no-first-run --new-window http://127.0.0.1:8000/`), so there are no extensions, pop-ups or saved logins;
- tells you to press `F` for fullscreen.

**2. Rehearse on the real projector or TV, with the real HDMI adapter.**
- Set the display to "Duplicate" at native resolution.
- Press `G` with someone standing where the speaker stands, and adjust `speakerBand` in `config.js` if needed.
- Test the clicker: next, back, blank.

**3. Test with Wi-Fi OFF.** It must work fully offline.

**4. Set up the laptop.**
- Plugged in, power mode "Best performance", screen sleep "Never".
- Windows **Do not disturb** on.
- WhatsApp and other apps closed.
- Close other browser windows.

**5. Make a backup.**
- Record the auto loop (`?auto=1`) with Xbox Game Bar (`Win+Alt+R`).
- Keep the MP4 on a pen drive and a phone in case the laptop fails.

**6. After the pitch:** close the server window.

---

## 16. Out of scope (don't build; tell me if you think we need it)

- Real data and real uploads.
- Login, backend, database.
- Live Claude API calls and API keys.
- Bank, Account Aggregator, GST or WhatsApp connections.
- Three.js/WebGL, sound, phone layouts, analytics, cookies.
- Hosting: a hosted link with the same headers via a `_headers` file is a P1 for later, and only when the team agrees, because a hosted link is public.

---

## 17. Visual redesign (12 Dec 2026): design system and architecture

The old site is kept in `site_backup_before_redesign/` (and old scripts in `backup_before_redesign/`). Numbers, copy and features did not change. Every figure still comes from `site/data/demo.json`.

### 17.1 Palette (only these, plus their transparencies)

| Token | Hex | Use |
|---|---|---|
| forest | #003B2F | Stage background, Dashboard ink |
| mint | #C8F2E4 | highlights, "good" chips, focus on dark |
| paper | #F3F0E8 | Dashboard background, Stage text |
| paper-shade | #F1EEE3 | slips, cards |
| sage | #4B5A50 | secondary text (on paper only) |
| slate | #303B33 | scene wipe panel; as text colour, only on paper |
| ember | #F4510B | accent bars, tags (text on ember ≥ 24 px or ≥ 18.66 px bold) |
| alert | #F21D24 | shortfall marks, never alone (always with a minus sign and the word "Shortfall") |
| alert-press | #F20B0B | pressed alert |

The contrast table is computed in the page from the live CSS (`styletile.html`, section 9). Every text pair passes WCAG AA. One supplementary graphic is below 3:1: the alert hatch on forest (2.99:1); the zero line (11:1) and the "Shortfall" label carry the meaning.

### 17.2 Type
- Instrument Serif (display), Inter Tight (UI), IBM Plex Mono (numbers), self-hosted from `@fontsource` (see `site/vendor/VENDOR.md`).
- Instrument Serif has no ₹, so the display stack starts with "GC Rupee" (the ₹ glyph only, from Inter Tight). `scripts/font_check.mjs` and `shoot.mjs fonts` prove every ₹ comes from a shipped face.
- Indian grouping everywhere (`GC.fmt`, mirrors `engine/money.py`). Other currencies appear only as texture symbols, never as amounts.

### 17.3 Two modes
- **Stage** (default): 1920×1080 frame scaled to any 16:9 screen; forest background; body text ≥ 28 px, titles ≥ 96 px; exactly 9 scenes; the 13-week forecast (scene 4) is the signature moment. No money layer, no conveyor. Ticker, HUD (scene count, MANUAL/AUTO, MOTION ON/OFF) and on-screen presenter buttons (←, →, Auto, Motion, Full screen, Dashboard), which hide when the mouse is idle.
- **Dashboard** (`D` or `?mode=dashboard`): paper background, calm and dense. The hero has the kinetic headline, the money layer and the carton conveyor. Four cartons, one per real feature: 01 Cash forecast, 02 Money owed, 03 What-if, 04 Claim messages. Open with click, Enter, Space or keys 1-4; close with Esc, the Close button or a click outside. Inside an open panel: no money layer, no kinetic type. Below the cartons, a scroll story (scrubbed word reveal and count-ups) and the honesty footer.

### 17.4 Motion
- GSAP 3.15.1 with SplitText, DrawSVGPlugin and ScrollTrigger (Dashboard scroll only), all vendored.
- One hero motion per view. `M` toggles motion live (pill on the Dashboard, HUD chip on Stage). `prefers-reduced-motion` gives a static composition with no particles.
- Money layer (`gc-money.js`): one canvas, original note/coin/paperwork art, three depth layers, at most 60 objects (25 on low-power machines), pre-rendered sprites, transform and alpha only, paused offscreen, seeded. Objects fade out near text, buttons and cartons.

### 17.5 Architecture (classic scripts, works from file://)
- `site/index.html` loads deferred classic scripts in order: GSAP and plugins, `data/demo.js`, `gc-core.js`, `gc-art.js`, `gc-money.js`, `gc-stage.js`, `gc-dashboard.js`, `gc-main.js`. One global: `window.GC`.
- Data loading (the only loading change): `python -m engine.build` now also writes `site/data/demo.js`, which sets one JSON string. `GC.loadDemo()` parses it, runs the strict validator, deep-freezes it and deletes the global. No `fetch`, no modules, so the site opens by double-click too. A test checks `demo.js` equals a fresh build.
- `gc-core.js`: formatter, safe DOM builders (`createElement` + `textContent` only), validator, seeded random, motion switch, frame fit, fonts. `gc-art.js`: cartons, chart, icons (SVG). `gc-stage.js`: the 9 scenes and the player. `gc-dashboard.js`: cartons, panels, story. `gc-main.js`: URL whitelist, keys, presenter buttons, wake lock.
- Unused old images (`site/img/hatch.svg`, `noise.png`) are left in place.

### 17.6 Checks
- `python -m pytest -q`, `python scripts/check_static.py` (now also bans `fetch`, XMLHttpRequest and ES modules), `node scripts/font_check.mjs`, `node scripts/test_validate.mjs`.
- `node scripts/shoot.mjs all` (style tile, Stage at 1280×720 to 3840×2160, Dashboard at 3 sizes, file://, fonts, keys, palette), `stage --reduced`, `dashboard --reduced`, `loop`, `perf`. Screenshots go to `design/screenshots/redesign/`; measured fps to `design/perf-redesign.json`.
- Not done: tablet and phone layouts (spec Phase 6).

## 18. Redesign 2: "Chrome Editorial" (12 Dec 2026)

Replaces the look in §17; data, maths, validator, security rules and the nine scenes are unchanged. Direction: Swiss editorial × Y2K chrome × refined cyberpunk × premium fintech.

- **Colour:** only void #08070F, ink #14112B, pearl #F3F1FA, chrome #C7CCDA, steel #5B6280, cyan #00E5FF, lime #C8FF2E, lilac #BBA9FF, violet #6A3DF5, alert #FF2A6D. Stage on void, Dashboard on pearl. Cyan, lime and lilac never as text on pearl; a shortfall on pearl = ink digits + alert diamond + the word "Shortfall".
- **Type (pack A):** Anybody (hero, variable width), Instrument Serif (editorial lines), Inter Tight (UI), JetBrains Mono (numbers), Saira Stencil One (carton print only). Packs B and C live in `fonts/shootout/` for `styletile.html` only.
- **Stage:** natural scroll; sticky bar with 01–09, pause, replay, motion, Dashboard. Scene 1 holds four CSS-3D cartons (one per real feature) in one shared money orbit; a carton opens a bottom panel.
- **Dashboard:** forecast first, metric strip, chart + weekly detail, claims overview, ledger, 55vw drawer (full screen on phones).
- **Check page:** `styletile.html` computes the glyph and contrast tables live from the shipped fonts and tokens.
