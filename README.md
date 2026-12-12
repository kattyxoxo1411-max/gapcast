# GapCast
(Created by Khushboo Bhargava) 
A nine-scene scrolling story (Stage mode) plus a one-screen dashboard (Dashboard mode) for the Mesa challenge. It runs offline on this laptop, and all data is fictional.

**See the gap. Claim the cash.** It gives a 13-week cash forecast for an FMCG distributor and shows the money suppliers owe them, ranked, with a drafted claim message. Code does the maths. The owner decides and hits send.

## Start it

Double-click **`start-gapcast.bat`**, then press **F** for fullscreen.

It starts the local server in its own window and opens Edge with a separate clean profile (no extensions, pop-ups or saved logins). After the pitch, close the "GapCast server" window.

No server? Double-click `site/index.html` (or `site/styletile.html`). It also works when opened as a file.

## Online link (for friends and judges)

- Stage (the pitch): https://kattyxoxo1411-max.github.io/gapcast/
- Dashboard: https://kattyxoxo1411-max.github.io/gapcast/?mode=dashboard

GitHub Pages serves the `gh-pages` branch, which holds only the `site/` folder. It is public. Made for laptop screens; also checked on a 390 px phone.

After you change the site and commit on `main`, update the link (Git Bash):

```
git push origin "$(git subtree split --prefix site main)":refs/heads/gh-pages
```


## Keys (Stage mode)

The story scrolls normally (mouse, trackpad, touch). Nothing moves on its own.

| Key | Does |
|---|---|
| → PageDown J | Next scene |
| ← PageUp K | Previous scene |
| 1–9 | Jump to a scene |
| P | Pause / resume all motion |
| R | Replay the current scene's entrance |
| H | Hide/show the top bar |
| D | Dashboard |
| Esc | Close the open carton panel |
| B or . | Black screen on/off (the clicker's blank button) |
| F | Fullscreen |
| M | Motion on/off |

The top bar has the same controls as buttons: scenes 01–09, pause, replay, motion and Dashboard. Click a carton in scene 1 (or Tab to it and press Enter) to open its panel.

## Keys (Dashboard mode)

| Key | Does |
|---|---|
| Esc or D | Close the open drawer or menu; with nothing open, back to Stage |
| M | Motion on/off |
| F / B | Fullscreen / black screen |

Tab, Enter, Space and the arrow keys keep their normal meaning. On the chart, arrow keys move between weeks.

URL options: `?scene=4` · `?mode=dashboard` · `?still=1` (no motion, for tests) · `?auto=1` (hides the top bar, for recording).

## Show-day checklist

**1. Run it.** Double-click `start-gapcast.bat`. Press `F` for fullscreen.

**2. Rehearse on the real projector or TV, with the real HDMI adapter.**
- Set the display to "Duplicate" at native resolution.
- Stand where the speaker stands and scroll through all nine scenes: check nothing important is hidden behind you.
- Test the clicker: next, back and blank.

**3. Test with Wi-Fi OFF.** It must work fully offline.

**4. Set up the laptop.**
- Plugged in, power mode "Best performance", screen sleep "Never".
- Windows **Do not disturb** on.
- WhatsApp and other apps closed. Close other browser windows.
- Set screen sleep to Never by hand.

**5. Make a backup.**
- Open `http://127.0.0.1:8000/?auto=1`, start Xbox Game Bar recording (`Win+Alt+R`) and scroll through the nine scenes.
- Keep the MP4 on a pen drive and a phone in case the laptop fails.

**6. After the pitch:** close the server window.

## Change the timing or the numbers

- **Scene timing:** `durations` in `site/js/gc-core.js` (`GC.CONFIG`; seconds; the total is 98).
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
node scripts\font_check.mjs
node scripts\shoot.mjs all
node scripts\shoot.mjs stage --reduced
node scripts\shoot.mjs dashboard --reduced
node scripts\shoot.mjs loop
node scripts\shoot.mjs perf
npm audit
.venv\Scripts\pip-audit
```

Screenshots go to `design/screenshots/redesign/` and fps to `design/perf-redesign.json`. Each check must end in PASS or 0 vulnerabilities. Measure fps with the laptop plugged in: on battery, Edge caps itself near 30 fps.

## Files

- `site/`: the app (static files only). `engine/`: the Python maths that writes `site/data/demo.json`.
- `scripts/`: the server, vendoring, checks and browser tests. `tests/`: pytest.
- `SECURITY.md`: what is protected, what isn't, and how it is checked.
- `design/DESIGN_PLAN.md`: the visual system. `GAPCAST_BUILD.md`: the full brief (§17 is the redesign).
- `site_backup_before_redesign/`, `backup_before_redesign/`: the first design, kept unchanged.
