@echo off
cd /d "%~dp0backend"
title SP1 - right before the slot

echo Re-creates the time-limited evaluation states:
echo   U4 locked for 15 minutes, U2 session idle for 30+ minutes, a fresh 10-minute hold on F5.
echo Log in as U2 in the browser BEFORE running this, so there is a session to age.
echo.
pause
call npm run eval:reapply
echo.
pause
