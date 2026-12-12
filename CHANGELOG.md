# Changelog

## Phase 0: Set-up and inventory (2026-12-10)

- Created project folder `gapcast/` inside `D:\Desktop\AI fintech` (user's choice) and moved `GAPCAST_BUILD.md` into it.
- No `SPEC.md` existed anywhere in the folder; created empty `docs/archive/` (with `.gitkeep`) per §11.
- `git init -b main`. No commits made.
- Added `.gitignore` with every entry from §10.6, plus `.pytest_cache/` and `.claude/settings.local.json` (local-only tool files).
- Added `.gitattributes`: LF line endings everywhere, exact bytes for `site/vendor/` and `site/fonts/`, CRLF for `.bat`.
- Added `.npmrc`: `ignore-scripts=true`, `save-exact=true`, `fund=false`.
- Added `.claude/settings.json` exactly as §10.7.
- Added `CLAUDE.md` with the required rule sentence and the run/test commands.
- Added `package.json` with the 5 exact versions from §12.1; generated `package-lock.json`; installed with `npm ci`.
- Created `.venv` (Python 3.12.10) and installed pytest 9.2.0, pip-audit 2.10.1, detect-secrets 1.5.0; pinned all 34 packages in `requirements-dev.txt`.
- Created `.secrets.baseline` (detect-secrets 1.5.0, excludes `.venv`, `node_modules`, `.git`).
- Added `scripts/hooks/pre-commit` (fails closed if detect-secrets or the baseline is missing) and set `git config core.hooksPath scripts/hooks`.
- pip-audit flagged the venv's bundled pip 25.0.1 (6 advisories). Upgraded pip in `.venv` to 26.3.1 and pinned it in `requirements-dev.txt`. pip-audit now reports 0.
- Turned off impeccable's anonymous telemetry on this laptop (`impeccable telemetry off`).

## Phase 1: Engine and answer key (2026-12-10)

- Added `engine/` (stdlib only): `money.py` (integer rupees, Indian grouping, U+2212 minus), `fixtures.py` (fictional distributor), `forecast.py`, `claims.py`, `messages.py`, `validate.py`, `build.py`.
- `python -m engine.build` writes `site/data/demo.json` (schema_version 1) and refuses to write invalid data.
- Added `tests/test_answer_key.py` (every §3 number to the rupee) and `tests/test_rules.py`; added `pytest.ini`.

## Phase 2: Design system and style tile (2026-12-10)

- Added `scripts/vendor.mjs`: copies GSAP core, SplitText, DrawSVGPlugin and the three font families with licences into `site/`, and writes SHA-256 hashes to `site/vendor/VENDOR.md`. `tests/test_vendor.py` checks them.
- Did not vendor ScrambleTextPlugin (writes innerHTML, blocked by Trusted Types) or CustomEase (not needed).
- Added `scripts/font_check.mjs` (glyph coverage). Silkscreen lacks ₹ and U+2212, so it never shows money. ₹ renders from Unbounded via the "GC Rupee" face.
- Added `scripts/serve.py` (127.0.0.1 only, Host check, GET/HEAD only, real-path check, MIME map, security headers, no banner) and `tests/test_serve.py`.
- Added `scripts/make_noise.py` and `site/img/noise.png`, `hatch.svg`, `favicon.svg`.
- Added `site/css/tokens.css` and `base.css`, plus `site/js/format.js`, `config.js`, `dom.js`, `icons.js`, `data.js` (strict validation, 256 KB cap, deep freeze), `frame.js` and `chart.js`.
- Added `design/DESIGN_PLAN.md` and the style tile (`site/styletile.html`), plus computed contrast ratios.
- Added `scripts/check_static.py` (no money in code, banned APIs, inline code and external URLs) and `scripts/shoot.mjs` (Playwright, Edge).

## Phases 3-4: Stage mode, scenes and controls (2026-12-10)

- Added `site/index.html`, `css/stage.css`, `js/main.js`, `stage.js`, `keys.js`, `fx.js` and `scenes/kit.js`, plus scenes 01-09.
- Text effects (scramble, type-on, count-up) use textContent only. SplitText is never reverted: scenes are dropped with `ctx.kill()`.
- Layout fixes after the screenshot checks: scene 1 sticker and wordmark moved inside the 96 px margin; scene 3 engines narrowed and "1 SCREEN" moved left; window titles and buttons raised to 28 px; scene 4 sticker number set to 80 px; scene 5 counter set to 72 px; footnotes moved out of the speaker band.
- Removed the scene 4 leader line (it looked like a second data line).
- Fixed: auto-advance timed the next scene from the *old* scene during a wipe, so scenes replayed. The loop test now checks the order 1-9-1 and every hold time.
- Next scene is pre-built (hidden) once the current one has entered, so transitions never build DOM. The ticker became a CSS animation (compositor thread).
- Added `performance.measure` marks for scene builds (read by the perf test).

## Phase 5: Dashboard mode (2026-12-10)

- Added `site/js/dashboard.js` and `site/css/dashboard.css`: empty state, LOAD DEMO FILES (a 3-second replay of scene 3), NOW / IF TOP 3 PAID toggle, chart, stat chips, claims list and message panel with COPY.
- Fixed: the chart showed on the empty state (SVG has no `.hidden` property; the hidden attribute is used now).
- Fixed: the rows faded in with autoAlpha, so Tab skipped them for 0.5 s (opacity only now).
- Message panel moved above the speaker band. The toggle and chart are made inert while it is open. Focus moves to COPY, and the first Esc closes the message and returns focus to its row.
- Chart: the right inset now fits the last week label inside the margin.

## Phase 6: Security pass (2026-12-10)

- Kept `require-trusted-types-for 'script'; trusted-types 'none'` in both CSPs. The whole site runs with 0 violations.
- Added `SECURITY.md`.
- Added `scripts/test_validate.mjs` and `tests/test_js_validate.py`: the browser-side validator rejects 22 kinds of tampered `demo.json`.
- `shoot.mjs` now also reads the browser's own log (CDP), runs in Chrome with `--chrome`, checks text occlusion and ink-accurate margins, and checks the §6.6 copy for every scene.
- Proved that the pre-commit hook blocks a secret (scratch repo test). `npm audit` 0, `pip-audit` 0, detect-secrets clean.

## Phase 7: Final checks and docs (2026-12-10)

- Added `README.md` (show-day checklist) and `start-gapcast.bat`.
- `shoot.mjs perf` now checks the §9.4 budget (transition fps, throttled fps, long tasks in transitions, heap), using a preallocated frame buffer.
- `.gitignore`: added regenerated loop and Chrome screenshots.
- Palette: page background, letterbox and blank screen now use `--gc-black` (#0A0A0A) instead of `#000`. Added `node scripts/shoot.mjs palette`: every screenshot pixel must lie within 6 RGB units of the black/white/acid triangle.
- Design review (impeccable): the right-hand chips on scenes 4 and 6 and the dashboard now share one width and sit on the right margin (`chipColumn` in `kit.js`).
- Design review: dashboard claim rows show the full reason (it runs under the supplier and the amount instead of being cut with "…").
- Design review: the dashboard message window is at least as tall as the chart, so no axis labels show under it.
- `design/DESIGN_PLAN.md`: listed the layout deviations from the brief.
- Fixed: the site froze when someone clicked inside the "GapCast server" window (Windows QuickEdit pauses console writes, and every request wrote a log line). `serve.py` now turns QuickEdit off and writes nothing per request unless `--log` is given; connection errors are silent too. Three regression tests added.
- Added a "GapCast did not start" note (opened as a file, server window closed, JavaScript off). It appears only after 2 s, and main.js removes it on a normal start, so it never flashes. It replaces the `<noscript>` line.

## Redesign: new visual system (2026-12-12)

- Backed up the first design: `site_backup_before_redesign/` (whole site) and `backup_before_redesign/` (old `shoot.mjs`, brief, README, SECURITY, DESIGN_PLAN, CHANGELOG). Nothing deleted.
- New palette (forest, mint, paper, paper-shade, sage, slate, ember, alert, alert-press) in `site/css/tokens.css`.
- New fonts, self-hosted: Instrument Serif 5.3.1, Inter Tight 5.3.1, IBM Plex Mono 5.3.2 (`@fontsource`). "GC Rupee" face supplies ₹ to the serif.
- Vendored GSAP ScrollTrigger 3.15.1 (Dashboard scroll only). `scripts/vendor.mjs` now copies 23 files.
- Data loading: `engine/build.py` also writes `site/data/demo.js` (one JSON string); `GC.loadDemo()` validates, freezes and deletes it. Site works from file://. New test: committed `demo.js` equals a fresh build.
- Replaced the ES-module JS with classic scripts and one global `GC`: `gc-core.js`, `gc-art.js`, `gc-money.js`, `gc-stage.js`, `gc-dashboard.js`, `gc-main.js`, `gc-styletile.js`. Old JS files removed after a byte-for-byte check against the backup.
- CSP `connect-src 'self'` → `'none'` in both pages and `serve.py`.
- New style tile: tokens, type, currency, ₹ glyph check, cartons A/B, money objects, kinetic type, scroll demo, computed contrast table, Stage/Dashboard treatments.
- Stage rebuilt: the same 9 scenes and copy in the new look; persistent layer, ticker, HUD with MOTION ON/OFF, on-screen presenter buttons.
- Dashboard rebuilt: kinetic hero, money layer, carton conveyor, 4 cartons (keys 1–4) that open into panels (forecast, money owed with message drawer, what-if, claim messages), scroll story, honesty footer.
- M toggles motion live in both modes; reduced motion gives a still composition with no particles.
- Stage layout fixes after checks: titles moved off the 96 px margin, wordmark x 84 → 96, stamp lowered, scene-4/6 right chips moved to x 1440 (out of the speaker band), Stage labels raised to 28 px, ledger columns resized.
- Dashboard fixes after checks: money layer sized on first open, smaller hero headline so cartons sit above the fold, panel height capped to the window, week strip in 2 rows, text floor of 12 px at 1280×720.
- Dashboard: the four panels are prebuilt in idle time after the conveyor, so the first open does not stall.
- Dashboard story: count-ups start at ₹0 and end on the exact demo.json value; screen readers always get the real amount.
- Dashboard: the motion pill moved to bottom-left, clear of the DEMO sticker.
- Checks: `check_static.py` bans `fetch`, XMLHttpRequest and ES modules and allows only `window.GC`; `font_check.mjs`, `test_vendor.py`, `test_answer_key.py`, `test_serve.py` and `test_validate.mjs` point at the new files.
- `scripts/shoot.mjs` rewritten for the redesign: modes all, styletile, stage (4 sizes), dashboard (3 sizes), file, fonts, keys, palette, loop, perf. Screenshots in `design/screenshots/redesign/`, fps in `design/perf-redesign.json`.
- Docs: `GAPCAST_BUILD.md` §17 (design system and architecture), pointers in §8, §9, §10.3, §11; new `design/DESIGN_PLAN.md`; README keys and checks; SECURITY rows for file:// and `connect-src 'none'`.
- `serve.py`: listen backlog 5 → 64 (`request_queue_size`). Seen once in a perf run: Windows refused `tokens.css` while the page asked for about 25 files at once. New test `test_many_parallel_requests_all_served` (60 parallel requests, all 200).
- Measured fps (`design/perf-redesign.json`): on battery Edge capped itself near 30 fps even on a blank page; final numbers were taken on the charger.
- Dashboard: the open claim row is marked with a 2 px forest outline instead of a 6 px left stripe (design-check finding).

## Online link: GitHub Pages (2026-12-12)
- Repo published (public) at github.com/kattyxoxo1411-max/gapcast; commit author is "GapCast team" with a placeholder email so no personal email is in the history.
- `site/.nojekyll` (empty) so GitHub Pages serves the files as they are, without Jekyll.
- `gh-pages` branch = `git subtree split --prefix site`; GitHub Pages serves it at kattyxoxo1411-max.github.io/gapcast/.
- README: online links and the one command that updates them. SECURITY.md: row for the public link (server-only headers are missing there).


## Redesign 2: "Chrome Editorial" (2026-12-12, from the master UI/UX brief)
- Backup of the old site in `site_backup_before_chrome_redesign/` before any change.
- Palette replaced by the 10 brief tokens only (void, ink, pearl, chrome, steel, cyan, lime, lilac, violet, alert) plus their transparencies; chrome and holographic gradients (`css/tokens.css`).
- Fonts, pack A: Anybody variable (wdth 50–150) for the kinetic hero, JetBrains Mono for numerals, Saira Stencil One for carton print only; Instrument Serif and Inter Tight kept. ₹ falls back to the verified "GC Rupee" / "GC Mono Rupee" faces. Metric-matched fallbacks with size-adjust.
- npm (exact versions): `@fontsource-variable/anybody`, `@fontsource/jetbrains-mono`, `@fontsource/saira-stencil-one` 5.3.1; dev only for the style tile shootout: `@fontsource/unbounded`, `fraunces`, `sora`, `space-mono`, `syne`, `bodoni-moda`, `dm-sans` 5.3.1. `npm audit`: 0 vulnerabilities.
- `scripts/vendor.mjs` copies the new fonts and licences (pack B/C into `fonts/shootout/`, loaded only by the style tile); VENDOR.md regenerated (51 files).
- `tests/test_vendor.py`: new pinned versions, new licence files, new test `test_shootout_fonts_not_in_app`.
- `gc-core.js`: `GC.CURRENCIES` (12 currencies) and `GC.fmtCurrency` (Intl.NumberFormat, no conversion); orbit config; font loading has a 2.5 s timeout. Formatter, validator and every calculation unchanged.
- `gc-art.js` rewritten: icon set, CSS-3D carton (6 faces, tape, stencil marks, barcode, chrome foil edge), money objects (coin, note, bundle, invoice, credit slip, document), editorial line chart.
- `gc-money.js` rewritten: one shared tilted elliptical orbit, 16 objects (10 on low power), 12 currency symbols, each used once (none above 25%); pauses offscreen, when paused, or with motion off.
- `gc-stage.js` rewritten: natural scroll (no pinning, hijacking or auto-advance), sticky bar with progress, direct scene buttons 01–09, pause/resume, replay, motion toggle, Dashboard button; all nine scenes rebuilt with the same content and numbers; carton constellation with hover slow-down and a bottom feature panel (focus trap, Esc/Close/outside click, expandable sections).
- `gc-dashboard.js` rewritten: compact top bar, rail, forecast first (serif lead, metric strip, Now / If top 3 paid, chart with tooltip, keyboard week selection and weekly detail), claims recovery overview, ledger, 55vw drawer with history and drafted message, honesty footer.
- Copy change to flag: the drawer hint "Paste it into WhatsApp or email yourself" became "Paste it and decide whether to send."
- `gc-main.js`: keys (←/→, J/K, PageUp/PageDown, 1–9, P pause, R replay, H bar, D dashboard, M motion, F fullscreen, B blank, Esc). `?auto=1` no longer auto-advances (the brief bans auto-advance); it only hides the bar.
- `styletile.html` + `css/styletile.css` + `js/gc-styletile.js` rewritten as a working specimen: colour, A/B/C font shootout, live currency glyph check, contrast table computed from the CSS tokens, live cartons + orbit + panel, hero solid vs chrome, dashboard specimen.
- Fixes found in testing: focused carton hidden under the panel veil (stacking context), orbit too small, DEMO sticker over the wordmark and unreadable (chrome text on lime), dashboard loader stalled with `?still=1`, phone overflow in both top bars and from a hidden table, focus now moves into the panel and drawer when they open.
- Removed the 4 font preload tags I had added to index.html: from file:// they fail with CORS errors (the fonts load fine through @font-face).
- Style tile: the meta line moved below the lede and shortened (no kicker above the title); lede line height 1.2 → 1.3.
- README: keys, URL options and show-day checklist updated for the redesign; .gitignore skips the local backup folder.
