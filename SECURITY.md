# GapCast security

GapCast is a pitch demo. It is a folder of static files shown in a browser from this laptop. All data is fictional. Nothing is uploaded, sent, saved or paid. Most security here comes from having almost nothing to attack.

## 1. What is protected, and how

| Risk | Protection | How it is checked |
|---|---|---|
| Someone on the Wi-Fi opens the demo | `serve.py` listens on `127.0.0.1:8000` only, never `0.0.0.0` | `test_binds_loopback_only` |
| A web page tricks the browser into talking to our server (DNS rebinding) | The `Host` header must be exactly `127.0.0.1:8000` or `localhost:8000`. If it is missing, repeated or anything else, the reply is 421 | `test_bad_host_rejected`, `test_missing_host_rejected`, `test_duplicate_host_rejected` |
| Reading files outside `site/` (`..`, `%2e%2e`, `%5c`, absolute paths, symlinks, junctions) | Every path is resolved to its real location and must stay inside `site/`, otherwise 404 | `test_traversal_and_tricks_blocked`, `test_junction_out_of_site_blocked` |
| Folder listings, odd file types, uploads | No listings. Only 8 file types (explicit MIME map); everything else is 404. GET and HEAD only; any other method gets 405 | `test_no_directory_listing`, `test_unknown_types_404`, `test_other_methods_405` |
| Script injection (XSS) | Strict CSP (below). The DOM is built only with `createElement`, `createElementNS` and `textContent`. No `innerHTML`, `eval`, inline scripts, inline styles or inline handlers anywhere | `scripts/check_static.py` scans every file; the browser test fails on any CSP violation |
| Code sneaking in through HTML strings | **Trusted Types**: `require-trusted-types-for 'script'; trusted-types 'none'`. The browser refuses every HTML-string sink. No policy exists, so none can be abused | Whole site runs in Edge 158 and Chrome with 0 violations (`shoot.mjs`) |
| Data leaving the laptop | `default-src 'none'` and `connect-src 'none'`: after loading, the page cannot make any request. No `fetch` or XMLHttpRequest in the code. Fonts, GSAP and data are all self-hosted. 0 requests go to any other host | `check_static.py` bans `fetch`, XMLHttpRequest and ES modules; the browser test fails on any request outside the site |
| Opening the site as a file (double-click `site/index.html`) | Works without the server: data comes from `data/demo.js` (one JSON string, parsed and validated, then the global is deleted). The meta CSP and Trusted Types still apply | `shoot.mjs file` runs the style tile, all 9 scenes and the Dashboard from disk. **Not covered as a file:** the server-only headers (`frame-ancestors`, X-Frame-Options, COOP/CORP/COEP, Permissions-Policy). Use `start-gapcast.bat` on show day |
| Opening the public link (GitHub Pages, `kattyxoxo1411-max.github.io/gapcast/`) | Same files as `site/`, over HTTPS. The meta CSP and Trusted Types still apply, so the page still cannot send anything anywhere. GitHub sets its own headers, so ours from `serve.py` (frame-ancestors, X-Frame-Options, Permissions-Policy) are **not** there: another site could show GapCast inside a frame. The page has no logins, forms or buttons that send anything, so a framed copy can only show the fictional demo | Not covered by our scripts: the live link was opened and checked by hand after publishing |
| Being framed or clickjacked | `frame-ancestors 'none'` and `X-Frame-Options: DENY` | `test_security_headers_everywhere` |
| Browser features we don't need | `Permissions-Policy` turns off camera, microphone, geolocation, payment and USB, and allows only fullscreen and screen-wake-lock for this page. The browser logs no "Unrecognized feature" warnings | The browser test reads the browser's own log and fails on any warning |
| A broken or tampered `demo.json` | Strict schema check in Python (at build time) and in JS (at load): exact keys, integer rupees, size cap, totals must add up. If the check fails, the page shows an error and no numbers | `tests/test_rules.py`, `tests/test_answer_key.py` |
| Wrong or invented numbers on screen | Every ₹ figure on screen is compared with the values in `demo.json`. A hyphen used as a minus sign fails the test | `check_static.py` (no money in code) and `shoot.mjs` (every visible ₹ string) |
| Bad npm or PyPI packages | Exact versions, committed `package-lock.json`, `npm ci`, `ignore-scripts=true`. Only the needed files are copied into `site/vendor`, and their SHA-256 hashes are checked | `npm audit` (0), `pip-audit` (0), `tests/test_vendor.py` |
| Leaking a secret into git | `detect-secrets` baseline and a pre-commit hook that fails closed (if the tool is missing, the commit is blocked) | Proven: the hook blocked a commit containing AWS's published example key and let a clean commit through |
| Claude Code doing something risky | `.claude/settings.json` denies reading `.env*` and `data/real/**`, and blocks `curl`, `wget`, `iwr` and `irm`. `git push` always asks. Bypass mode is disabled | Valid JSON. Check `/permissions` in a session opened in `gapcast/` |

