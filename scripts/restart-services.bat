@echo off
setlocal
title Restart GIS-HMS Services
set "PROJECT_ROOT=%~dp0.."

echo ========================================
echo   Restart GIS-HMS (ports 8000 and 3001)
echo ========================================
echo.
echo Stopping only listeners on ports 8000 and 3001...
powershell -NoProfile -Command "$lines = netstat -ano | Select-String ':(8000|3001)\s+.*LISTENING'; $ids = @($lines | ForEach-Object { [int](($_.ToString().Trim() -split '\s+')[-1]) } | Sort-Object -Unique); foreach ($processId in $ids) { Stop-Process -Id $processId -Force -ErrorAction Stop }"
if errorlevel 1 (
    echo.
    echo Could not stop one or more listeners. Run this script as the Windows account that owns GIS-HMS.
    pause
    exit /b 1
)

timeout /t 2 /nobreak >nul
echo Starting backend from "%PROJECT_ROOT%\backend"...
if exist "%PROJECT_ROOT%\.venv\Scripts\python.exe" (
    start "GIS-HMS Backend - Port 8000" /MIN /D "%PROJECT_ROOT%\backend" cmd /c ""%PROJECT_ROOT%\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"
) else (
    start "GIS-HMS Backend - Port 8000" /MIN /D "%PROJECT_ROOT%\backend" cmd /c "python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"
)

timeout /t 5 /nobreak >nul
echo Starting frontend from "%PROJECT_ROOT%\frontend"...
start "GIS-HMS Frontend - Port 3001" /MIN /D "%PROJECT_ROOT%\frontend" cmd /c "npm run dev"

echo.
echo Restart commands sent. Check http://localhost:8000/api/health and http://localhost:3001/map
echo Leave both service windows running while using GIS-HMS.
pause
