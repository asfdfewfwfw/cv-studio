@echo off
setlocal
title CV Studio
cd /d "%~dp0"

if not exist "%~dp0index.html" (
    echo.
    echo index.html niet gevonden.
    echo Pak de map cv-studio volledig uit en start dit bestand opnieuw.
    echo.
    pause
    exit /b 1
)

start "" "%~dp0index.html"
exit /b 0
