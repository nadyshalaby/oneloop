#!/bin/bash
# oneloop moments.
# The law is handed over at the start of a session, hours before some of its rules apply. So
# each rule that belongs to a moment (a push, a live change, a test run, a delete, the browser)
# is said again as that moment comes: when a Bash command matches the moment's `when` in
# settings/moments.json, Claude gets its `say`, once per session and once more after a
# compaction. The user's words (23.0.0): "enhance the harness of the plugin in away it recognize
# all laws and rules when they need to be applied". Claude reads a hook's context only beside
# the command's RESULT, so a fresh session pushed first and read the push rules after. 23.1.0,
# the user's choice ("Stop the first one, once"): a moment whose `stop` is true (a push, a live
# change, a delete) stops its first command, nothing runs, and the same command sent again goes
# through. It stops only when it could save that it did, so a folder it can't write to never
# stops a command twice. OpenCode runs the hooks after the command, so there it only says the
# rule. The command is flattened first, so a quoted "git push" is no push. Another tool or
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
# shellcheck source=./stop-edit.sh
. "$here/stop-edit.sh"

ROOT="${ONELOOP_HOME:-$(cd -P "$here/.." && pwd)}"
MOMENTS="$ROOT/settings/moments.json"

# new_moments <flat command> <session>: one line per moment the command matches that the session
# has not had, `stop <rule>` or `say <rule>`; each is marked as said.
new_moments() {
  jq -r '.[] | [.name, .when, (if .stop then "stop" else "say" end), .say] | join("\u001f")' "$MOMENTS" 2>/dev/null \
    | while IFS=$(printf '\037') read -r name when how say; do
      was_said "$2" "moment-$name" && continue
      printf '%s\n' "$1" | grep -qE -- "$when" || continue
      mark_said "$2" "moment-$name" 2>/dev/null
      was_said "$2" "moment-$name" || how=say
      append_log "${cwd##*/}" "moment | $name | $how"
      printf '%s engineering law, the rule for this moment: %s\n' "$how" "$say"
    done
}

read_hook_input || exit 0
[ "$(hook_field '.hook_event_name // empty')" = PreToolUse ] || exit 0
[ "$(hook_field '.tool_name // empty')" = Bash ] || exit 0
command=$(hook_field '.tool_input.command // empty')
[ -n "$command" ] || exit 0
cwd=$(hook_field '.cwd // empty')
found=$(new_moments "$(flatten "$command")" "$(hook_field '.session_id // empty')")
[ -n "$found" ] || exit 0
text=$(printf '%s\n' "$found" | sed -E 's/^(stop|say) //')
case "$found" in
  'stop '* | *"
stop "*)
    stop_call "$text" "This command is stopped once in a session so the rule comes in time; nothing ran. Do what it asks, then send the command again: it goes through." ;;
  *) jq -cn --arg c "$text" '{hookSpecificOutput: {hookEventName: "PreToolUse", additionalContext: $c}}' ;;
esac
exit 0
