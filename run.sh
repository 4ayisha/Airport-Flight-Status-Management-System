#!/usr/bin/env bash
# Quick start: initializes DB (if needed) and runs the server
# Usage:  bash run.sh

set -e

cd "$(dirname "$0")"

if [ ! -f "database/airport.db" ]; then
  echo "==> First run: initializing database..."
  cd backend && python init_db.py && cd ..
fi

echo "==> Starting Flask server at http://localhost:5000"
cd backend && python app.py
