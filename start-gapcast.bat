@echo off
rem GapCast launcher: starts the local server in its own window, then opens Edge with a clean profile.
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo GapCast is not set up yet. In this folder run:
  echo     python -m venv .venv
  echo     .venv\Scripts\python -m pip install -r requirements-dev.txt
  pause
  exit /b 1
)

rem 1. Server in its own window (127.0.0.1:8000, this computer only). Close that window after the pitch.
start "GapCast server - keep open" ".venv\Scripts\python.exe" "scripts\serve.py"

rem 2. Give it two seconds to start.
timeout /t 2 /nobreak >nul

rem 3. Edge with a separate clean profile (no extensions, pop-ups or saved logins) and grayscale text smoothing
rem    (ClearType colour fringes look wrong on a projector).
start "" msedge --user-data-dir="%~dp0.edge-profile" --no-first-run --disable-lcd-text --new-window http://127.0.0.1:8000/

echo.
echo GapCast is open in Edge.
echo   Press F for fullscreen.   D = dashboard.   B = black screen.   G = speaker-band overlay.
echo   After the pitch, close the "GapCast server" window.
echo.
pause
