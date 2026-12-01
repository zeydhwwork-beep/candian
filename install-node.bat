@echo off
setlocal
title Install Node.js
cd /d "%~dp0"

echo.
echo   Installing Node.js LTS (required to run the app)
echo.

where winget >nul 2>nul
if errorlevel 1 goto manual

echo   Using Windows Package Manager...
echo   A permission prompt may appear - click Yes.
echo.

winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
if errorlevel 1 goto manual

echo.
echo   ------------------------------------------------------------
echo    Node.js is installed.
echo.
echo    1. CLOSE this black window completely
echo    2. Double-click start.bat
echo   ------------------------------------------------------------
echo.
pause
exit /b 0

:manual
echo.
echo   Could not install automatically.
echo   Opening the official download page...
echo.
start "" https://nodejs.org/en/download
echo   On that page: download the "LTS" Windows Installer (.msi),
echo   run it, click Next/Next/Install, then close this window
echo   and double-click start.bat.
echo.
pause
exit /b 0
