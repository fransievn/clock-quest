#!/bin/bash
# Serves this folder on http://localhost:8137 and opens it in the browser.
cd "$(dirname "$0")" || exit 1
PORT=8137
if ! lsof -i :$PORT >/dev/null 2>&1; then
  python3 -m http.server $PORT >/dev/null 2>&1 &
  sleep 1
fi
open "http://localhost:$PORT"
echo "Clock Quest is running at http://localhost:$PORT  (close this window to stop it)"
wait
