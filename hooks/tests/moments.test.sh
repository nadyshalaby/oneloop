#!/bin/bash
# Fixture tests for moments.sh, against the repository's own settings/moments.json. Run:
# bash hooks/tests/moments.test.sh
# Each moment's rule is said when a Bash command matches it, once per session, and again after
# the session start forgets on a compaction; quoted text, a command that only looks like one,
# another tool or event, and input or settings that cannot be read print nothing and exit 0. A
# push, a live change and a delete are stopped the first time and go through the second; a test
# run and the browser never are, nor anything in OpenCode or when the stop can't be saved. MOMENTS_SH points the test at another copy of the script, for
# a watched failure; the copy needs its helpers beside it. The markers live under TMPDIR, which
# the test points at its scratch dir.
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../../tests/harness.sh
. "$(dirname "${BASH_SOURCE[0]}")/../../tests/harness.sh"
here=$(dirname "${BASH_SOURCE[0]}")
SCRIPT="${MOMENTS_SH:-$here/../moments.sh}"
REAL=$(cd "$here/../.." && pwd)
export CLAUDE_CONFIG_DIR="$WORK/config"
export TMPDIR="$WORK/tmp"
mkdir -p "$TMPDIR"
ROOT_FOR_EVENT="$REAL"
SESSIONS=0

# said <command> <session>: what the hook does and says, `stop: <text>` or `say: <text>`; `pass`
# for silence.
said() {
  out=$(jq -cn --arg c "$1" --arg s "$2" '{hook_event_name: "PreToolUse", tool_name: "Bash", cwd: "/tmp/proj", session_id: $s, tool_input: {command: $c}}' \
    | ONELOOP_HOME="$ROOT_FOR_EVENT" bash "$SCRIPT")
  if [ -z "$out" ]; then printf 'pass'; return; fi
  printf '%s' "$out" | jq -r '.hookSpecificOutput | if .permissionDecision == "deny" then "stop: " + .permissionDecisionReason else "say: " + .additionalContext end'
}

# fresh <label> <wanted text> <command>: the command, in a session of its own, says the text.
fresh() {
  SESSIONS=$((SESSIONS + 1))
  assert_contains "$1" "$2" "$(said "$3" "fresh-$SESSIONS")"
}

# silent <label> <command>: the command, in a session of its own, says nothing.
silent() {
  SESSIONS=$((SESSIONS + 1))
  assert_eq "$1" pass "$(said "$2" "fresh-$SESSIONS")"
}

test_each_moment_is_said() {
  fresh "a push" "the rule for this moment: a push" "git push"
  fresh "a push from another folder" "a push (1.11)" "git -C /p/x push -u origin main"
  fresh "a push after a commit" "a push (1.11)" "git commit -m x && git push origin main"
  fresh "a command on a server" "a live system" "az vm run-command invoke -g a -n b"
  fresh "a command through ssh" "a live system" "ssh app@host systemctl restart web"
  fresh "an image push" "a live system" "docker push r.example/app:1"
  fresh "a test run" "a test run" "pnpm --filter api test"
  fresh "a test run through a runner" "a test run" "npx vitest run"
  fresh "a delete" "a delete (1.7)" "rm -rf build"
  fresh "a worktree removed" "a delete (1.7)" "git -C /p worktree remove /p.w/x"
  fresh "the browser, its path quoted" "the browser" "B=/x; node \"\$B/browse.mjs\" tabs"
  both=$(said "pnpm test && git push" two)
  assert_contains "two moments in one command: the push" "a push (1.11)" "$both"
  assert_contains "and the tests" "a test run" "$both"
  assert_contains "is logged" " proj | moment | push" "$(cat "$WORK/config/progress.log")"
}

