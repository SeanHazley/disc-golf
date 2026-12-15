@echo off
setlocal
title Disc Golf - playtest server
cd /d "%~dp0"

rem Live dev server: edits to src/ show up on browser refresh, no rebuild.
rem Optional: pass a course and hole, e.g.  "Playtest Disc Golf.bat" brook 3
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required for the playtest server. Get it from https://nodejs.org/
  pause
  exit /b 1
)
set "Q=?playtest"
if not "%~1"=="" set "Q=?course=%~1&hole=%~2&skip&playtest"
if "%~2"=="" if not "%~1"=="" set "Q=?course=%~1&skip&playtest"

echo.
echo   Disc Golf playtest server - keep this window open; close it to stop.
echo   Press ` in game for the playtest panel.
echo.
node serve.js --open --path "/%Q%"
