@echo off
rem Opens one browser window per evaluation account (each keeps its own login), plus Swagger, Stripe and the handout.
cd /d "%~dp0"
set "APP=http://localhost:3000"

rem Chrome: U1 (main traveler) + Swagger + Stripe in the same window
start "" chrome --new-window "%APP%/login" "http://localhost:3001/api/docs" "https://dashboard.stripe.com/test/payments"
rem Chrome Incognito: admin
start "" chrome --incognito "%APP%/login"
rem Brave: M1 airline moderator
start "" brave --new-window "%APP%/login"
rem Brave Private: M3 hotel moderator
start "" brave --incognito "%APP%/login"
rem Chrome Guest: U2 (inactive-session test); a guest window keeps its own login
start "" chrome --guest "%APP%/login"

if exist "backend\scripts\eval\out\eval-handout.md" start "" notepad "backend\scripts\eval\out\eval-handout.md"

echo.
echo  Log in:   Chrome = U1 ^| Chrome Incognito = admin ^| Brave = M1 ^| Brave Private = M3 ^| Chrome Guest = U2
echo  Travelers: Travel2026    Moderators: Moderator2026    Admin: your ADMIN_PASSWORD
echo.
timeout /t 8 >nul
