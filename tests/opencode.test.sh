#!/bin/bash
# Guard: opencode/plugin.js, the OpenCode 2.x entry, carries the Claude Code plugin into
# OpenCode through the same hook scripts: every skills/<name> registers as the skill
# oneloop:<name> with its description; every request's system parts are the OpenCode note (the
# question tool), the law's two parts as SessionStart hands them over and the loop reminder;
# and a tool call reaches the guards in Claude Code's shape, so an edit outside the task's
# scope, a debug artifact, a commit without the checklist and the out-of-scope file of a patch
# each get their pointer at the end of the tool's output, while an in-scope edit and a read of
# prose get none; 16.3.0: every skill is also the typed command /oneloop:<name>, which sends the
# typed words with the skill attached, and the scope guard reads the turn's text from the
# session's own messages: an edit in a turn that printed no scope line is pointed at, a turn
# that printed the scope line, the explanation and a fenced block is not, and only the last
# turn counts; 17.1.0: every agents/<name>.md is the subagent oneloop:<name>, read-only by its
# tools; OpenCode's events reach the notifier as Claude Code's (a run's end is Stop, a subagent's
# SubagentStop, a failed run StopFailure, a permission prompt or a question form Notification, a
# `subagent` call SubagentStart), titled for OpenCode, and an event it cannot read is logged while
# the watch goes on, and an event it did not ask for never reaches it; a session compacted through
# the compaction hook has the re-anchor in its law and another session's has not; and a shell call's workdir is where the commit guard judges it; 18.0.0: a shell call that writes a file through a redirect gets the shell guard's pointer. Needs node; without it the
# test says so and checks nothing.
# Run: bash tests/opencode.test.sh
# ONELOOP_OPENCODE_JS points the test at another copy of the entry, for a watched failure.
# shellcheck source-path=SCRIPTDIR
# shellcheck source=harness.sh
. "$(dirname "${BASH_SOURCE[0]}")/harness.sh"
ROOT=$(repo_root) || exit 1
ENTRY="${ONELOOP_OPENCODE_JS:-$ROOT/opencode/plugin.js}"
PROJECT="$WORK/project"
VERSION=$(jq -r .version "$ROOT/.claude-plugin/plugin.json")
TICK=$(printf '\140')
OTHER="$WORK/other"
LOG="$WORK/log/progress.log"
mkdir -p "$WORK/bin"
cat > "$WORK/bin/osascript" <<'SHIM'
#!/bin/bash
printf '%s\n' "$@" >> "$OSASCRIPT_ARGV"
SHIM
chmod +x "$WORK/bin/osascript"
export OSASCRIPT_ARGV="$WORK/osascript.argv"

# make_project: a git repo with a map and one task in flight, scoped to src/a.js.
make_project() {
  mkdir -p "$PROJECT/src" "$PROJECT/.oneloop-todos"
  printf '# project\n\n## Key directories\n\n- %ssrc/%s: the code.\n- %s.oneloop-todos/%s: the checklist.\n' "$TICK" "$TICK" "$TICK" "$TICK" > "$PROJECT/CLAUDE.md"
  printf '.oneloop-todos/\n' > "$PROJECT/.gitignore"
  printf '%s\n' '- [~] Add a (scope: src/a.js)' > "$PROJECT/.oneloop-todos/TODO.md"
  printf 'export const a = 1\n' > "$PROJECT/src/a.js"
  git -C "$PROJECT" init -q && git -C "$PROJECT" add -A && git -C "$PROJECT" -c user.name=t -c user.email=t@t commit -qm init
  mkdir -p "$OTHER/.oneloop-todos" && git -C "$OTHER" init -q
  printf '%s\n' '- [ ] Parked (scope: b.js)' > "$OTHER/.oneloop-todos/TODO.md"
}

