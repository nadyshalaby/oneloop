#!/bin/bash
# Used by the shell guard and the moments hook: a Bash command as the shell reads it, so text
# inside quotes or a heredoc is never taken for a command.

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

# expand <flat command>: the same text with each `$NAME` and `${NAME}` the command itself set to
# an absolute path (`S=/tmp/x; echo hi > $S/a`) written out, in the order it runs. A name set to
# anything else, or set outside the command, stays as it is written.
expand() {
  printf '%s\n' "$1" | awk '
    function written_out(text,   out, token, name) {
      out = ""
      while (match(text, /\$(\{[A-Za-z_][A-Za-z0-9_]*\}|[A-Za-z_][A-Za-z0-9_]*)/)) {
        token = substr(text, RSTART, RLENGTH); name = token; gsub(/[^A-Za-z0-9_]/, "", name)
        out = out substr(text, 1, RSTART - 1) ((name in path) ? path[name] : token)
        text = substr(text, RSTART + RLENGTH)
      }
      return out text
    }
    function piece(text,   name, value) {
      text = written_out(text)
      if (match(text, /^[A-Za-z_][A-Za-z0-9_]*=/)) {
        name = substr(text, 1, RLENGTH - 1); value = substr(text, RLENGTH + 1)
        if (value ~ /^\/[^$`]*$/) path[name] = value
        else delete path[name]
      }
      return text
    }
    {
      line = $0; out = ""
      while (match(line, /[ \t;&|()<>]+/)) {
        gap = substr(line, RSTART, RLENGTH); rest = substr(line, RSTART + RLENGTH)
        out = out piece(substr(line, 1, RSTART - 1)) gap
        line = rest
      }
      print out piece(line)
    }'
}
