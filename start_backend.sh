#!/bin/bash
# TraceLab — Start Backend
# Automatically locates Python 3, creates a venv if needed, installs dependencies, and starts FastAPI.

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/backend"

echo "=============================="
echo "  TraceLab Backend"
echo "  http://127.0.0.1:8000"
echo "  API docs: http://127.0.0.1:8000/docs"
echo "=============================="
echo ""

# Pick the best available Python 3 interpreter
PYTHON_BIN=""
for candidate in python3.13 python3.12 python3.11 python3; do
  if command -v "$candidate" &>/dev/null; then
    PYTHON_BIN="$candidate"
    break
  fi
done

if [ -z "$PYTHON_BIN" ]; then
  echo "ERROR: Python 3 not found. Install Python 3.11+ from https://www.python.org/downloads/"
  exit 1
fi

echo "Using Python: $($PYTHON_BIN --version)"

# If fastapi is not installed globally, use/create backend/.venv automatically
if ! "$PYTHON_BIN" -c "import fastapi, uvicorn, pydantic" 2>/dev/null; then
  if [ ! -d ".venv" ]; then
    echo "Creating virtual environment in backend/.venv..."
    "$PYTHON_BIN" -m venv .venv
  fi
  PYTHON_BIN="$SCRIPT_DIR/backend/.venv/bin/python"
  if ! "$PYTHON_BIN" -c "import fastapi, uvicorn, pydantic" 2>/dev/null; then
    echo "Installing backend dependencies from requirements.txt..."
    "$PYTHON_BIN" -m pip install --upgrade pip -q
    "$PYTHON_BIN" -m pip install -r requirements.txt
  fi
fi

# Check C compiler
if command -v gcc &>/dev/null; then
  echo "C compiler: $(gcc --version | head -1)"
elif command -v clang &>/dev/null; then
  echo "C compiler: $(clang --version | head -1)"
else
  echo "WARNING: No C compiler (gcc/clang) found — C execution will not work until installed."
fi

echo ""
echo "Starting server..."
"$PYTHON_BIN" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