# write_script: the OpenCode tool calls the driver runs, in order, in one session, then the events
# it sends, with the sessions they name.
write_script() {
  jq -n --arg other "$OTHER" --arg shown "$(printf 'scope: src/a.js\nThe problem: a is wrong. The effect: a is right. The risks: none.\n%s\na <- 6\n%s' "$TICK$TICK$TICK" "$TICK$TICK$TICK")" '[
    {tool: "edit", input: {path: "src/b.js", oldString: "x", newString: "y"}},
    {tool: "write", input: {path: "src/a.js", content: "export const a = 2\ndebugger;\n"}},
    {tool: "shell", input: {command: "git commit -m \"add a\""}},
    {tool: "patch", input: {patchText: "*** Begin Patch\n*** Update File: src/a.js\n@@\n-export const a = 1\n+export const a = 3\n*** Add File: src/c.js\n+export const c = 1\n*** End Patch"}},
    {tool: "edit", input: {path: "src/a.js", oldString: "1", newString: "4"}},
    {tool: "read", input: {path: "CLAUDE.md"}},
    {tool: "edit", input: {path: "src/a.js", oldString: "4", newString: "5"},
      messages: [{type: "user", text: "add a"}, {type: "assistant", content: [{type: "text", text: "Editing it now."}]}]},
    {tool: "edit", input: {path: "src/a.js", oldString: "5", newString: "6"},
      messages: [{type: "user", text: "add a"}, {type: "assistant", content: [{type: "text", text: $shown}, {type: "tool", name: "edit"}]}]},
    {tool: "edit", input: {path: "src/a.js", oldString: "6", newString: "7"},
      messages: [{type: "user", text: "add a"}, {type: "assistant", content: [{type: "text", text: $shown}]},
        {type: "user", text: "and once more"}, {type: "assistant", content: [{type: "text", text: "Editing again."}]}]},
    {tool: "subagent", input: {agent: "oneloop:er-reader", description: "find the map", prompt: "Where is the map?"}},
    {tool: "shell", input: {command: "git commit -m \"add b\"", workdir: $other}},
    {tool: "shell", input: {command: "echo 8 > src/a.js"}}
  ] | {calls: ., compactedSession: "ses_root",
    sessions: {
      ses_root: {messages: [{type: "user", text: "add a"}, {type: "assistant", content: [{type: "text", text: "## Done\nShipped the fix.\nMore."}]}]},
      ses_child: {parentID: "ses_root", agent: "oneloop:er-reader", messages: [{type: "assistant", content: [{type: "text", text: "The map is CLAUDE.md:1."}]}]}
    },
    events: [
      {type: "session.execution.succeeded", data: {sessionID: "ses_root"}},
      {type: "session.execution.succeeded", data: {sessionID: "ses_child"}},
      {type: "session.execution.failed", data: {sessionID: "ses_root", error: {type: "provider_error", message: "overloaded"}}},
      {type: "permission.asked", data: {id: "per_1", sessionID: "ses_root", action: "shell", resources: ["rm -rf build"]}},
      {type: "permission.asked", data: {id: "per_2", sessionID: "ses_root"}},
      {type: "form.created", data: {form: {id: "frm_1", sessionID: "ses_root", title: "Pick a layer", fields: []}}},
      {type: "session.idle", data: {sessionID: "ses_root"}}
    ]}' > "$WORK/script.json"
}

run_driver() {
  PATH="$WORK/bin:$PATH" TMPDIR="$WORK/state" CLAUDE_CONFIG_DIR="$WORK/log" node "$ROOT/tests/opencode-driver.mjs" "$ENTRY" "$PROJECT" "$WORK/script.json"
}

test_every_skill_is_registered() {
  folders=$(for dir in "$ROOT"/skills/*/; do name=${dir%/}; printf 'oneloop:%s\n' "${name##*/}"; done)
  assert_eq "each skills/<name> is the skill oneloop:<name>" "$folders" "$(printf '%s' "$OUT" | jq -r '.skills[].id' | sort)"
  assert_eq "and named so" "$folders" "$(printf '%s' "$OUT" | jq -r '.skills[].name' | sort)"
  assert_eq "every skill carries its description" true "$(printf '%s' "$OUT" | jq '[.skills[].hasDescription] | all')"
}

