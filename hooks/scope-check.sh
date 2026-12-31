#!/bin/bash
# oneloop scope check.
# The law's Scope step, its scope ratchet and its checklist, read by a machine before an edit
# and handed to Claude as a POINTER to fix, never a prompt (14.0.0, the
# user's words: "nothing should block file edits, the model shall strictly apply the engineering
# rules/laws without asking for edit permissions or to correct it. it should be in auto-pilot
# mode with self-control"; "hooks shall point and claude fixes raised problems"). The scope is
# what the checklist says: the `scope:` of every `- [~]` line (a task in flight) of
# `.oneloop-todos/TODO.md`, read up to the line's `(asked:` part; a `- [ ]` line is parked
# and counts for nothing until it is
# flipped, and a `TODO.md` anywhere else is not the checklist. An edit to a
# file no in-flight line covers (by name, or by a folder it is under) is pointed at with the
# fix: put it on the task line; an edit while no line is in flight is pointed at with the fix:
# add or flip a line (and, while an older root or docs/oneloop-todos checklist exists with no
# hidden one, move it into .oneloop-todos/, add it to .gitignore and untrack it first).
# 14.1.0, the Scope step's visible output too: Claude's thinking is invisible, and a dry run
# showed a model writing the scope line and the explanation there and believing it had printed
# them. So, once the scope passes, the hook reads the session transcript for this turn's reply
# text (the assistant text blocks after the last human message: one typed, a string or text
# blocks with no tool result, not injected, not a compaction summary; or one queued mid-turn)
# and points when that text carries no `scope:`, or no explanation (the problem with the effect
# or the risks), or, 14.2.0, no pseudocode (a fenced block, ```: a session printed numbered prose
# steps in its place, the user's screenshot of 2026-09-26): print what is missing as chat text,
# then go on. A turn with NO stored reply text
# is not judged: some sessions' transcripts keep none of the text sent along with a tool call
# (seen 2026-09-26 in the session that built this), so silence there is not proof of a missing
# line. 16.0.1: nor is a turn with a message stored REWORDED, a thinking block with text in
# place of its text block: in the 60 newest transcripts read on 2026-09-28 the ones checked held
# a reworded copy of the printed text, 227 of the 416 turns with an edit had one before their
# first edit, and a scope line printed in one was pointed at as missing; what was printed there
# cannot be read back. The one case this catches is text that was all stored as written and
# lacks the line, the dry run's very case (a progress line printed, the rest thought). A
# transcript that is missing or
# unreadable skips the check the same way; of a big one only the last 2 MB
# are read, minus the cut first line, since the turn is at its end; a line the reader cannot
# make sense of (not JSON, or an odd shape) is skipped, never an abort. 20.0.0, the user's words
# ("they can't slip from its laws and rules unless i permitted that"): an edit with no task in
# flight, or to a file outside its scope, is STOPPED until the checklist is right, or the user's
# own permission for `scope` is on the task line (stop-edit.sh); the visible output is still only
# pointed at, since a transcript can miss text that was printed. 18.0.0, every task runs the loop in any folder
# ("please strict the rule of using oneloop in all claude tasks ... it's unforgiven law"): the
# project is the file's git repository, else the session's (its cwd's repository, else the cwd
# itself), and a file outside the project is judged by its absolute path, a scope entry written
# from `~/` counting by its home path. Nothing to judge (another tool or event, no project, a
# scratch file outside the project (path-kind.sh), the checklist and its archive themselves,
# unreadable input): exit 0 with no output.
set -u
umask 077

