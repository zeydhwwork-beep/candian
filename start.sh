#!/usr/bin/env bash
# macOS / Linux launcher: ./start.sh
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install it from https://nodejs.org"
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies…"
  npm install --no-audit --no-fund
fi

if [ ! -f .env.local ]; then
  echo "WARNING: no .env.local — the app will run on DEMO data."
fi

echo "Starting My Canadian Stock on http://localhost:3000"
( sleep 4
  if command -v open >/dev/null 2>&1; then open http://localhost:3000
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open http://localhost:3000
  fi ) &

npm run dev
