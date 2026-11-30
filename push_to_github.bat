@echo off
cd /d "%~dp0"
set "GIT_CMD=git"
where git >nul 2>nul
if errorlevel 1 (
  if exist "C:\Users\Arshad\AppData\Local\Programs\@codebufffreebuff-desktop\resources\git\cmd\git.exe" (
    set "GIT_CMD=C:\Users\Arshad\AppData\Local\Programs\@codebufffreebuff-desktop\resources\git\cmd\git.exe"
  )
)

echo ========================================================
echo  Pushing Kuldeep Portfolio to GitHub...
echo  Target: https://github.com/loharkuldeep2003/kuldeep-portfolio
echo ========================================================
echo.
"%GIT_CMD%" push -u origin main
if errorlevel 1 (
  echo.
  echo ========================================================
  echo  Push failed.
  echo  If prompted, please click 'Sign in with your browser'
  echo  or provide your GitHub Personal Access Token.
  echo ========================================================
  pause
  exit /b 1
)
echo.
echo ========================================================
echo  SUCCESS: Code pushed to GitHub!
echo  View at: https://github.com/loharkuldeep2003/kuldeep-portfolio
echo ========================================================
pause
