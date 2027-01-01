#!/bin/bash
# Shared by the scope check, the edit guard and the moments hook (which stops a command once, to
# say its rule in time): how a clear slip is stopped before anything is
# written, and the one thing that lifts a stop besides the fix, the user's own permission
# (20.0.0, the user's words: "they can't slip from its laws and rules unless i permitted that";
# asked how hard, they chose to block the clear ones and let their word skip a named rule for
# one task). The permission sits on the task's in-flight checklist line, `(waived: <rule>:
# "<the user's words>")`, and counts only when a message the user typed in this session holds
# those very words, and the words name the rule and say to skip it. So a model cannot write
# itself a yes, and the permission ends when the line is ticked.
# OpenCode runs the guards after the edit, so there a stop is handed over as a pointer.

WAIVER_VERBS='skip|allow|ignore|waive|permit|without|disable'

# jq: which transcript lines are the user's own: typed (a string, or text blocks with no tool
# result, not injected, not a compaction summary), or queued while a turn ran.
# shellcheck disable=SC2034 # law-exception: read by the scripts that source this file
JQ_HUMAN='
  def human: .type == "user" and ((.isMeta // false) | not) and ((.isCompactSummary // false) | not)
    and (((.message.content | type) == "string")
      or (((.message.content | type) == "array") and any(.message.content[]?; .type == "text")
          and (any(.message.content[]?; .type == "tool_result") | not)));
  def queued: .type == "attachment" and .attachment.type == "queued_command" and (.attachment.humanTurn // false);'

# fold: lower case, every run of white space one space, so a line break never hides a match.
fold() {
  tr '[:upper:]\n\r\t' '[:lower:]   ' | tr -s ' '
}

# user_words <transcript>: everything the user typed in the session, folded.
user_words() {
  grep -F -e '"type":"user"' -e '"type": "user"' -e '"queued_command"' "$1" 2>/dev/null | jq -rR "$JQ_HUMAN"'
    def words: if type == "string" then . else (map(select(.type == "text") | .text) | join(" ")) end;
    (fromjson? // empty) | try (if human then (.message.content | words)
      elif queued then (.attachment.prompt | words) else empty end) catch empty' 2>/dev/null | fold
}

# user_waived <checklist> <transcript> <rule>: yes when an in-flight line carries the user's
# permission for the rule and the user really typed it.
user_waived() {
  quoted=$(grep -E '^- \[~\] ' "$1" 2>/dev/null | grep -o -E "\\(waived: $3: \"[^\"]+\"\\)" | sed -E 's/^[^"]*"//; s/"\)$//' | fold)
  [ -n "$quoted" ] && [ -r "$2" ] || return 1
  spoken=$(printf '%s' "${3#*.}" | tr '-' ' ')
  printf '%s' "$quoted" | grep -q -F -e "$3" -e "$spoken" || return 1
  printf '%s' "$quoted" | grep -q -w -E "$WAIVER_VERBS" || return 1
  user_words "$2" | grep -q -F -- "${quoted% }"
}

# stop_call <text> <way past it>: refuses the tool call, and tells Claude why and how to go on.
stop_call() {
  if [ "${ONELOOP_CLIENT:-}" = OpenCode ]; then
    jq -cn --arg c "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",additionalContext:$c}}'
  else
    jq -cn --arg c "$1 $2" \
      '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$c}}'
  fi
}

# stop_edit <text>: refuses the edit and tells Claude why.
stop_edit() { stop_call "$1" "This edit is stopped, nothing was written: fix it, then send it again."; }
