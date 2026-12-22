@echo off
setlocal
title Folio server
cd /d "%~dp0"

if not exist "%~dp0index.html" (
    echo.
    echo index.html was not found.
    echo Unzip the complete Folio folder and run this file again.
    echo.
    pause
    exit /b 1
)

if not exist "%~dp0server.py" (
    echo.
    echo server.py was not found - this looks like the static-only copy.
    echo Opening the static site instead. Accounts, payments and Pro need the full build.
    echo.
    start "" "%~dp0index.html"
    exit /b 0
)

where python >nul 2>nul
if errorlevel 1 (
    echo.
    echo Python 3 was not found on PATH. Install Python 3.10 or newer and run this file again.
    echo.
    pause
    exit /b 1
)

if "%FOLIO_PORT%"=="" set "FOLIO_PORT=8781"

start "" /min cmd /c "timeout /t 1 /nobreak >nul & start http://127.0.0.1:%FOLIO_PORT%/"
echo Starting Folio on http://127.0.0.1:%FOLIO_PORT%/  (Ctrl+C to stop)
python "%~dp0server.py"
if errorlevel 1 pause
exit /b 0
