#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if [ ! -d "node_modules" ]; then
  echo "[Anti-Mobile] Installing server dependencies..."
  npm install
fi

if [ ! -d "web/node_modules" ]; then
  echo "[Anti-Mobile] Installing web dependencies..."
  npm --prefix web install
fi

if [ ! -f "web/dist/index.html" ]; then
  echo "[Anti-Mobile] Building mobile PWA..."
  npm run build
fi

echo "[Anti-Mobile] Starting bridge server..."
node server/index.mjs
