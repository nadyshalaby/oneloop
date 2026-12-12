#!/bin/bash
# oneloop shell guard.
# The law's Edit step and its checklist, read at the shell before a command runs (18.0.0, the
# user's words: "please strict the rule of using oneloop in all claude tasks, verify hooks
# forceness ... it's unforgiven law"). File content changes only through Edit, Write or
# MultiEdit, which the scope, edit and risk guards see, and every task that changes a file runs
# under a `- [~]` line of the checklist. So Claude is POINTED AT the fix beside the tool result,
# never prompted, and nothing blocks (14.0.0):
#   a content write no guard sees (`sed -i`, `perl -i`, a `>` or `>>` redirect, `tee`) onto a
#   path that is not a scratch folder, /dev or the checklist's own folder: make it with the edit
#   tools;
#   a file change (those, or cp, mv, rm, mkdir, touch, ln, chmod, rsync, unzip, patch, dd,
#   git clone, mv, rm, apply or init, a package add, install or remove) while no `- [~]` line is
#   in flight in the project's .oneloop-todos/TODO.md: add the task line first.
# The project is the cwd's git repository, else the cwd: outside a repository the session's
# folder is the project. The command is flattened first: quoted text and heredoc bodies are made
# inert, so `echo "a > b"` and a jq filter are not writes. It reads patterns, so a write made
# from inside an interpreter (python -c, node -e) goes unseen. Nothing to judge (another tool
# or event, an empty command, unreadable input): exit 0 with no output.
set -u
set -f
umask 077

here=${BASH_SOURCE[0]%/*}
[ "$here" = "${BASH_SOURCE[0]}" ] && here=.
# shellcheck source=./hook-input.sh
. "$here/hook-input.sh"
# shellcheck source=./progress-log.sh
. "$here/progress-log.sh"
# shellcheck source=./path-kind.sh
. "$here/path-kind.sh"

TODO=.oneloop-todos/TODO.md
CHANGERS=" cp mv rm rmdir mkdir touch ln chmod rsync truncate unzip patch dd install "
GIT_CHANGERS=" clone mv rm apply init "
PACKAGE_TOOLS=" npm pnpm yarn bun brew pip pip3 "
PACKAGE_CHANGERS=" add install i remove uninstall rm un upgrade "

# flatten <command>: the command as the shell reads it, one line per command line, with every
# quoted character that could act as an operator turned into `_`, the quote marks dropped, an
# escaped character turned into `_`, and every heredoc body left out.
flatten() {
  printf '%s\n' "$1" | awk '
    function heredoc_word(rest) {
      sub(/^-/, "", rest); sub(/^[ \t]*/, "", rest); gsub(/["\047]/, "", rest)
      if (match(rest, /^[A-Za-z0-9_]+/)) return substr(rest, 1, RLENGTH)
      return ""
    }
    function quoted(c) {
      if (index("<>;&|() \t", c)) return "_"
      return c
    }
    function plain(line, i, c) {
      if (c == "<" && substr(line, i + 1, 1) == "<" && substr(line, i + 2, 1) != "<") pending = heredoc_word(substr(line, i + 2))
      return c
    }
    function flat(line,   out, i, c) {
      out = ""; q = ""
      for (i = 1; i <= length(line); i++) {
        c = substr(line, i, 1)
        if (q == "\"" && c == "\\") { i++; out = out "_"; continue }
        if (q != "" && c == q) { q = ""; continue }
        if (q != "") { out = out quoted(c); continue }
        if (c == "\047" || c == "\"") { q = c; continue }
        if (c == "\\") { i++; out = out "_"; continue }
        out = out plain(line, i, c)
      }
      return out
    }
    delim != "" { t = $0; sub(/^\t+/, "", t); if (t == delim) delim = ""; next }
    { pending = ""; print flat($0); if (pending != "") delim = pending }'
}

# write_exempt <path>: yes when a write there needs no guard: the checklist's own folder, /dev,
# a path written from $TMPDIR, or a scratch folder outside the project (path-kind.sh).
write_exempt() {
  case "$1" in
    */.oneloop-todos/*|.oneloop-todos/*|.oneloop-todos|/dev/*|\$TMPDIR*|\$\{TMPDIR\}*) return 0 ;;
    "$root"/*|"$cwd"/*) return 1 ;;
    /*) scratch_path "$1" ;;
    *) return 1 ;;
  esac
}

# redirect_targets <flat command>: every file a `>` or `>>` redirect writes, one per line; a
# redirect onto another descriptor (`2>&1`, `>&2`) names none.
redirect_targets() {
  printf '%s\n' "$1" | grep -oE '>>?[[:space:]]*[^[:space:];&|()<>]*' | sed -E 's/^>>?[[:space:]]*//' | grep .
}

# segments <flat command>: one simple command per line, split at ; & | ( ) and line ends.
segments() {
  printf '%s\n' "$1" | tr ';&|()' '\n' | sed -E 's/^[[:space:]]+//' | grep .
}

