@echo off
cd /d "%~dp0"
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo ========================================================
  echo  Node.js was not found on this computer.
  echo  Opening your static website directly in browser...
  echo ========================================================
  start "" "index.html"
  exit /b 0
)
echo Starting your portfolio with Admin CMS...
node scripts\open-preview.js
if errorlevel 1 pause
