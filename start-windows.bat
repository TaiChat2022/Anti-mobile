@echo off
cd /d "%~dp0"

if not exist "node_modules" (
  echo [Anti-Mobile] Installing server dependencies...
  call npm install
)

if not exist "web\node_modules" (
  echo [Anti-Mobile] Installing web dependencies...
  call npm --prefix web install
)

if not exist "web\dist\index.html" (
  echo [Anti-Mobile] Building mobile PWA...
  call npm run build
)

echo [Anti-Mobile] Starting bridge server...
node server/index.mjs
pause
