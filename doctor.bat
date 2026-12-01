@echo off
setlocal
cd /d "%~dp0"
title MCS diagnostic

set "LOG=%~dp0doctor-log.txt"
> "%LOG%" echo My Canadian Stock - diagnostic log
>>"%LOG%" echo.
>>"%LOG%" echo == node ==
>>"%LOG%" node -v 2>&1
>>"%LOG%" where node 2>&1
>>"%LOG%" echo.
>>"%LOG%" echo == npm ==
>>"%LOG%" npm -v 2>&1
>>"%LOG%" echo.
>>"%LOG%" echo == files ==
if exist "node_modules" (>>"%LOG%" echo node_modules: present) else (>>"%LOG%" echo node_modules: MISSING)
if exist "node_modules\next" (>>"%LOG%" echo next package: present) else (>>"%LOG%" echo next package: MISSING)
if exist ".env.local" (>>"%LOG%" echo env.local: present) else (>>"%LOG%" echo env.local: MISSING)
if exist "package-lock.json" (>>"%LOG%" echo lockfile: present) else (>>"%LOG%" echo lockfile: none)
>>"%LOG%" echo.
>>"%LOG%" echo == port 3000 ==
netstat -ano | findstr ":3000" >>"%LOG%" 2>&1
>>"%LOG%" echo.
>>"%LOG%" echo == npm run dev output ==
>>"%LOG%" echo.

echo Running the app with full logging...
echo A browser window may open; ignore it. Use doctor-log.txt when it finishes.
echo.

call npm run dev >>"%LOG%" 2>&1

>>"%LOG%" echo.
>>"%LOG%" echo == exit code %ERRORLEVEL% ==
echo.
echo Done. Send the file doctor-log.txt
pause
