#!/bin/bash
# Used by the code-rules hook and the moments hook, which say a text once per session, and by
# the session start, which forgets what was said when a compaction drops it from the context.
SAID_DIR="${TMPDIR:-/tmp}/oneloop-said"

# said_folder <session>: the folder that holds one marker per text said in the session; a name
# that is no plain folder name counts as no session.
said_folder() {
  case "$1" in ''|.*|*/*) printf '%s/no-session' "$SAID_DIR" ;; *) printf '%s/%s' "$SAID_DIR" "$1" ;; esac
}

# was_said <session> <text name>: yes when the session has had the text.
was_said() { [ -f "$(said_folder "$1")/$2" ]; }

# mark_said <session> <text name>: remembers that the session has had the text.
mark_said() {
  folder=$(said_folder "$1")
  mkdir -p "$folder" 2>/dev/null && : > "$folder/$2"
}

# forget_said <session>: the session gets every text again.
forget_said() {
  for marker in "$(said_folder "$1")"/*; do
    if [ -f "$marker" ]; then rm -f "$marker"; fi
  done
}