here=${BASH_SOURCE[0]%/*}
[ "$here" = "${BASH_SOURCE[0]}" ] && here=.
# shellcheck source=./hook-input.sh
. "$here/hook-input.sh"
# shellcheck source=./progress-log.sh
. "$here/progress-log.sh"
# shellcheck source=./path-kind.sh
. "$here/path-kind.sh"
# shellcheck source=./stop-edit.sh
. "$here/stop-edit.sh"

TODO=.oneloop-todos/TODO.md
ARCHIVE=.oneloop-todos/TODO.archive.md
TRANSCRIPT_TAIL=2000000

# in_flight_scope <checklist>: the files of every `- [~]` line, joined with `, `; empty when none.
in_flight_scope() {
  sed -n -E 's/^- \[~\] .*scope:[[:space:]]*//p' "$1" 2>/dev/null | tr -d '`*' \
    | sed -E 's/[[:space:]]*\(asked:.*$//; s/\)[[:space:]]*$//; s/[[:space:]]+$//' | grep . | paste -s -d , - | sed -E 's/,[[:space:]]*/, /g'
}

# in_scope <rel> <files> <prefixes>: the path is named by the scope, exactly or by a folder it
# is under; an absolute entry under one of the prefixes (the repository's physical root, the
# session's cwd as it knows it) counts by its relative form.
in_scope() {
  for entry in $(printf '%s' "$2" | tr ',' ' '); do
    case "$entry" in \~/*) entry="$HOME/${entry#\~/}" ;; esac
    case "$entry" in /*) entry=$(physical_path "$entry") ;; esac
    for prefix in $(printf '%s' "$3" | tr ' ' '\n'); do entry=${entry#"$prefix"/}; done
    entry=${entry#./}
    case "$1" in "$entry"|"${entry%/}"/*) return 0 ;; esac
  done
  return 1
}

# existing_parent <path>: the nearest directory on the path that exists, for a file or a
# folder that is about to be created.
existing_parent() {
  probe=${1%/*}
  [ "$probe" = "$1" ] && probe=.
  while [ -n "$probe" ] && [ ! -d "$probe" ]; do probe=${probe%/*}; done
  printf '%s' "${probe:-/}"
}

# physical_path <absolute path>: the path with its nearest existing folder resolved physically,
# so a scope entry and an edited file name the same place through a symlinked folder.
physical_path() {
  near=$(existing_parent "$1")
  printf '%s/%s' "$(cd "$near" 2>/dev/null && pwd -P)" "${1#"$near"/}"
}

# session_root <cwd>: the session's project: the cwd's git repository, else the cwd itself,
# physically; fails when there is no cwd to stand in.
session_root() {
  [ -n "$1" ] && [ -d "$1" ] || return 1
  git -C "$1" rev-parse --show-toplevel 2>/dev/null || (cd "$1" && pwd -P)
}

# transcript_lines <transcript>: the whole file, or the last TRANSCRIPT_TAIL bytes of a big one
# without the line the cut may have broken.
transcript_lines() {
  size=$(wc -c < "$1" | tr -d ' ')
  if [ "$size" -le "$TRANSCRIPT_TAIL" ]; then cat "$1"; else tail -c "$TRANSCRIPT_TAIL" "$1" | sed '1d'; fi
}

# turn_text <transcript>: this turn's reply text, the assistant text blocks after the last human
# message, one block per line with its line breaks folded; empty when the turn has none, or when
# one of its messages was stored reworded (a thinking block with text), since what was printed
# there cannot be read back.
turn_text() {
  transcript_lines "$1" | jq -rR "$JQ_HUMAN"'
    (fromjson? // empty) | try (if human or queued then "H"
         elif .type == "assistant" then (.message.content[]?
           | if .type == "text" then "T " + (.text | gsub("[\n\r]"; " "))
             elif .type == "thinking" and ((.thinking // "") | length) > 0 then "R"
             else empty end)
         else empty end) catch empty' 2>/dev/null \
    | awk '/^H$/ { turn = ""; reworded = 0; next } /^R$/ { reworded = 1; next }
        { turn = turn substr($0, 3) "\n" } END { if (!reworded) printf "%s", turn }'
}

# missing_output <transcript>: sets text and why when this turn's stored reply text lacks the
# scope line, the explanation, or the explanation's pseudocode (a fenced block); leaves them
# empty when all are there, or when the transcript kept no reply text for the turn, or kept
# part of it reworded.
missing_output() {
  turn=$(turn_text "$1")
  [ -n "$turn" ] || return 0
  if ! printf '%s' "$turn" | grep -q 'scope:'; then
    text="no scope line is visible in this turn (your thinking is invisible). Fix it now: print the progress line, \`scope: <files>\`, the note of at most 3 lines and the explanation (the problem, the pseudocode as a fenced block, the effect, the risks) as chat text, then go on; nothing blocks this edit."
    why="scope line not visible"
  elif ! printf '%s' "$turn" | grep -qi 'problem' || ! printf '%s' "$turn" | grep -qiE 'effect|risk'; then
    text="the explanation is not visible in this turn (your thinking is invisible). Fix it now: print it as chat text, the problem, the pseudocode as a fenced block, the effect, the risks, then go on; nothing blocks this edit."
    why="explanation not visible"
  elif ! printf '%s' "$turn" | grep -q '```'; then
    text="the pseudocode is not visible in this turn: the explanation has no fenced block, and numbered steps in prose are not pseudocode. Fix it now: print the pseudocode as chat text, a fenced block in IF, FOR, RETURN and ←, then go on; nothing blocks this edit."
    why="pseudocode not visible"
  fi
}

