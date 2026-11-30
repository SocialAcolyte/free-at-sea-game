#!/bin/sh
# sh scripts/trailer/make.sh [shot ...]
#
# Re-makes the trailer from the game as it is now: builds a copy of the game, serves it on port 5195, plays and
# records every shot (or only the ones named, with whatever comes before them in their sitting) in headless Chrome,
# records the sound, cuts it all into media/, and stops the server. About twenty-five minutes for everything. Needs
# Google Chrome and ffmpeg (/opt/homebrew/bin/ffmpeg, or $FFMPEG).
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
# Not until it answers: a shot taken before the server is up finds no game in the page.
n=0
until curl -s -o /dev/null http://localhost:5195/; do
	n=$((n + 1))
	if [ "$n" -gt 60 ]; then echo "the game's server did not come up on port 5195 (is something else on it?)"; exit 1; fi
	sleep 0.5
done
node scripts/trailer/capture.mjs "$@"
node scripts/trailer/audio.mjs
node scripts/trailer/cut.mjs
echo "media/trailer.mp4 .webm  media/trailer-15.mp4 .webm  media/loop.mp4 .webm  media/poster.jpg  media/stills/  (the sound's check: $RAW/check/)"
