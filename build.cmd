@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to rebuild the page. The existing index.html still runs without it.
  if /I not "%~1"=="--no-pause" pause
  exit /b 1
)
node "%~dp0scripts\build.mjs"
set "mancala_build_exit=%errorlevel%"
if /I not "%~1"=="--no-pause" pause
exit /b %mancala_build_exit%
