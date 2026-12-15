@echo off
setlocal
title Disc Golf
cd /d "%~dp0"

rem Rebuild ..\Disc Golf.html (the one-file game) when Node is installed (picks up any code changes),
rem then open it straight from disk. No server or open window needed to play.
where node >nul 2>&1
if not errorlevel 1 (
  node scripts\build-single.mjs >nul 2>&1
  if errorlevel 1 (
    echo Could not rebuild the game. Showing the error:
    node scripts\build-single.mjs
    pause
    exit /b 1
  )
)

if not exist "..\Disc Golf.html" (
  echo "Disc Golf.html" is missing and Node.js isn't installed to build it.
  echo Install Node.js from https://nodejs.org/ and run this again.
  pause
  exit /b 1
)

start "" "..\Disc Golf.html"
