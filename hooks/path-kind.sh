#!/bin/bash
# Used by the code-rules hook, the edit guard, the risk-zone guard, the scope check and the
# shell guard: the path as the project knows it, what kind of file it names, by the law's own
# definitions (the code rules, production code) and the law scout's globs (9.5), where the
# project's map is, and which folders are scratch, outside any project.
# File-name globs look at the name alone and directory globs at the path, so a directory
# that happens to be called `x.test.y` does not turn everything under it into a test file.

# path_kind <path>: prose, generated, test or code.
path_kind() {
  name=${1##*/}
  case "$name" in
    *.md|*.mdx|*.markdown|*.txt|*.rst|*.adoc|*.log|*.csv|*.svg|LICENSE*) printf prose; return ;;
    *.generated.*|*.min.js|*.min.css|*.lock|package-lock.json|*.snap) printf generated; return ;;
  esac
  case "$1" in
    */docs/*|docs/*) printf prose; return ;;
    */node_modules/*|node_modules/*|*/dist/*|dist/*|*/build/*|build/*|*/vendor/*|vendor/*|*/migrations/*|migrations/*|*/generated/*|generated/*) printf generated; return ;;
    */tests/*|tests/*|*/test/*|test/*|*/spec/*|spec/*|*/__tests__/*|__tests__/*) printf test; return ;;
  esac
  case "$name" in
    *.test.*|*.spec.*|*_test.*|*_spec.*|test_*) printf test ;;
    *) printf code ;;
  esac
}

# relative_path <path> <cwd>: the path as the project knows it, so the role, test, language and
# folder globs see the name a diff would show: relative to the git root, else to the session's
# cwd, else the file name alone. Directories are resolved physically from the nearest one that
# exists (a new file's folder may not yet, and its name is judged too), so a symlinked temp dir
# matches, and a result that still climbs with `..` falls back to the name alone, so nothing
# lands outside.
relative_path() {
  dir=${1%/*}
  [ "$dir" = "$1" ] && dir=.
  near=$dir
  while [ ! -d "$near" ]; do case "$near" in */*) near=${near%/*} ;; *) near=.; break ;; esac; done
  rest=${dir#"$near"}
  physical="$(cd "$near" 2>/dev/null && pwd -P)${rest:+/${rest#/}}/${1##*/}"
  top=$(git -C "$near" rev-parse --show-toplevel 2>/dev/null)
  if [ -n "$top" ] && [ "${physical#"$top"/}" != "$physical" ]; then known=${physical#"$top"/}
  elif [ -n "$2" ] && [ "${1#"$2"/}" != "$1" ]; then known=${1#"$2"/}
  else known=${1##*/}
  fi
  case "/$known/" in */../*) known=${1##*/} ;; esac
  printf '%s' "$known"
}

# scratch_path <absolute path>: yes when the path sits in a scratch folder kept outside any
# project: /tmp, /var/folders and $TMPDIR (ONELOOP_SCRATCH, a colon-separated list, replaces
# those), or Claude Code's own session store and plans under its config folder. A project that
# lives in one is still a project: a caller judges a path under the project root before asking.
scratch_path() {
  cfg="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
  case "$1" in "$cfg"/projects/*|"$cfg"/plans/*) return 0 ;; esac
  printf '%s\n' "${ONELOOP_SCRATCH:-/tmp:/private/tmp:/var/folders:/private/var/folders:${TMPDIR:-/tmp}}" | tr ':' '\n' \
    | awk -v p="$1" '{ sub(/\/+$/, "") } length($0) && index(p, $0 "/") == 1 { found = 1 } END { exit !found }'
}

# map_file <dir>: the project map in <dir>: its CLAUDE.md, else its AGENTS.md, the name OpenCode
# reads (it falls back to CLAUDE.md only where no AGENTS.md exists); fails when neither is there.
map_file() {
  for name in CLAUDE.md AGENTS.md; do
    [ -f "$1/$name" ] && { printf '%s' "$1/$name"; return 0; }
  done
  return 1
}
