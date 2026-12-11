# GapCast: rules for Claude Code

Before any change, re-read GAPCAST_BUILD.md. Section 10 (Security) is non-negotiable. Never invent numbers; all on-screen numbers come from site/data/demo.json.

- Work in the phases of GAPCAST_BUILD.md §13. After each phase, run its checks, show the real output, then STOP and wait for the user's OK.
- Install only what §12 lists, at exact versions. Ask before adding anything else.
- Never say something works unless you ran it and saw the result.
- Never use `--dangerously-skip-permissions` or bypass mode.
- Log every change in CHANGELOG.md, one line each, grouped by phase.

## Run and test (Windows, from this folder)

One-time set-up:

```
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
npm ci
git config core.hooksPath scripts/hooks
```

Engine and tests:

```
.venv\Scripts\python -m engine.build
.venv\Scripts\python -m pytest -q
```

Local server (from Phase 2): `.venv\Scripts\python scripts\serve.py`, then open http://127.0.0.1:8000/

Security checks:

```
npm audit
.venv\Scripts\pip-audit
.venv\Scripts\pip-audit -r requirements-dev.txt
git ls-files -z | xargs -0 .venv/Scripts/detect-secrets-hook --baseline .secrets.baseline   (Git Bash)
```