test_the_first_one_is_stopped_once() {
  fresh "a push is stopped" "stop: engineering law, the rule for this moment: a push" "git push"
  fresh "a live change is stopped" "stop: engineering law, the rule for this moment: a live" "kubectl apply -f x.yml"
  fresh "a delete is stopped" "stop: engineering law, the rule for this moment: a delete" "rm -rf build"
  fresh "the stop names the way past it" "nothing ran. Do what it asks, then send the command again: it goes through." "git push"
  fresh "a test run is not stopped" "say: engineering law, the rule for this moment: a test run" "pnpm test"
  fresh "nor is the browser" "say: engineering law, the rule for this moment: the browser" "node browse.mjs tabs"
  fresh "a test run and a push in one command are stopped" "stop: " "pnpm test && git push"
  assert_eq "the same command sent again goes through" "pass" "$(said "git push" again > /dev/null; said "git push" again)"
  out=$(ONELOOP_CLIENT=OpenCode said "git push" open)
  assert_contains "in OpenCode it only says the rule" "say: engineering law, the rule for this moment: a push" "$out"
  printf 'x' > "$WORK/no-folder"
  out=$(TMPDIR="$WORK/no-folder" said "git push" stuck)
  assert_contains "a stop that can't be saved is no stop" "say: engineering law, the rule for this moment: a push" "$out"
}

test_look_alikes_pass() {
  silent "a quoted push" 'echo "git push"'
  silent "a push in a heredoc" "$(printf 'cat <<E\ngit push\nE')"
  silent "a log" "git log --oneline"
  silent "a branch named push" "git checkout push-button"
  silent "a file named test" "cat test.txt"
  silent "a typecheck" "pnpm typecheck"
  silent "one file deleted" "rm -f a.txt"
  silent "ssh with no command" "ssh -V"
}

test_once_per_session_and_again_after_a_compaction() {
  assert_contains "the first push" "a push (1.11)" "$(said "git push" s1)"
  assert_eq "the second says nothing" pass "$(said "git push" s1)"
  assert_contains "another moment still comes" "a delete (1.7)" "$(said "rm -r x" s1)"
  jq -cn '{hook_event_name: "SessionStart", source: "compact", cwd: "/tmp/proj", session_id: "s1"}' | bash "$here/../session-start.sh" 2 > /dev/null
  assert_contains "after a compaction it comes again" "a push (1.11)" "$(said "git push" s1)"
}

test_nothing_else_prints() {
  out=$(jq -cn '{hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: {command: "git push"}}' | bash "$SCRIPT")
  assert_eq "another event prints nothing" "" "$out"
  out=$(jq -cn '{hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: {file_path: "git push"}}' | bash "$SCRIPT")
  assert_eq "another tool prints nothing" "" "$out"
  out=$(printf 'nope' | bash "$SCRIPT" 2>&1; printf 'exit=%s' "$?")
  assert_eq "malformed stdin exits 0 with no output" "exit=0" "$out"
  ROOT_FOR_EVENT=/nonexistent
  silent "no settings file prints nothing" "git push"
  ROOT_FOR_EVENT="$REAL"
}

# Every moment has a name, a pattern grep -E accepts and a text, and the file is read whole.
test_the_settings_are_sound() {
  file="$REAL/settings/moments.json"
  assert_eq "five moments, each whole" "5 true" "$(jq -r '"\(length) \(all(.[]; (keys == ["name", "say", "stop", "when"]) and (.stop | type == "boolean") and all(.name, .say, .when; type == "string" and length > 0)))"' "$file")"
  jq -r '.[].when' "$file" | while IFS= read -r when; do
    printf 'x' | grep -qE -- "$when" 2>/dev/null
    [ $? -ne 2 ] || printf 'refused: %s\n' "$when"
  done > "$WORK/refused"
  assert_eq "every pattern is one grep -E accepts" "" "$(cat "$WORK/refused")"
}

test_each_moment_is_said
test_the_first_one_is_stopped_once
test_look_alikes_pass
test_once_per_session_and_again_after_a_compaction
test_nothing_else_prints
test_the_settings_are_sound
report
