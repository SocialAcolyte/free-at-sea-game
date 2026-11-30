#!/bin/sh
# Serves this folder on this computer only, and opens the game.
cd "$(dirname "$0")" || exit 1
PORT=8377
(sleep 1; (xdg-open "http://localhost:$PORT" || open "http://localhost:$PORT") >/dev/null 2>&1) &
if command -v python3 >/dev/null 2>&1; then exec python3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v ruby >/dev/null 2>&1; then exec ruby -run -e httpd . -p "$PORT" -b 127.0.0.1
elif command -v npx >/dev/null 2>&1; then exec npx --yes serve -l "$PORT" .
else echo "Needs python3, ruby or node. Or open index.html in a browser."; exit 1; fi