# words <segment>: the segment's words with the leading sudo, env, VAR=value, command, time,
# nohup, exec and xargs (and xargs' options) left out.
words() {
  printf '%s\n' "$1" | awk '{
    i = 1
    while (i <= NF && ($i ~ /^(sudo|env|command|time|nohup|exec|xargs)$/ || $i ~ /^[A-Za-z_][A-Za-z0-9_]*=/ || (skipping && $i ~ /^-/))) {
      if ($i == "xargs") skipping = 1
      i++
    }
    line = ""
    for (; i <= NF; i++) line = line (line == "" ? "" : " ") $i
    print line
  }'
}

# args_unsafe <words>: yes when one of the words after the first (options left out) is a path
# that is not a scratch one, or when there are none to judge.
args_unsafe() {
  seen=""
  for word in $1; do
    case "$word" in -*) continue ;; esac
    seen=yes
    write_exempt "$word" || return 0
  done
  [ -z "$seen" ]
}

# content_writes <flat command>: one line per content write no guard sees, `kind target`.
content_writes() {
  redirect_targets "$1" | while IFS= read -r target; do
    write_exempt "$target" || printf 'redirect %s\n' "$target"
  done
  segments "$1" | while IFS= read -r segment; do
    line=$(words "$segment")
    read -r first rest <<< "$line"
    [ -n "${first:-}" ] || continue
    in_place "$first" "$line" && printf '%s -i %s\n' "$first" "${line##* }"
    [ "$first" = tee ] && args_unsafe "${rest:-}" && printf 'tee %s\n' "$rest"
  done
}

# in_place <tool> <words>: yes when the words run sed or perl in place onto a path that is not a
# scratch one (the last word is the file).
in_place() {
  case "$1" in
    sed) pattern='^(-[A-Za-z]*i|--in-place)' ;;
    perl) pattern='^-[a-z]*i' ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$2" | tr ' ' '\n' | grep -qE "$pattern" || return 1
  ! write_exempt "${2##* }"
}

# file_changes <flat command>: one line per simple command that changes files, its first words.
file_changes() {
  segments "$1" | while IFS= read -r segment; do
    read -r first second rest <<< "$(words "$segment")"
    [ -n "${first:-}" ] || continue
    changer "$first" "${second:-}" "${rest:-}" && printf '%s %s\n' "$first" "${second:-}"
  done
}

# changer <command> <next word> <the rest>: yes when the command changes files outside the
# scratch folders.
changer() {
  case "$CHANGERS" in *" $1 "*) args_unsafe "$2 $3"; return ;; esac
  case "$1" in
    git) case "$GIT_CHANGERS" in *" ${2:-none} "*) return 0 ;; esac ;;
    *) case "$PACKAGE_TOOLS" in *" $1 "*) case "$PACKAGE_CHANGERS" in *" ${2:-none} "*) return 0 ;; esac ;; esac ;;
  esac
  return 1
}

# in_flight <root>: yes when the project's checklist carries a `- [~]` line.
in_flight() { grep -qE '^- \[~\]' "$1/$TODO" 2>/dev/null; }

# emit_pointer <text>: the context Claude reads beside the tool result; no decision, so nothing blocks.
emit_pointer() {
  jq -cn --arg c "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",additionalContext:$c}}'
}

read_hook_input || exit 0
[ "$(hook_field '.hook_event_name // empty')" = PreToolUse ] || exit 0
[ "$(hook_field '.tool_name // empty')" = Bash ] || exit 0
command=$(hook_field '.tool_input.command // empty')
[ -n "$command" ] || exit 0
cwd=$(hook_field '.cwd // empty')
[ -n "$cwd" ] || exit 0
root=$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null) || root=$cwd
flat=$(flatten "$command")
writes=$(content_writes "$flat" | paste -s -d , - | sed 's/,/, /g')
changes=$(file_changes "$flat" | paste -s -d , - | sed 's/,/, /g')
[ -n "$writes$changes" ] || exit 0
text=""
if [ -n "$writes" ]; then
  text="engineering law (the Edit step): this shell command writes file content no guard sees ($writes). Fix it now: make file content changes with Edit, Write or MultiEdit, never through the shell; if this command already changed a project file, re-read that file against the scope and the code rules, then go on; nothing blocks this command."
  append_log "${cwd##*/}" "guard | shell | fix | $writes | content write through the shell"
fi
if ! in_flight "$root"; then
  text="${text:+$text }engineering law (the checklist): this shell command changes files (${writes:-$changes}) while no task is in flight in $root/$TODO. Fix it now: add \`- [~] <task> (scope: <files>) (asked: <datetime> — <context>)\` for this work, then go on; nothing blocks this command."
  append_log "${cwd##*/}" "guard | shell | fix | ${writes:-$changes} | no task in flight"
fi
[ -n "$text" ] || exit 0
emit_pointer "$text"
exit 0
