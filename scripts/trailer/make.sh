#!/bin/sh
# sh scripts/trailer/make.sh [shot ...]
#
# Re-makes the trailer from the game as it is now: builds a copy of the game, serves it on port 5195, plays and
# records every shot (or only the ones named) in headless Chrome, records the sound, cuts it all into media/, and
# stops the server. About a quarter of an hour. Needs Google Chrome and ffmpeg (/opt/homebrew/bin/ffmpeg, or $FFMPEG).
set -e
cd "$(dirname "$0")/../.."
RAW="${TRAILER_RAW:-media/raw}"
export TRAILER_RAW="$RAW"
mkdir -p "$RAW"
# A built copy, not the dev server: an edit to the source while a shot is being taken would reload the page under it.
node_modules/.bin/vite build --outDir "$RAW/game" --emptyOutDir >/dev/null
node_modules/.bin/vite preview --outDir "$RAW/game" --port 5195 --strictPort >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
sleep 2
node scripts/trailer/capture.mjs "$@"
node scripts/trailer/audio.mjs
node scripts/trailer/cut.mjs
echo "media/trailer.mp4 media/trailer.webm media/loop.mp4 media/loop.webm media/poster.jpg media/stills/"
