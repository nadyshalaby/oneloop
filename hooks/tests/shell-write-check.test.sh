#!/bin/bash
# Fixture tests for shell-write-check.sh, the shell guard. Run: bash hooks/tests/shell-write-check.test.sh
# Each case feeds the guard one Bash event and reads what it prints: a content write no guard
# sees (sed -i, perl -i, a redirect, tee, a heredoc into a file) is pointed at with the Edit
# step's fix; a file change (rm, git clone, xargs rm, a package install) while no `- [~]` line
# is in flight is pointed at with the checklist's fix, in a git repository and in a plain folder
# alike; quoted text, a jq filter, a redirect onto a descriptor or /dev, a scratch folder, the
# checklist's own folder, a heredoc body and a command that changes nothing pass; a file change
# inside a task in flight passes; other tools, other events and unreadable input print nothing
# and exit 0. Nothing ever carries a decision, so nothing blocks.
# SHELL_WRITE_CHECK_SH points the test at another copy of the script, for a watched failure; the
# copy needs hook-input.sh, progress-log.sh, path-kind.sh and shell-words.sh beside it.
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../../tests/harness.sh
. "$(dirname "${BASH_SOURCE[0]}")/../../tests/harness.sh"
here=$(dirname "${BASH_SOURCE[0]}")
SCRIPT="${SHELL_WRITE_CHECK_SH:-$here/../shell-write-check.sh}"
export CLAUDE_CONFIG_DIR="$WORK/config"
LOG="$WORK/config/progress.log"
P="$WORK/p"
PLAIN="$WORK/plain"

build_fixture() {
  mkdir -p "$P/src" "$P/.oneloop-todos" "$PLAIN" || return 1
  git init -q "$P" && printf -- '- [~] add the thing (scope: src/a.ts)\n' > "$P/.oneloop-todos/TODO.md"
}

# event_json <command> <cwd>: the Bash event as Claude Code sends it.
event_json() {
  jq -cn --arg c "$1" --arg d "$2" '{hook_event_name: "PreToolUse", tool_name: "Bash", cwd: $d, session_id: "s1", tool_input: {command: $c}}'
}

# said <command> <cwd>: `pass` for silence, `decision` for a stray decision, else the pointer text.
said() {
  out=$(event_json "$1" "$2" | bash "$SCRIPT")
  if [ -z "$out" ]; then printf 'pass'; return; fi
  printf '%s' "$out" | jq -r '.hookSpecificOutput | if .permissionDecision then "decision" else .additionalContext end'
}

test_harmless_commands_pass() {
  assert_eq "ls passes" pass "$(said "ls -la" "$P")"
  assert_eq "a > inside quotes passes" pass "$(said 'echo "a > b" | grep a' "$P")"
  assert_eq "a jq filter with > passes" pass "$(said "jq '.x > 3' f.json" "$P")"
  assert_eq "a redirect onto a descriptor passes" pass "$(said "make 2>&1 | tail -3" "$P")"
  assert_eq "a redirect onto /dev/null passes" pass "$(said "cat x > /dev/null" "$P")"
  assert_eq "a write into \$TMPDIR passes" pass "$(said "printf x > \"\$TMPDIR/out\"" "$P")"
  assert_eq "a delete under /tmp passes" pass "$(said "rm -rf /tmp/x" "$PLAIN")"
  assert_eq "a write into the checklist passes" pass "$(said "printf x >> .oneloop-todos/TODO.md" "$PLAIN")"
  assert_eq "making the checklist's folder passes" pass "$(said "mkdir -p .oneloop-todos" "$PLAIN")"
  assert_eq "a push changes no file" pass "$(said "git push origin main" "$PLAIN")"
  assert_eq "perl with a module flag is not in place" pass "$(said "perl -Mstrict -e 1" "$P")"
  assert_eq "and nothing was logged" "" "$(cat "$LOG" 2>/dev/null)"
}

# A scratch folder behind a name the command sets, or behind a cd, is still scratch; a project
# path behind one is still a project path.
test_names_and_folders_are_followed() {
  assert_eq "a write through a name set to a scratch folder passes" pass "$(said "S=/tmp/x; echo hi > \"\$S/a\"" "$PLAIN")"
  assert_eq "and through a name built on it" pass "$(said "S=/tmp/x; O=\$S/out; rm -rf \${O}/b" "$PLAIN")"
  assert_eq "relative paths after a cd into scratch pass" pass "$(said "S=/tmp/x; cd \$S && rm -f jar; echo hi > out" "$PLAIN")"
  assert_contains "a name set to a project folder is pointed at" "(redirect $P/a.ts)" "$(said "S=$P; echo hi > \$S/a.ts" "$P")"
  assert_contains "a name set again counts as its new value" "(redirect $P/a.ts)" "$(said "S=/tmp/x; S=$P; echo hi > \$S/a.ts" "$P")"
  assert_contains "a name set outside the command is pointed at" "(redirect \$S/a.ts)" "$(said "echo hi > \$S/a.ts" "$P")"
  assert_contains "a cd that leaves scratch is pointed at" "(redirect a.ts)" "$(said "cd /tmp/x; cd $P; echo hi > a.ts" "$P")"
  assert_contains "a write before the cd is pointed at" "(redirect a.ts)" "$(said 'echo hi > a.ts; cd /tmp/x' "$P")"
  assert_contains "a path that climbs out of scratch is pointed at" "(redirect ../a.ts)" "$(said 'cd /tmp/x; echo hi > ../a.ts' "$P")"
  assert_contains "a home path after the cd is pointed at" "(redirect ~/a.ts)" "$(said 'cd /tmp/x; echo hi > ~/a.ts' "$P")"
}

