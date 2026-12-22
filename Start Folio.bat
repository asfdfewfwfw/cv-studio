@echo off
setlocal
title Folio
cd /d "%~dp0"

if not exist "%~dp0index.html" (
    echo.
    echo index.html was not found.
    echo Unzip the complete Folio folder and run this file again.
    echo.
    pause
    exit /b 1
)

start "" "%~dp0index.html"
exit /b 0
