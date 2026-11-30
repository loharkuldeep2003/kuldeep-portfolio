@echo off
cd /d "%~dp0"
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo ========================================================
  echo  Node.js was not found on this computer.
  echo  To run the private Admin Panel, install Node.js:
  echo  https://nodejs.org
  echo ========================================================
  pause
  exit /b 1
)
echo ========================================================
echo  Starting Kuldeep Malviya Admin Panel...
echo  Opening http://127.0.0.1:3000/admin in your browser
echo  Press Ctrl+C to stop the admin server.
echo ========================================================
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:3000/admin"
node server.js
pause
