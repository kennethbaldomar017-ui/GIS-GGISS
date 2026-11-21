@echo off
setlocal
title Restart GIS-HMS Backend
echo ========================================
echo   Restarting GIS-HMS Backend (port 8000)
echo ========================================
echo.

echo Stopping only the process listening on port 8000...
powershell -NoProfile -Command "$ids = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; foreach ($processId in $ids) { Stop-Process -Id $processId -Force -ErrorAction Stop }"
if errorlevel 1 (
    echo Could not stop the backend listener. Run this script from an account that owns the backend process.
    pause
    exit /b 1
)

timeout /t 2 /nobreak >nul
cd /d "%~dp0..\backend"
if errorlevel 1 (
    echo Could not find the backend folder.
    pause
    exit /b 1
)

echo Starting the updated backend...
if exist "%~dp0..\.venv\Scripts\python.exe" (
    "%~dp0..\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
) else (
    py -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
)

pause
