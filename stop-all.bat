@echo off
setlocal EnableExtensions

cd /d "%~dp0"
title Circuit One-Click Stopper

echo =========================================
echo Circuit one-click stop
echo Root: %CD%
echo =========================================
echo.

if exist ".env" (
  for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
    if /I "%%A"=="COMPOSE_PROJECT_NAME" set "COMPOSE_PROJECT_NAME=%%B"
  )
)
if "%COMPOSE_PROJECT_NAME%"=="" set "COMPOSE_PROJECT_NAME=circuit"

echo [1/3] Stop server/client windows if running...
taskkill /FI "WINDOWTITLE eq Circuit Server*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq Circuit Client*" /T /F >nul 2>nul
echo Done
echo.

echo [2/3] Stop docker services...
where docker >nul 2>nul
if errorlevel 1 (
  echo Docker not found. Skip docker compose down.
) else (
  docker compose -p "%COMPOSE_PROJECT_NAME%" down
)
echo.

echo [3/3] Verify status...
where docker >nul 2>nul
if errorlevel 1 (
  echo Docker not found. Verification skipped.
) else (
  docker compose -p "%COMPOSE_PROJECT_NAME%" ps
)
echo.
echo Stop flow finished.
