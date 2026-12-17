@echo off
setlocal
cd /d "%~dp0"
title ROSTER-IQ - Local Launcher

echo ==================================================
echo   ROSTER-IQ  ^|  Datastraw Ops
echo ==================================================
echo.

:: [1] Verify Node.js / npm
where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js / npm was not found on PATH.
    echo Please install Node.js LTS from https://nodejs.org/ and try again.
    pause
    exit /b 1
)

:: [2] Install dependencies if node_modules is missing
if not exist "node_modules" (
    echo [Setup] Installing npm dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
    echo.
)

:: [3] Future services hook (e.g., DB / API / worker)
:: Add extra startup commands here as the project grows.

:: [4] If port 3000 is already in use, stop the old server cleanly so we can restart fresh
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000 " ^| findstr "LISTENING"') do (
    echo [Restart] Stopping previous server on port 3000 ^(PID %%a^)...
    taskkill /PID %%a /F >nul 2>nul
)

:: [5] Open browser after server warms up, then run Next.js dev server
echo [Start] Starting ROSTER-IQ on http://localhost:3000 ...
echo Press Ctrl+C in this window to stop the server.
echo.
start "" /b cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:3000"
call npm run dev

if errorlevel 1 (
    echo.
    echo [ERROR] Dev server exited with an error.
    pause
)
