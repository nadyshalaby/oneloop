#!/bin/bash
# Fixture tests for commit-check.sh. Run: bash hooks/tests/commit-check.test.sh
# Each case feeds the guard one Bash event against a scratch git repo and reads the decision:
# a command with no commit in it is nothing to judge; a commit with a task still in flight in
# the checklist, .oneloop-todos/TODO.md, is pointed at (`fix`: context for Claude that says to
# write the delivered time, no decision, so nothing blocks, 14.0.0); so is a commit while
# .oneloop-todos/ is not in .gitignore, since it could carry the checklist into git; a ticked
# checklist passes; a root TODO.md, the old home, counts for nothing; the repository is the one
# a literal `git -C <dir>` names, else the cwd, and a cwd with no repository is nothing to
# judge; other tools, other events and unreadable input print nothing.
# COMMIT_CHECK_SH points the test at another copy of the script, for a watched failure; the
# copy needs hook-input.sh and progress-log.sh beside it.
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../../tests/harness.sh
. "$(dirname "${BASH_SOURCE[0]}")/../../tests/harness.sh"
here=$(dirname "${BASH_SOURCE[0]}")
SCRIPT="${COMMIT_CHECK_SH:-$here/../commit-check.sh}"
export CLAUDE_CONFIG_DIR="$WORK/config"
LOG="$WORK/config/progress.log"
P="$WORK/p"
O="$WORK/old"
TODO=".oneloop-todos/TODO.md"

build_fixture() {
  mkdir -p "$P/src" "$P/.oneloop-todos" "$O" "$WORK/plain" || return 1
  git init -q "$P" && printf '.oneloop-todos/\n' > "$P/.gitignore" \
    && printf -- '- [~] add the thing (scope: src/a.ts)\n' > "$P/$TODO" \
    && : > "$P/src/a.ts" && git -C "$P" add .gitignore src/a.ts \
    && git -C "$P" -c user.name=t -c user.email=t@example.com commit -q -m base \
    && git init -q "$O" && printf -- '- [~] an old task\n' > "$O/TODO.md" && : > "$O/TODO.archive.md" \
    && git -C "$O" add TODO.md TODO.archive.md && git -C "$O" -c user.name=t -c user.email=t@example.com commit -q -m base
}

# event_json <command> <cwd>: the Bash event as Claude Code sends it.
event_json() {
  jq -cn --arg c "$1" --arg d "$2" '{hook_event_name: "PreToolUse", tool_name: "Bash", cwd: $d, session_id: "s1", tool_input: {command: $c}}'
}

# decide <command> <cwd>: `fix` for a pointer, `pass` for silence, a stray decision or anything else as it is.
decide() {
  out=$(event_json "$1" "$2" | bash "$SCRIPT")
  printf '%s' "$out" > "$WORK/last.json"
  if [ -z "$out" ]; then printf 'pass'; return; fi
  printf '%s' "$out" | jq -r '.hookSpecificOutput as $h | if $h.permissionDecision then "decision:" + $h.permissionDecision elif (($h.additionalContext // "") | contains("Fix it now:")) then "fix" else "unreadable" end'
}

# last <field>: one field of the last decision's hookSpecificOutput.
last() { jq -r ".hookSpecificOutput.$1 // empty" "$WORK/last.json"; }

test_commands_without_a_commit_pass() {
  assert_eq "ls passes" pass "$(decide "ls -la" "$P")"
  assert_eq "git status passes" pass "$(decide "git status --short" "$P")"
  assert_eq "a word that only contains commit passes" pass "$(decide "git log --oneline; echo recommitted" "$P")"
  assert_eq "and nothing was logged" "" "$(cat "$LOG" 2>/dev/null)"
}

test_a_task_in_flight_is_pointed_at() {
  printf 'x\n' > "$P/src/a.ts"; git -C "$P" add src/a.ts
  assert_eq "a commit with a task still in flight is pointed at" fix "$(decide "git commit -m 'change a'" "$P")"
  assert_eq "the pointer is for PreToolUse" PreToolUse "$(last hookEventName)"
  assert_contains "the pointer names the checklist" "this commit happens with a task still in flight in .oneloop-todos/TODO.md." "$(last additionalContext)"
  assert_contains "and says what to fix" "tick its line with (delivered: <datetime>), then commit" "$(last additionalContext)"
  assert_eq "and carries no decision, so nothing blocks" "" "$(last permissionDecision)"
  assert_contains "it is logged" " p | guard | commit | fix | p | a task is still in flight" "$(tail -n 1 "$LOG")"
  assert_eq "a commit after an add in the same command is pointed at too" fix "$(decide "git add src/a.ts && git commit -m 'change a'" "$P")"
}