# emit_pointer <text>: the context Claude reads beside the tool result; no decision, so nothing blocks.
emit_pointer() {
  jq -cn --arg c "engineering law (the loop): $1" '{hookSpecificOutput:{hookEventName:"PreToolUse",additionalContext:$c}}'
}

read_hook_input || exit 0
[ "$(hook_field '.hook_event_name // empty')" = PreToolUse ] || exit 0
case "$(hook_field '.tool_name // empty')" in Edit|Write|MultiEdit|NotebookEdit) ;; *) exit 0 ;; esac
path=$(hook_field '.tool_input.file_path // .tool_input.notebook_path // empty')
[ -n "$path" ] || exit 0
cwd=$(hook_field '.cwd // empty')
parent=$(existing_parent "$path")
root=$(git -C "$parent" rev-parse --show-toplevel 2>/dev/null) || root=$(session_root "$cwd") || exit 0
physical="$(cd "$parent" 2>/dev/null && pwd -P)/${path#"$parent"/}"
case "$physical" in
  "$root"/*) rel=${physical#"$root"/} ;;
  *) { scratch_path "$path" || scratch_path "$physical"; } && exit 0; rel=$physical ;;
esac
case "$rel" in "$TODO"|"$ARCHIVE") exit 0 ;; esac
project="${cwd##*/}"
scope=$(in_flight_scope "$root/$TODO")
transcript=$(hook_field '.transcript_path // empty')
text=""
why=""
stops=""
if [ -z "$scope" ]; then
  moved=""
  if [ ! -e "$root/$TODO" ] && { [ -e "$root/TODO.md" ] || [ -e "$root/docs/oneloop-todos/TODO.md" ]; }; then
    moved="move the older checklist (root or docs/oneloop-todos/) and its archive into .oneloop-todos/, add .oneloop-todos/ to .gitignore, then "
  fi
  text="no task in flight in $TODO. Fix it now: ${moved}add \`- [~] <task> (scope: <files>) (asked: <datetime> — <context>)\` to it, or flip its parked \`- [ ]\` line for this work."
  why="no task in flight"
  stops=yes
elif ! in_scope "$rel" "$scope" "$root $cwd" && ! user_waived "$root/$TODO" "$transcript" scope; then
  text="$rel is outside the scope of the task in flight (scope: $scope). Fix it now: if the task needs it, add $rel to that task line in $TODO and restate the scope in one line; if it does not, leave the file alone."
  why="outside scope"
  stops=yes
else
  [ -n "$transcript" ] && [ -r "$transcript" ] && missing_output "$transcript"
fi
[ -n "$text" ] || exit 0
if [ -n "$stops" ]; then
  append_log "$project" "guard | scope | stop | $rel | $why"
  stop_edit "engineering law (the loop): $text"
else
  append_log "$project" "guard | scope | fix | $rel | $why"
  emit_pointer "$text"
fi
exit 0
