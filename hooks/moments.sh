#!/bin/bash
# oneloop moments.
# The law is handed over at the start of a session, hours before some of its rules apply. So
# each rule that belongs to a moment (a push, a live change, a test run, a delete, the browser)
# is said again as that moment comes: before a Bash command that matches the moment's `when` in
# settings/moments.json, Claude gets its `say` beside the tool result, once per session and once
# more after a compaction. The user's words (23.0.0): "enhance the harness of the plugin in away
# it recognize all laws and rules when they need to be applied". It judges nothing and blocks
# nothing. The command is flattened first, so a quoted "git push" is no push. Another tool or
# event, no match, a moment already said, unreadable input or settings: exit 0 with no output.
set -u
umask 077

here=${BASH_SOURCE[0]%/*}
[ "$here" = "${BASH_SOURCE[0]}" ] && here=.
# shellcheck source=./hook-input.sh
. "$here/hook-input.sh"
# shellcheck source=./progress-log.sh
. "$here/progress-log.sh"
# shellcheck source=./shell-words.sh
. "$here/shell-words.sh"
# shellcheck source=./once-per-session.sh
. "$here/once-per-session.sh"

ROOT="${ONELOOP_HOME:-$(cd -P "$here/.." && pwd)}"
MOMENTS="$ROOT/settings/moments.json"

# new_moments <flat command> <session>: the `say` of each moment the command matches that the
# session has not had, one per line; each is marked as said.
new_moments() {
  jq -r '.[] | [.name, .when, .say] | join("\u001f")' "$MOMENTS" 2>/dev/null | while IFS=$(printf '\037') read -r name when say; do
    was_said "$2" "moment-$name" && continue
    printf '%s\n' "$1" | grep -qE -- "$when" || continue
    mark_said "$2" "moment-$name"
    append_log "${cwd##*/}" "moment | $name"
    printf '%s\n' "$say"
  done
}

read_hook_input || exit 0
[ "$(hook_field '.hook_event_name // empty')" = PreToolUse ] || exit 0
[ "$(hook_field '.tool_name // empty')" = Bash ] || exit 0
command=$(hook_field '.tool_input.command // empty')
[ -n "$command" ] || exit 0
cwd=$(hook_field '.cwd // empty')
text=$(new_moments "$(flatten "$command")" "$(hook_field '.session_id // empty')")
[ -n "$text" ] || exit 0
printf '%s\n' "$text" | sed 's/^/engineering law, the rule for this moment: /' \
  | jq -Rs '{hookSpecificOutput: {hookEventName: "PreToolUse", additionalContext: .}}'
exit 0
