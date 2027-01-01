# oneloop

The map for this repository: the checks, where things live, where to start. Read it first.

## The checks

- lint: `shellcheck -x -P SCRIPTDIR -S style tools/*.sh hooks/*.sh hooks/tests/*.sh tests/*.sh`
- typecheck: none
- test: `find . -name '*.test.sh' -not -path './.git/*' | while read -r t; do bash "$t" | tail -n 1; done`
- ui_check: none

## Key directories

- `.claude-plugin/`: `plugin.json` (the plugin and its version), `marketplace.json` (this repository as its own marketplace) and `icon.png` (the listing icon).
- `law/`: the two always-on files, the core law and the code rules; both size-capped by `tests/short-law.test.sh`.
- `skills/`: one folder per command (`start`, `brainstorm`, `audit`, `triage`, `design-spec`, `release-notes`, `explain`, `update-rules`, `status-report`, `browser`, `human-message`, `user-journeys`, `diagrams`), typed as `/oneloop:<name>`; the browser skill's scripts are in `skills/browser/scripts/`, the journeys skill's page, guides and scripts in `skills/user-journeys/`, and the diagrams skill's guides, examples and scripts in `skills/diagrams/` (a changed colour, size or control changes `references/look.md` or `references/explorer.md` with it).
- `agents/`: the one helper, the read-only reader, `oneloop:er-reader`.
- `hooks/`: `hooks.json` (the wiring), the hook scripts, their shared helpers (`hook-input.sh`, `progress-log.sh`, `path-kind.sh`, `stop-edit.sh`, `shell-words.sh`, `once-per-session.sh`) and `hooks/tests/`.
- `opencode/`: `plugin.js`, the OpenCode 2.x entry that `package.json` exports for `opencode plugin add`: it hands OpenCode the law, the skills, the helper agent (`register-agents.js`), the guards' pointers and the notifier's events (`watch-events.js`) through the same hook scripts (`run-hook.js`).
- `settings/`: `loop.json`, the loop's defaults, and `moments.json`, the rules said again as their moment comes.
- `tools/`: `setup.sh`, the last install step on every machine (the status line through `setup-statusline.sh`, the oneloop block in the global `CLAUDE.md`, the competing plugins off), what a plugin cannot do from its own files (kept out of `bin/`, which claude.ai refuses in a plugin).
- `references/`: the numbered pages the law cites, one file each, grouped by number.
- `tests/`: the repository's own tests and their fixtures (`tests/fixtures/`).
- `.oneloop-todos/`: this repository's own checklist, `TODO.md` and `TODO.archive.md`, hidden at the project root and kept out of git by `.gitignore`.

## Entry points

- `law/engineering-law.md`: the loop, the guards, the map rule, the helpers rule; handed to every session as it starts.
- `law/engineering-code.md`: the caps, the bans, the principles; handed to a session with its first code file.
- `hooks/hooks.json`: which script runs on which event, every path under the plugin root.
- `hooks/session-start.sh`: carries the law into the session in two parts (Claude Code keeps only a preview of a hook context over 10,000 characters), the re-anchor after a compaction or a resume, and a line when `tools/setup.sh --check` finds the machine's setup incomplete.
- `hooks/code-rules.sh`: carries the code rules in with the first code file read or edited.
- `hooks/risk-zone.sh`: the first edit to a risk-zone file is pointed at: say what changes in 5 lines, ask first only what you judge critical.
- `hooks/scope-check.sh`: an edit outside the scope of the `- [~]` lines in `.oneloop-todos/TODO.md`, or while none is in flight, or before the scope line and the explanation are visible in the turn, is pointed at, in any folder (no repository: the session's folder is the project): fix the task line or print what is missing, and go on.
- `hooks/commit-check.sh`: a `git commit` with `.oneloop-todos/` missing from `.gitignore` or a task still in flight is pointed at: add the line or write the delivered time, then commit. Its neighbour on every shell command, `hooks/shell-write-check.sh`, points at one that writes file content (a redirect, `tee`, `sed -i`, `perl -i`) or changes files with no task in flight: make the change with Edit or Write, or add the task line. The third, `hooks/moments.sh`, says a rule from `settings/moments.json` at the command it belongs to, once per session; a push, a live change and a delete are stopped that one time.
- `hooks/edit-guard.sh`: an edit that adds a code-rule break (a ban, a name, a file kind, a cap, a new unlisted top-level folder) is pointed at with rule, line and fix; the line is fixed in the next edit, a technical exception stays on it as `law-exception:`.
- `CHANGELOG.md`: one entry per version, newest first; the version is the top entry's, and the manifests carry the same one.

## Conventions

- Bash as macOS ships it (3.2): `set -u`, no arrays, no `[[`-only features; every hook exits 0 and never blocks on its own bug.
- A checklist line carries `(asked: <datetime> — <context>)` at Scope and `(delivered: <datetime>)` at Commit; the checklist stays out of git; a group moves to `TODO.archive.md` the moment its last line is ticked.
- A test file ends with `N passed, M failed`, and its header names the override that points it at another copy; code first: a rule change runs the suite and updates what it breaks, and only a hook change gets a new test file.
- A rule lives on the cheapest layer that binds: the core, the code rules, a command's skill, a reference page.
- Rule changes ship through `/oneloop:update-rules`: worktree, tests, changelog and version, push, `claude plugin update` or `opencode plugin update`, fresh-session check.
- Commits: explicit paths, one-line message, no attribution trailer.

risk_regex: \.claude-plugin/|settings/|tools/|hooks/[^/]*\.(sh|json)$
