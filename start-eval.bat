@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title SP1 - start everything

echo ==================================================
echo  Travel Platform - start everything
echo ==================================================
echo.

where node >nul 2>&1 || (echo [x] Node.js not found. Install it first. & pause & exit /b 1)
where stripe >nul 2>&1 || (echo [x] Stripe CLI not found. Install it first. & pause & exit /b 1)
if not exist "backend\.env" (echo [x] backend\.env is missing. & pause & exit /b 1)

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3001,3000 -State Listen -ErrorAction SilentlyContinue) { exit 1 }"
if errorlevel 1 (
  echo [!] Port 3000 or 3001 is already in use. Close the old windows first.
  pause
  exit /b 1
)

set "D=2026-12-12"
set /p "D=Evaluation date D [2026-12-12]: "
set "RESET=n"
set /p "RESET=Reset the database with the evaluation data? This WIPES the database in backend\.env (y/N): "
set "BUILD=n"
set /p "BUILD=Rebuild both apps first (needed after git pull)? (y/N): "
echo.

if /i "!BUILD!"=="y" (
  echo [1/6] Building backend...
  pushd backend & call npm run build || (popd & echo [x] Backend build failed & pause & exit /b 1)
  popd
  echo [1/6] Building frontend...
  pushd frontend & call npm run build || (popd & echo [x] Frontend build failed & pause & exit /b 1)
  popd
) else (
  echo [1/6] Skipping build
  if not exist "backend\dist\main.js" (echo [x] No backend build. Run again and answer y to rebuild. & pause & exit /b 1)
  if not exist "frontend\.next\BUILD_ID" (echo [x] No frontend build. Run again and answer y to rebuild. & pause & exit /b 1)
)

echo [2/6] Starting Stripe webhook forwarding...
start "Stripe listen" cmd /k "stripe listen --events payment_intent.succeeded,payment_intent.payment_failed,payment_intent.processing,payment_intent.canceled,refund.created,refund.updated,refund.failed,charge.refund.updated --forward-to localhost:3001/api/payments/webhook"

echo [3/6] Seeding reference data and starting the backend...
start "Backend (port 3001)" cmd /k "cd /d "%~dp0backend" && npm run seed && npm run start:prod"

echo      Waiting for the backend...
set /a tries=0
:waitbackend
set /a tries+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://localhost:3001/api/cities; exit 0 } catch { exit 1 }"
if not errorlevel 1 goto backendup
if !tries! geq 60 (echo [x] Backend did not start in 3 minutes. Check the Backend window. & pause & exit /b 1)
timeout /t 3 /nobreak >nul
goto waitbackend
:backendup
echo      Backend is up.

if /i "!RESET!"=="y" (
  echo [4/6] Resetting the evaluation data for D=!D! ^(a few minutes^)...
  pushd backend
  call npm run eval:reset -- --yes --date !D!
  if errorlevel 1 (popd & echo [x] Reset failed. Read the messages above. & pause & exit /b 1)
  echo      Checking the bonus features...
  call npm run eval:check-bonus
  popd
) else (
  echo [4/6] Keeping the current data
)

echo [5/6] Starting the frontend...
start "Frontend (port 3000)" cmd /k "cd /d "%~dp0frontend" && npm start"
set /a tries=0
:waitfrontend
set /a tries+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://localhost:3000; exit 0 } catch { exit 1 }"
if not errorlevel 1 goto frontendup
if !tries! geq 40 (echo [x] Frontend did not start in 2 minutes. Check the Frontend window. & pause & exit /b 1)
timeout /t 3 /nobreak >nul
goto waitfrontend
:frontendup

echo [6/6] Opening the app, Swagger, Stripe and the handout...
start "" "http://localhost:3000"
start "" "http://localhost:3001/api/docs"
start "" "https://dashboard.stripe.com/test/payments"
if exist "backend\scripts\eval\out\eval-handout.md" start "" notepad "backend\scripts\eval\out\eval-handout.md"

echo.
echo ==================================================
echo  All running. App: http://localhost:3000
echo  Right before your slot, run reapply-before-slot.bat
echo  To stop: close the Stripe, Backend and Frontend windows.
echo ==================================================
pause
