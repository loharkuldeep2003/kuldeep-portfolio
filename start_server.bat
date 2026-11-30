@echo off
cd /d "%~dp0"
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo ========================================================
  echo  Node.js was not found on this computer.
  echo  To use the Admin Panel / CMS, please install Node.js:
  echo  https://nodejs.org
  echo.
  echo  NOTE: You can view and browse your portfolio website
  echo  right now without Node.js by double-clicking open_website.bat!
  echo ========================================================
  pause
  exit /b 1
)
echo ========================================================
echo  Starting Kuldeep Malviya Portfolio & Admin Server...
echo  Website: http://127.0.0.1:3000 (or http://localhost:3000)
echo  Admin:   http://127.0.0.1:3000/admin
echo  Press Ctrl+C to stop the server.
echo ========================================================
node server.js
pause