test_content_writes_are_pointed_at() {
  assert_contains "sed -i is pointed at" "writes file content no guard sees (sed -i README.md)" "$(said "sed -i '' 's/a/b/' README.md" "$P")"
  assert_contains "a redirect is pointed at" "(redirect notes.txt)" "$(said "echo hi > notes.txt" "$P")"
  assert_contains "an append is pointed at" "(redirect src/a.ts)" "$(said "echo hi >> src/a.ts" "$P")"
  assert_contains "tee is pointed at" "(tee src/a.ts)" "$(said "echo hi | tee src/a.ts" "$P")"
  assert_contains "perl -pi is pointed at" "(perl -i f.txt)" "$(said "perl -pi -e s/a/b/ f.txt" "$P")"
  heredoc=$(said "$(printf 'cat <<EOF > a.txt\nline > inner\nEOF')" "$P")
  assert_contains "a heredoc into a file is pointed at" "(redirect a.txt)" "$heredoc"
  assert_missing "and its body is not read as a redirect" "inner" "$heredoc"
  assert_contains "the fix is the edit tools" "make file content changes with Edit, Write or MultiEdit" "$(said "echo hi > notes.txt" "$P")"
  assert_missing "inside a task in flight, the checklist is not named" "no task is in flight" "$(said "echo hi > notes.txt" "$P")"
  assert_contains "and the pointer is logged" "guard | shell | fix | redirect notes.txt | content write through the shell" "$(cat "$LOG")"
}

test_changes_with_no_task_are_pointed_at() {
  assert_contains "rm in a plain folder is pointed at" "changes files (rm src/a.ts) while no task is in flight in $PLAIN/.oneloop-todos/TODO.md" "$(said "rm src/a.ts" "$PLAIN")"
  assert_contains "a clone is pointed at" "(git clone)" "$(said "git clone https://example.com/y.git" "$PLAIN")"
  assert_contains "rm through xargs is pointed at" "(rm -f)" "$(said "ls | xargs rm -f" "$PLAIN")"
  assert_contains "a package install is pointed at" "(brew install)" "$(said "brew install jq" "$PLAIN")"
  both=$(said "echo hi > notes.txt" "$PLAIN")
  assert_contains "a content write with no task names the edit tools" "make file content changes with Edit" "$both"
  assert_contains "and the missing task line" "no task is in flight in $PLAIN/.oneloop-todos/TODO.md" "$both"
  assert_eq "inside a task in flight, rm passes" pass "$(said "rm src/a.ts" "$P")"
  assert_eq "and so does a package add" pass "$(said "npm install lodash" "$P")"
}

test_nothing_else_prints() {
  out=$(jq -cn --arg d "$P" '{hook_event_name: "PreToolUse", tool_name: "Edit", cwd: $d, tool_input: {file_path: "x"}}' | bash "$SCRIPT")
  assert_eq "another tool prints nothing" "" "$out"
  out=$(jq -cn --arg d "$P" '{hook_event_name: "PostToolUse", tool_name: "Bash", cwd: $d, tool_input: {command: "rm x"}}' | bash "$SCRIPT")
  assert_eq "another event prints nothing" "" "$out"
  out=$(printf 'nope' | bash "$SCRIPT" 2>&1; printf 'exit=%s' "$?")
  assert_eq "malformed stdin exits 0 with no output" "exit=0" "$out"
  out=$(printf '' | bash "$SCRIPT" 2>&1; printf 'exit=%s' "$?")
  assert_eq "empty stdin exits 0 with no output" "exit=0" "$out"
  assert_missing "no pointer carries a decision" "decision" "$(said "rm src/a.ts" "$PLAIN")"
}

# The checks can fail: a copy that never reads redirects lets a redirect through, and a copy that
# never reads the checklist stays silent on rm in a plain folder.
test_a_broken_copy_is_named() {
  mkdir -p "$WORK/copy"; cp "$here/../hook-input.sh" "$here/../progress-log.sh" "$here/../path-kind.sh" "$here/../shell-words.sh" "$WORK/copy/"
  cp "$SCRIPT" "$WORK/copy/shell-write-check.sh"
  assert_contains "an unchanged copy still points" "(redirect notes.txt)" "$(SCRIPT="$WORK/copy/shell-write-check.sh" said "echo hi > notes.txt" "$P")"
  sed 's/^redirect_targets() {$/redirect_targets() { return 0/' "$SCRIPT" > "$WORK/copy/shell-write-check.sh"
  assert_eq "a copy that skips redirects lets one through" pass "$(SCRIPT="$WORK/copy/shell-write-check.sh" said "echo hi > notes.txt" "$P")"
  sed 's/^in_flight() {.*/in_flight() { return 0; }/' "$SCRIPT" > "$WORK/copy/shell-write-check.sh"
  assert_eq "a copy that never reads the checklist misses rm" pass "$(SCRIPT="$WORK/copy/shell-write-check.sh" said "rm src/a.ts" "$PLAIN")"
}

build_fixture || { printf 'fixture setup failed\n'; exit 1; }
test_harmless_commands_pass
test_names_and_folders_are_followed
test_content_writes_are_pointed_at
test_changes_with_no_task_are_pointed_at
test_nothing_else_prints
test_a_broken_copy_is_named
report
