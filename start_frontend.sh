#!/bin/bash
# TraceLab — Start Frontend
# Installs dependencies if missing and starts the Vite dev server.

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/frontend"

echo "=============================="
echo "  TraceLab Frontend"
echo "  http://127.0.0.1:5173"
echo "=============================="
echo ""

if ! command -v node &>/dev/null; then
  echo "ERROR: Node.js not found. Install Node.js 18+ from https://nodejs.org/"
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing frontend dependencies..."
  npm install
fi

echo "Starting dev server..."
npm run dev -- --host 127.0.0.1 --port 5173