test_every_request_carries_the_law() {
  assert_eq "four system parts" 4 "$(printf '%s' "$OUT" | jq '.system | length')"
  assert_contains "the OpenCode note maps AskUserQuestion" "the \`question\` tool" "$(printf '%s' "$OUT" | jq -r '.system[0]')"
  assert_contains "and sends the helper through the subagent tool" "the helper \`oneloop:er-reader\` is the subagent of that name, sent through the \`subagent\` tool" "$(printf '%s' "$OUT" | jq -r '.system[0]')"
  assert_contains "and names AGENTS.md as the map without a CLAUDE.md" "the project's map is its CLAUDE.md, else its AGENTS.md" "$(printf '%s' "$OUT" | jq -r '.system[0]')"
  assert_contains "then the law's part 1" "oneloop $VERSION, the engineering law, always on, part 1 of 2" "$(printf '%s' "$OUT" | jq -r '.system[1]')"
  assert_contains "then its part 2" "oneloop $VERSION, the engineering law, always on, part 2 of 2" "$(printf '%s' "$OUT" | jq -r '.system[2]')"
  assert_contains "then the loop reminder" "one loop · auto-pilot" "$(printf '%s' "$OUT" | jq -r '.system[3]')"
}

test_the_guards_point() {
  assert_contains "an edit outside the scope is pointed at" "src/b.js is outside the scope of the task in flight" "$(printf '%s' "$OUT" | jq -r '.outputs[0]')"
  assert_contains "the first code file brings the code rules" "the code rules, part of the engineering law" "$(printf '%s' "$OUT" | jq -r '.outputs[0]')"
  assert_contains "a debug artifact is pointed at" "clean.debug-artifact" "$(printf '%s' "$OUT" | jq -r '.outputs[1]')"
  assert_contains "a commit with a task in flight is pointed at" "this commit happens with a task still in flight in .oneloop-todos/TODO.md" "$(printf '%s' "$OUT" | jq -r '.outputs[2]')"
  assert_contains "a patch's out-of-scope file is pointed at" "src/c.js is outside the scope" "$(printf '%s' "$OUT" | jq -r '.outputs[3]')"
  assert_missing "its in-scope file is not" "src/a.js is outside the scope" "$(printf '%s' "$OUT" | jq -r '.outputs[3]')"
  assert_eq "an in-scope clean edit gets no pointer" "Edited." "$(printf '%s' "$OUT" | jq -r '.outputs[4]')"
  assert_eq "a read of prose gets none" "Edited." "$(printf '%s' "$OUT" | jq -r '.outputs[5]')"
}

test_every_skill_is_a_command() {
  folders=$(for dir in "$ROOT"/skills/*/; do name=${dir%/}; printf 'oneloop:%s\n' "${name##*/}"; done)
  assert_eq "each skill is the typed command /oneloop:<name>" "$folders" "$(printf '%s' "$OUT" | jq -r '.commands[].name' | sort)"
  assert_eq "every command carries its description" true "$(printf '%s' "$OUT" | jq '[.commands[].hasDescription] | all')"
  assert_eq "typing /oneloop:audit src/ sends the typed words" "/oneloop:audit src/" "$(printf '%s' "$OUT" | jq -r '.prompt.text')"
  assert_eq "with the skill attached" "oneloop:audit" "$(printf '%s' "$OUT" | jq -r '.prompt.skills[].id')"
}

test_the_scope_line_check() {
  assert_contains "a turn that printed no scope line is pointed at" "no scope line is visible in this turn" "$(printf '%s' "$OUT" | jq -r '.outputs[6]')"
  assert_eq "a turn that printed the scope line, the explanation and a fenced block is not" "Edited." "$(printf '%s' "$OUT" | jq -r '.outputs[7]')"
  assert_contains "only the last turn counts" "no scope line is visible in this turn" "$(printf '%s' "$OUT" | jq -r '.outputs[8]')"
}

# last_effect <action>: the effect of the last rule of the er-reader agent that matches the action
# on every resource, the rule OpenCode applies.
last_effect() {
  printf '%s' "$OUT" | jq -r --arg a "$1" '.agents[] | select(.id == "oneloop:er-reader") | [.permissions[] | select(.resource == "*" and (.action == $a or .action == "*"))] | last | .effect'
}

