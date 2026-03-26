@echo off
setlocal EnableExtensions EnableDelayedExpansion

cd /d "%~dp0"
title Circuit One-Click Starter

echo =========================================
echo Circuit one-click startup
echo Root: %CD%
echo =========================================
echo.

echo [1/7] Check .env file...
if not exist ".env" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env" >nul
    if errorlevel 1 (
      echo [ERROR] Failed to create .env from .env.example
      goto :fail
    )
    echo Created .env from .env.example
  ) else (
    echo [ERROR] Missing both .env and .env.example
    goto :fail
  )
) else (
  echo .env exists
)
echo.

echo [1.5/7] Load environment variables from .env...
for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
  set "__KEY=%%A"
  set "__VAL=%%B"
  if not "!__KEY!"=="" if not "!__KEY:~0,1!"=="#" set "!__KEY!=!__VAL!"
)

if "%COMPOSE_PROJECT_NAME%"=="" set "COMPOSE_PROJECT_NAME=circuit"

if defined DATABASE_URL (
  set "DATABASE_URL=!DATABASE_URL:@postgres:=@localhost:!"
)
echo Environment loaded
echo.

echo [2/7] Check Docker command...
where docker >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Docker not found. Install and start Docker Desktop.
  goto :fail
)
echo Docker is available
echo.

echo [3/7] Start PostgreSQL container...
docker compose -p "%COMPOSE_PROJECT_NAME%" up -d postgres
if errorlevel 1 (
  echo [ERROR] Failed to start PostgreSQL container
  goto :fail
)
echo PostgreSQL started
echo.

echo [4/7] Prepare server dependencies...
if not exist "server\node_modules" (
  pushd "server"
  call npm install
  if errorlevel 1 (
    popd
    echo [ERROR] Server npm install failed
    goto :fail
  )
  popd
) else (
  echo Server node_modules exists, skip install
)
echo.

echo [5/7] Initialize Prisma (generate if needed + migrate deploy + seed)...
pushd "server"
if not exist "node_modules\.prisma\client\index.js" (
  call npx prisma generate
  if errorlevel 1 (
    popd
    echo [ERROR] Prisma generate failed
    goto :fail
  )
) else (
  echo Prisma client exists, skip generate
)

call npx prisma migrate deploy
if errorlevel 1 (
  popd
  echo [ERROR] Prisma migrate deploy failed
  goto :fail
)

call npx prisma db seed
if errorlevel 1 (
  popd
  echo [ERROR] Prisma db seed failed
  goto :fail
)
popd
echo Prisma initialization finished
echo.

echo [6/7] Prepare client dependencies...
if not exist "client\node_modules" (
  pushd "client"
  call npm install
  if errorlevel 1 (
    popd
    echo [ERROR] Client npm install failed
    goto :fail
  )
  popd
) else (
  echo Client node_modules exists, skip install
)
echo.

echo [7/7] Start server and client...
set "SERVER_PORT=%PORT%"
if "%SERVER_PORT%"=="" set "SERVER_PORT=4000"

call :killPortIfListening %SERVER_PORT%
call :killPortIfListening 5173

netstat -ano | findstr /R /C:":%SERVER_PORT% .*LISTENING" >nul
if errorlevel 1 (
  start "Circuit Server" cmd /k "cd /d %~dp0server && npm run dev"
) else (
  echo Server port %SERVER_PORT% is already in use, skip starting server window
)

netstat -ano | findstr /R /C:":5173 .*LISTENING" >nul
if errorlevel 1 (
  start "Circuit Client" cmd /k "cd /d %~dp0client && npm run dev"
) else (
  echo Client port 5173 is already in use, skip starting client window
)

timeout /t 2 >nul
start "" "http://localhost:5173/"

echo.
echo Startup finished.
echo Client: http://localhost:5173/
echo Server health: http://localhost:4000/api/health
echo.
goto :eof

:killPortIfListening
set "TARGET_PORT=%~1"
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /R /C:":%TARGET_PORT% .*LISTENING"') do (
  if not "%%P"=="0" (
    echo Port %TARGET_PORT% is occupied by PID %%P, stopping it...
    taskkill /PID %%P /F >nul 2>nul
  )
)
exit /b 0

:fail
echo.
echo Startup aborted. Fix the error above and run again.
pause
exit /b 1