**Headers on every reply** (including errors): CSP, `nosniff`, `no-referrer`, `DENY`, COOP/CORP/COEP same-origin, `no-store` and Permissions-Policy. There is no `Server` version banner. Logs go to the terminal only.

**The browser test** (`scripts/shoot.mjs`) fails on any of these: a console error or warning, a browser log warning, a page error, a CSP or Trusted Types violation, a request to another host, a failed request or HTTP status ≥ 400.

## 2. What is NOT protected, and why

- **Someone with your Windows login.** They can read and change every file. Lock the laptop (Win+L) when you step away.
- **A malicious browser extension.** Extensions can read any page. Present from the clean Edge profile that `start-gapcast.bat` opens (`.edge-profile/`), which has no extensions.
- **The vendored GSAP code itself.** We trust GreenSock's published files. We pin the version and hash-check the copies, but we did not audit the library line by line.
- **The real product.** Real distributor data, logins, uploads and AI calls do not exist in this demo. Each needs its own security design before it is built.
- **Physical access during the pitch.** Anyone at the keyboard can press keys. GapCast has no secrets to show them.
- **Claude Code's deny rules** are a speed bump, not a wall. They don't catch the same program run by its full path or through `sh -c`. Never approve a command you don't understand.

## 3. Decisions to know about

- **Trusted Types is ON.** It works with GSAP core, SplitText and DrawSVGPlugin. Two things were changed to keep it on:
  - **ScrambleTextPlugin is not used.** It writes `innerHTML`, which Trusted Types blocks. Our own scrambler in `site/js/fx.js` uses `textContent` only.
  - **SplitText is never reverted.** Reverting writes HTML strings. Scenes are thrown away with `ctx.kill()` and `root.remove()` instead.
- **CustomEase is not vendored.** It wasn't needed.
- **Clipboard needs no Permissions-Policy entry.** Copying works in Edge under the current policy (tested by `shoot.mjs keys`).

## 4. Still to do (you must do these on GitHub)

1. The local git repo already exists and the hook is on (`core.hooksPath = scripts/hooks`). Nothing is committed yet. Set your git name and email, create a **private** GitHub repo, and push only when you decide to.
2. Turn on **2FA** for every teammate's account.
3. In the repo settings, turn on **secret scanning with push protection** and **Dependabot alerts**.
4. Never put real data in the repo. `data/real/` is git-ignored and must stay empty.

## 5. How to run the security checks (from `gapcast/`)

```
.venv\Scripts\python scripts\check_static.py
.venv\Scripts\python -m pytest -q
node scripts\shoot.mjs stage
node scripts\shoot.mjs dashboard
node scripts\shoot.mjs keys
node scripts\shoot.mjs stage --chrome
npm audit
.venv\Scripts\pip-audit
.venv\Scripts\pip-audit -r requirements-dev.txt
```

Secret scan of every committed file (Git Bash, once the repo exists):

```
git ls-files -z | xargs -0 .venv/Scripts/detect-secrets-hook --baseline .secrets.baseline
```

Each one must end in PASS, 0 vulnerabilities or no output. If any fails, don't present until it is fixed.
