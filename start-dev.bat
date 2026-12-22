@echo off
setlocal
cd /d "%~dp0"
echo FactoryIQ Development Setup
echo Start MongoDB Community Server before continuing.
where node >nul 2>nul || (echo Node.js is required. & pause & exit /b 1)
if not exist node_modules (
  call npm ci
  if errorlevel 1 goto failure
)
node setup.mjs
if errorlevel 1 goto failure
call npm run seed
if errorlevel 1 goto failure
echo Open http://localhost:5173 after the servers start.
call npm run dev
exit /b %errorlevel%
:failure
echo Setup failed. See README.md and the terminal output above.
pause
exit /b 1