test_a_ticked_checklist_passes() {
  printf -- '- [x] add the thing (delivered: 2026-11-27 18:00)\n' > "$P/$TODO"
  assert_eq "a ticked line passes" pass "$(decide "git commit -m 'change a'" "$P")"
  assert_eq "and the next commit with nothing in flight passes too" pass "$(decide "git commit --allow-empty -m 'again'" "$P")"
}

test_the_ignore_line_is_required() {
  printf -- '- [x] add the thing (delivered: 2026-11-27 18:00)\n' > "$P/$TODO"
  printf '.DS_Store\n' > "$P/.gitignore"
  assert_eq "a checklist outside .gitignore is pointed at" fix "$(decide "git commit -m 'change a'" "$P")"
  assert_contains "the pointer names the missing line" ".oneloop-todos/ is not in .gitignore, so this commit can carry .oneloop-todos/TODO.md into git history." "$(last additionalContext)"
  assert_contains "and the fix" "add .oneloop-todos/ to .gitignore, then commit" "$(last additionalContext)"
  printf '.oneloop-todos/\n' > "$P/.gitignore"
  assert_eq "with the line back it passes" pass "$(decide "git commit -m 'change a'" "$P")"
}

test_a_root_todo_is_the_old_home() {
  assert_eq "a root TODO.md is not the checklist" pass "$(decide "git commit -m 'tick'" "$O")"
  mkdir -p "$O/.oneloop-todos" && printf '.oneloop-todos/\n' > "$O/.gitignore" \
    && printf -- '- [~] an old task\n' > "$O/.oneloop-todos/TODO.md"
  assert_eq "once the hidden checklist exists it is" fix "$(decide "git commit -m 'tick'" "$O")"
}

test_the_repository_comes_from_c_else_the_cwd() {
  printf -- '- [~] add the thing (scope: src/a.ts)\n' > "$P/$TODO"
  assert_eq "a literal -C names the repository from another cwd" fix "$(decide "git -C \"$P\" commit -m x" "$WORK/plain")"
  assert_eq "an unquoted -C too" fix "$(decide "git -C $P commit -m x" "$WORK/plain")"
  assert_eq "a -C holding a shell variable falls back to the cwd" fix "$(decide "D=$P; git -C \"\$D\" commit -m x" "$P")"
  assert_eq "a cwd with no repository and no -C is nothing to judge" pass "$(decide "git commit -m x" "$WORK/plain")"
}

test_other_tools_events_and_bad_input() {
  out=$(jq -cn --arg c "$P" '{hook_event_name: "PreToolUse", tool_name: "Edit", cwd: $c, tool_input: {file_path: "x", new_string: "git commit"}}' | bash "$SCRIPT")
  assert_eq "an edit is not judged here" "" "$out"
  out=$(jq -cn --arg c "$P" '{hook_event_name: "PostToolUse", tool_name: "Bash", cwd: $c, tool_input: {command: "git commit -m x"}}' | bash "$SCRIPT")
  assert_eq "another event prints nothing" "" "$out"
  out=$(printf 'nope' | bash "$SCRIPT" 2>&1; printf 'exit=%s' "$?")
  assert_eq "malformed stdin exits 0 with no output" "exit=0" "$out"
  out=$(jq -cn --arg c "$P" '{hook_event_name: "PreToolUse", tool_name: "Bash", cwd: $c, tool_input: {}}' | bash "$SCRIPT")
  assert_eq "no command prints nothing" "" "$out"
}

build_fixture || { printf 'FAIL could not build the fixture repo\n'; exit 1; }
test_commands_without_a_commit_pass
test_a_task_in_flight_is_pointed_at
test_a_ticked_checklist_passes
test_the_ignore_line_is_required
test_a_root_todo_is_the_old_home
test_the_repository_comes_from_c_else_the_cwd
test_other_tools_events_and_bad_input
report
