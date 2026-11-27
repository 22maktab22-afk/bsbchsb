@echo off
title BSB / CSB Baholash Dasturi - myhisobot.uz Kloni
echo ============================================================
echo   BSB / CSB Baholash Dasturi ishga tushirilmoqda...
echo ============================================================
start "" "http://localhost:8000"
if exist "C:\temp\nodejs\node.exe" (
    "C:\temp\nodejs\node.exe" server.js
) else (
    where node >nul 2>nul
    if %errorlevel% equ 0 (
        node server.js
    ) else (
        python server.py
    )
)
pause
