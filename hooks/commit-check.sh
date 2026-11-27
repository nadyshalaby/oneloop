#!/bin/bash
# oneloop commit check.
# The law's checklist at the Commit step, judged by a machine: the checklist,
# `.oneloop-todos/TODO.md`, stays out of git, its folder in `.gitignore`, and a `git commit` is
# made with every task's line ticked, `(delivered: <datetime>)` written on it. Otherwise Claude
# is POINTED AT the fix beside the tool result, never prompted (14.0.0, the user's words:
# "nothing should block file edits … auto-pilot mode with self-control"; "hooks shall point and
# claude fixes raised problems"): nothing blocks the commit; Claude adds the ignore line or
# ticks the checklist, then commits, and the final reply says so. The repository is the one
# `git -C <dir>` names, else the session's cwd; a `-C` whose value is a shell variable cannot be
# read here and falls back to the cwd. Nothing to judge (another tool or event, a command with
# no commit in it, no repository, no checklist, unreadable input): exit 0 with no output.
set -u
umask 077

here=${BASH_SOURCE[0]%/*}
[ "$here" = "${BASH_SOURCE[0]}" ] && here=.
# shellcheck source=./hook-input.sh
. "$here/hook-input.sh"
# shellcheck source=./progress-log.sh
. "$here/progress-log.sh"

# has_commit <command>: the command runs git with a commit subcommand somewhere in it.
has_commit() { printf '%s' "$1" | grep -qE '(^|[^[:alnum:]_])git([^[:alnum:]_].*)?[[:space:]]commit([^[:alnum:]_]|$)'; }

# repo_dir <command> <cwd>: the directory a literal `git -C <dir>` names, else the cwd.
repo_dir() {
  named=$(printf '%s' "$1" | sed -n -E 's/.*git[[:space:]]+-C[[:space:]]+"?([^" ]+)"?.*/\1/p' | head -n 1)
  case "$named" in ''|*'$'*) printf '%s' "$2" ;; *) printf '%s' "$named" ;; esac
}

TODO=.oneloop-todos/TODO.md
IGNORE=.oneloop-todos/

# ignored <root>: yes when the repository's .gitignore keeps the checklist's folder out of git.
ignored() { grep -qE '^/?\.oneloop-todos/?$' "$1/.gitignore" 2>/dev/null; }

# in_flight <file>: yes when the checklist still carries a `- [~]` line.
in_flight() { grep -qE '^- \[~\]' "$1" 2>/dev/null; }

# emit_pointer <text>: the context Claude reads beside the tool result; no decision, so nothing blocks.
emit_pointer() {
  jq -cn --arg c "engineering law (the checklist): $1" \
    '{hookSpecificOutput:{hookEventName:"PreToolUse",additionalContext:$c}}'
}

read_hook_input || exit 0
[ "$(hook_field '.hook_event_name // empty')" = PreToolUse ] || exit 0
[ "$(hook_field '.tool_name // empty')" = Bash ] || exit 0
command=$(hook_field '.tool_input.command // empty')
has_commit "$command" || exit 0
cwd=$(hook_field '.cwd // empty')
root=$(git -C "$(repo_dir "$command" "$cwd")" rev-parse --show-toplevel 2>/dev/null) || exit 0
checklist="$root/$TODO"
[ -f "$checklist" ] || exit 0
if ! ignored "$root"; then
  append_log "${cwd##*/}" "guard | commit | fix | ${root##*/} | $IGNORE not in .gitignore"
  emit_pointer "$IGNORE is not in .gitignore, so this commit can carry $TODO into git history. Fix it now: add $IGNORE to .gitignore, then commit, and say so in the final reply."
  exit 0
fi
if in_flight "$checklist"; then
  append_log "${cwd##*/}" "guard | commit | fix | ${root##*/} | a task is still in flight"
  emit_pointer "this commit happens with a task still in flight in $TODO. Fix it now: tick its line with (delivered: <datetime>), then commit, and say so in the final reply."
  exit 0
fi
exit 0
