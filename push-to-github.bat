@echo off
setlocal
cd /d "%~dp0"
title Push to GitHub

set "REMOTE=https://github.com/zeydhwwork-beep/candian.git"

echo.
echo   Pushing My Canadian Stock to GitHub
echo   %REMOTE%
echo.

rem ---------------------------------------------------------------- git
where git >nul 2>nul
if errorlevel 1 goto nogit

rem -------------------------------------------------- secret safety check
if exist ".env.local" (
  findstr /c:".env.local" .gitignore >nul
  if errorlevel 1 (
    echo   STOP: .env.local exists but is not ignored by .gitignore.
    echo   Your Keepa key would be published. Fix .gitignore first.
    pause
    exit /b 1
  )
)

rem ------------------------------------------------- identity (first run)
git config user.name >nul 2>nul
if errorlevel 1 git config user.name "My Canadian Stock"
git config user.email >nul 2>nul
if errorlevel 1 git config user.email "intake@localhost"

rem ------------------------------------------------------------------ init
if not exist ".git" (
  echo   Creating local repository...
  git init
)

git add .
git branch -M main

rem ------------------------------------- refuse to commit a secret, ever
git diff --cached --name-only > "%TEMP%\mcs_staged.txt" 2>nul
findstr /i /r "\.env" "%TEMP%\mcs_staged.txt" >nul
if not errorlevel 1 (
  echo.
  echo   STOP: a .env file is staged for commit.
  echo   That would publish your Keepa API key. Aborting and unstaging.
  git reset
  echo.
  pause
  exit /b 1
)

git commit -m "My Canadian Stock intake system" >nul 2>nul

rem ---------------------------------------------------------------- remote
git remote remove origin >nul 2>nul
git remote add origin %REMOTE%

echo.
echo   Pushing... if GitHub asks you to sign in, a browser window opens.
echo.
git push -u origin main
if not errorlevel 1 goto done

echo.
echo   Push rejected - the GitHub repo already has a commit in it
echo   ^(the README GitHub generated^). Replacing it with this project...
echo.
git push --force -u origin main
if errorlevel 1 (
  echo.
  echo   Push failed. Possible causes:
  echo     - you are not signed in to the right GitHub account
  echo     - the repo name is different
  echo   Send me the lines above.
  echo.
  pause
  exit /b 1
)

:done
echo.
echo   ------------------------------------------------------------
echo    Pushed successfully.
echo.
echo    Next: open this in your browser to deploy:
echo    https://render.com/deploy?repo=%REMOTE%
echo   ------------------------------------------------------------
echo.
pause
exit /b 0

:nogit
echo.
echo   Git is not installed.
echo.
where winget >nul 2>nul
if errorlevel 1 goto gitmanual
echo   Installing Git...
winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements
echo.
echo   Close this window, then double-click push-to-github.bat again.
echo.
pause
exit /b 0

:gitmanual
echo   Download it from https://git-scm.com/download/win
echo   Install with all defaults, then run this file again.
echo.
start "" https://git-scm.com/download/win
pause
exit /b 0
