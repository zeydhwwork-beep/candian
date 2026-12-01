@echo off
setlocal
cd /d "%~dp0"
title My Canadian Stock

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed.
  echo   Install it from https://nodejs.org  then run this file again.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies - this takes a minute the first time...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo   Install failed. Check your internet connection.
    pause
    exit /b 1
  )
)

if not exist ".env.local" (
  echo.
  echo   WARNING: no .env.local found - the app will run on DEMO data.
  echo   Copy .env.example to .env.local and paste your Keepa key to go live.
  echo.
)

rem Find this machine's LAN address so a phone can reach the app.
set "LANIP="
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do set "LANIP=%%a"
set "LANIP=%LANIP: =%"

echo.
echo   Starting My Canadian Stock...
echo.
echo   On this computer:   http://localhost:3000
if defined LANIP echo   On your phone:      http://%LANIP%:3000   (same wifi)
echo.
echo   If Windows asks about the firewall, click Allow.
echo   Close this window to stop the server.
echo.

start "" /min cmd /c "timeout /t 7 >nul && start "" http://localhost:3000"
call npm run dev
pause
