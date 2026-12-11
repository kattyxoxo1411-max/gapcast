# GapCast

A 98-second animated pitch (Stage mode) plus a one-screen dashboard (Dashboard mode) for the Mesa challenge. It runs offline on this laptop, and all data is fictional.

**See the gap. Claim the cash.** It gives a 13-week cash forecast for an FMCG distributor and shows the money suppliers owe them, ranked, with a drafted claim message. Code does the maths. The owner decides and hits send.

## Start it

Double-click **`start-gapcast.bat`**, then press **F** for fullscreen.

It starts the local server in its own window and opens Edge with a separate clean profile (no extensions, pop-ups or saved logins). After the pitch, close the "GapCast server" window.

## Keys (Stage mode)

| Key | Does |
|---|---|
| → Space PageDown Enter | Next. The first press finishes an entrance, the second moves on |
| ← PageUp Backspace | Previous scene (shown finished) |
| 1–9 | Jump to a scene |
| A | Auto-advance on/off (loops 9 → 1) |
| B or . | Black screen on/off (the clicker's blank button) |
| F | Fullscreen |
| H | Hide/show the HUD |
| G | Speaker-band and margin overlay |
| D | Dashboard (D or Esc returns) |
| R | Restart at scene 1 |

The mouse does nothing in Stage mode. In Dashboard mode, use the mouse or Tab, Enter and Esc. The first Esc closes an open message; the next one returns to Stage.

URL options: `?auto=1` (auto, HUD hidden, for recording) · `?scene=4` · `?mode=dashboard` · `?still=1` (tests).

## Show-day checklist

**1. Run it.** Double-click `start-gapcast.bat`. Press `F` for fullscreen.

**2. Rehearse on the real projector or TV, with the real HDMI adapter.**
- Set the display to "Duplicate" at native resolution.
- Press `G` with someone standing where the speaker stands. If the speaker covers content, change `speakerBand` in `site/js/config.js`.
- Test the clicker: next, back and blank.

**3. Test with Wi-Fi OFF.** It must work fully offline.

**4. Set up the laptop.**
- Plugged in, power mode "Best performance", screen sleep "Never".
- Windows **Do not disturb** on.
- WhatsApp and other apps closed. Close other browser windows.
- If the HUD says `WAKE LOCK OFF`, screen sleep must be set to Never by hand.

**5. Make a backup.**
- Open `http://127.0.0.1:8000/?auto=1` and record one loop with Xbox Game Bar (`Win+Alt+R`).
- Keep the MP4 on a pen drive and a phone in case the laptop fails.

**6. After the pitch:** close the server window.

## Change the timing or the numbers

- **Scene timing:** `durations` in `site/js/config.js` (seconds; the total is 98).
- **Numbers:** never edit them by hand. Change the fictional source data in `engine/fixtures.py`, then rebuild `site/data/demo.json`:

```
.venv\Scripts\python -m engine.build
.venv\Scripts\python -m pytest -q
```

- **Team line on the outro:** `teamLine` in `config.js` (empty by default).

## One-time set-up (a new laptop)

```
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
npm ci
```

## Checks (run all before the pitch)

```
.venv\Scripts\python -m pytest -q
.venv\Scripts\python scripts\check_static.py
node scripts\shoot.mjs stage
node scripts\shoot.mjs stage --reduced
node scripts\shoot.mjs dashboard
node scripts\shoot.mjs keys
node scripts\shoot.mjs loop
node scripts\shoot.mjs perf
npm audit
.venv\Scripts\pip-audit
```

Screenshots go to `design/screenshots/`. Each check must end in PASS or 0 vulnerabilities.

## Files

- `site/`: the app (static files only). `engine/`: the Python maths that writes `site/data/demo.json`.
- `scripts/`: the server, vendoring, checks and browser tests. `tests/`: pytest.
- `SECURITY.md`: what is protected, what isn't, and how it is checked.
- `design/DESIGN_PLAN.md`: the visual system. `GAPCAST_BUILD.md`: the full brief.
