#!/bin/bash
# Start the skill's Chrome through its driver (the real Google Chrome over a private pipe, the saved
# profile, its last session restored), or find it running; open the URL in a new tab and bring the
# window to the front. Usage: launch.sh [url]
set -u
umask 077
DIR="$(cd "$(dirname "$0")" && pwd)"
CHROME_APP="/Applications/Google Chrome.app"

[ -d "$CHROME_APP" ] || { printf 'Google Chrome is not installed at %s\n' "$CHROME_APP" >&2; exit 1; }
started=$(node "$DIR/browse.mjs" start) || exit 1
printf '%s\n' "$started"
[ -z "${1:-}" ] || node "$DIR/browse.mjs" open "$1" || exit 1
printf 'Google Chrome %s\n' "$(defaults read "$CHROME_APP/Contents/Info.plist" CFBundleShortVersionString 2> /dev/null)"

# Bring this Chrome to the front by its own process (never the user's everyday Chrome).
pid=$(printf '%s\n' "$started" | sed -n 's/^Chrome pid \([0-9][0-9]*\).*/\1/p')
[ -n "$pid" ] || exit 0
osascript -e "tell application \"System Events\" to set frontmost of (first process whose unix id is $pid) to true" > /dev/null 2>&1 || true