test_every_agent_is_a_subagent() {
  agents=$(for file in "$ROOT"/agents/*.md; do name=${file##*/}; printf 'oneloop:%s\n' "${name%.md}"; done)
  assert_eq "each agents/<name>.md is the agent oneloop:<name>" "$agents" "$(printf '%s' "$OUT" | jq -r '.agents[].id' | sort)"
  reader=$(printf '%s' "$OUT" | jq -c '.agents[] | select(.id == "oneloop:er-reader")')
  assert_eq "a subagent" subagent "$(printf '%s' "$reader" | jq -r .mode)"
  assert_eq "named so" "oneloop:er-reader" "$(printf '%s' "$reader" | jq -r .name)"
  assert_eq "with its description" true "$(printf '%s' "$reader" | jq '.description | length > 0')"
  assert_contains "its body as the system prompt" "You are the reader the engineering law allows" "$(printf '%s' "$reader" | jq -r .system)"
  assert_eq "its maxTurns as the step cap" 12 "$(printf '%s' "$reader" | jq -r .steps)"
  assert_eq "it may read" allow "$(last_effect read)"
  assert_eq "grep" allow "$(last_effect grep)"
  assert_eq "glob" allow "$(last_effect glob)"
  assert_eq "and run shell" allow "$(last_effect shell)"
  assert_eq "never edit" deny "$(last_effect edit)"
  assert_eq "nor fetch the web" deny "$(last_effect webfetch)"
  assert_eq "nor send its own subagents" deny "$(last_effect subagent)"
}

test_events_reach_the_notifier() {
  log=$(cat "$LOG")
  assert_contains "a run's end is Stop, its first prose line the body" "| stop | Shipped the fix." "$log"
  assert_contains "a subagent's end is SubagentStop" "| helper | stop | oneloop:er-reader | The map is CLAUDE.md:1." "$log"
  assert_contains "a failed run is StopFailure" "| error | provider_error | overloaded" "$log"
  assert_contains "a permission prompt is Notification" "| waiting | permission_prompt | shell rm -rf build" "$log"
  assert_contains "an event it cannot read is logged" "| notify | permission.asked | not read (" "$log"
  assert_contains "and the watch goes on: a question form is Notification" "| waiting | elicitation_dialog | Pick a layer" "$log"
  assert_missing "an event it did not ask for never reaches it" "session.idle" "$log"
  assert_contains "a subagent call is SubagentStart" "| helper | start | oneloop:er-reader | find the map" "$log"
  assert_eq "it adds nothing to the call's output" "Edited." "$(printf '%s' "$OUT" | jq -r '.outputs[9]')"
  assert_contains "the notification is titled for OpenCode" "OpenCode · project" "$(cat "$OSASCRIPT_ARGV")"
}

test_compaction_re_anchors() {
  assert_contains "a compacted session's law carries the re-anchor" "Context was compacted." "$(printf '%s' "$OUT" | jq -r '.systemAfterCompaction[2]')"
  assert_contains "still headed as part 2" "part 2 of 2" "$(printf '%s' "$OUT" | jq -r '.systemAfterCompaction[2]')"
  assert_missing "another session's does not" "Context was compacted." "$(printf '%s' "$OUT" | jq -r '.systemOfOtherSession[2]')"
  assert_missing "nor the first request's" "Context was compacted." "$(printf '%s' "$OUT" | jq -r '.system[2]')"
}

test_shell_workdir() {
  assert_contains "a shell call's workdir is where the commit guard judges it" ".oneloop-todos/ is not in .gitignore" "$(printf '%s' "$OUT" | jq -r '.outputs[10]')"
  assert_contains "a shell write gets the shell guard's pointer" "writes file content no guard sees (redirect src/a.js)" "$(printf '%s' "$OUT" | jq -r '.outputs[11]')"
}

if ! command -v node > /dev/null 2>&1; then
  printf 'node not found: the OpenCode entry is not checked\n'
  report
  exit
fi
make_project
write_script
OUT=$(run_driver)
test_every_skill_is_registered
test_every_request_carries_the_law
test_the_guards_point
test_every_skill_is_a_command
test_the_scope_line_check
test_every_agent_is_a_subagent
test_events_reach_the_notifier
test_compaction_re_anchors
test_shell_workdir
report
