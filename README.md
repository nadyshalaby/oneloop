# oneloop

The engineering law and working method for Claude Code (and OpenCode), as a plugin. Every task
runs one fast loop, scope, edit, check, commit, and it's code first: the working code comes
first and a real run proves it. Tests only come after, and only when you ask for one or the code
touches money, auth or data loss.

## Features

- **One loop for everything.** A typo and a new module run the same four steps. No modes, no
  tiers.
- **A short always-on law.** It's handed to every session as it starts. The code rules join it
  with the first code file the session touches.
- **Guards that point, never block.** Hooks point at risky paths, out-of-scope edits and
  code-rule breaks, and Claude fixes them as it goes.
- **A hidden task checklist.** Every task is one line in `.oneloop-todos/TODO.md`, kept out of
  git.
- **A human voice.** Every word reads as you typed it yourself, in chat and in messages it drafts
  for other people.
- **A real-Chrome browser skill** for smoke tests and anything that needs a browser, with your
  logins kept between sessions.
- **A user journeys page** anyone can follow: it walks the real app and tells every path as a
  story with screenshots, problems, risks and recommendations. Screens that aren't built yet are
  drawn as sketches, marked as such.
- **A status line** with folder, branch, model, context and plan usage.

## Requirements

- Claude Code 2.1 or later, or OpenCode 2.x
- bash 3.2 or later, `jq`, `git`
- For the browser skill: macOS, Google Chrome and Node.js
- For the user journeys skill: the same, or Node.js and Playwright on any other system. It names its
  tools for Claude Code, OpenCode, Codex, Gemini CLI and Copilot CLI in
  `skills/user-journeys/references/tools.md`

## Installation

### Claude Code

```
claude plugin marketplace add nadyshalaby/oneloop
claude plugin install oneloop@oneloop
bash "$(jq -r '.plugins["oneloop@oneloop"][0].installPath' ~/.claude/plugins/installed_plugins.json)/tools/setup.sh"
```

The third line is part of the install, on every machine. It does the three things a plugin
can't do from its own files: it sets the status line, writes a short oneloop block at the top
of `~/.claude/CLAUDE.md` saying every task runs the loop and the law beats any line that
conflicts with it, and disables plugins that compete with oneloop's own tools (the list is
`competing_plugins` in `settings/loop.json`). It backs files up to `~/.claude/backups/oneloop/`
first and is safe to run again; `--check` says what's missing, `--remove` takes the block and
the status line out. Until it has run, every session start says what's missing.

New sessions load the plugin. A running session picks it up on `/reload-plugins` or a restart.

```
claude plugin update oneloop@oneloop      # newest version from GitHub
claude plugin uninstall oneloop@oneloop   # run tools/setup.sh --remove first
```

### OpenCode

```
opencode plugin add git+https://github.com/nadyshalaby/oneloop.git
opencode plugin update git+https://github.com/nadyshalaby/oneloop.git
opencode plugin remove git+https://github.com/nadyshalaby/oneloop.git
```

The same law, guards, skills and helper run in OpenCode through the same hook scripts. The
status line is Claude Code only.

## Usage

Just ask for what you want. A plain request runs the loop:

1. **Scope.** Read the project's `CLAUDE.md`, find the files, print a `scope:` line, a short note
   and a plain explanation of the change.
2. **Edit.** The smallest diff that does it, reusing what's already there.
3. **Check.** Lint, typecheck, tests and the UI check from the project's `CLAUDE.md`, then one
   real run of what changed, with its output pasted as proof.
4. **Commit.** The changed files staged by name, one commit with a one-line message.

Say "deploy" and it runs the checks, deploys, then checks the live version.

### Commands

| Command | What it does |
|---|---|
| `/oneloop:start [task]` | starts or resumes a task as a checklist of the loop's steps |
| `/oneloop:brainstorm <idea>` | talks an idea through until it's a task |
| `/oneloop:audit [directory]` | audits a whole codebase against the law |
| `/oneloop:triage <findings>` | sorts review findings into accept, push back, defer or restate |
| `/oneloop:design-spec` | writes, extracts or refreshes the project's design spec |
| `/oneloop:release-notes` | prints the release notes of the task in flight |
| `/oneloop:status-report` | where things stand: doing, done (shipped, pushed or local), todo |
| `/oneloop:update-rules` | changes these rules and ships the change |

These skills also trigger on their own:

| Skill | When |
|---|---|
| `oneloop:explain` | you ask how code works, and on every change at the Scope step |
| `oneloop:browser` | a page smoke test, a browser task, research behind a login |
| `oneloop:human-message` | you ask to draft or reply to a message for someone |
| `oneloop:user-journeys` | you ask for user journeys, flows, funnels or a screenshot tour of a project, a module or a feature, built or only planned |

## Configuration

A project sets its checks in its own `CLAUDE.md` (the map), as four lines:

```
- lint: <command>
- typecheck: <command, or none>
- test: <command>
- ui_check: <command, or none>
```

A `risk_regex: <regex>` line in the same file replaces the default risky-path pattern for that
project. The defaults live in `settings/loop.json`. Keep the map under 60 lines: the checks, the
key directories, 5 to 10 entry-point files and the house conventions.

## How it works

| What | When it loads |
|---|---|
| The core law, `law/engineering-law.md` | every session, at start and after a compaction |
| The code rules, `law/engineering-code.md` | the first time a session reads or edits a code file |
| Skills, `skills/<name>/SKILL.md` | their one-line description always; the body when used |
| Reference pages, `references/` | only when a rule points at one |

### Hooks

| Hook | What it does |
|---|---|
| `session-start.sh` | hands the law to the session |
| `loop-reminder.sh` | adds one reminder line to every prompt |
| `code-rules.sh` | hands in the code rules with the first code file |
| `risk-zone.sh` | points at the first edit to a risky path |
| `scope-check.sh` | points at an edit outside the task's scope, or before the scope is printed, in any folder |
| `commit-check.sh` | points at a commit with a task still open or the checklist not gitignored |
| `shell-write-check.sh` | points at a shell command that writes a file the edit guards can't see, or changes files with no task open |
| `edit-guard.sh` | points at an edit that adds a code-rule break, with the fix |
| `progress-notify.sh` | logs progress and sends a desktop notification when a turn ends or waits on you |
| `statusline.sh` | draws the status line |

No hook asks or blocks. Each one points, Claude fixes, and the work goes on. Pointers are also
logged to `~/.claude/progress.log`.

## Project structure

```
.claude-plugin/   plugin and marketplace manifests, icon
law/              the core law and the code rules
skills/           one folder per command and skill
agents/           the one read-only helper, oneloop:er-reader
hooks/            hook scripts, hooks.json wiring, hooks/tests/
opencode/         the OpenCode entry and its helpers
settings/         loop.json, the loop's defaults
tools/            setup.sh, the install step, and setup-statusline.sh
references/       the numbered pages the law cites
tests/            the repository's own tests and fixtures
CLAUDE.md         this repository's own map
```

## Development

Run the checks:

```
find . -name '*.test.sh' -not -path './.git/*' | while read -r t; do bash "$t" | tail -n 1; done
shellcheck -x -P SCRIPTDIR -S style tools/*.sh hooks/*.sh hooks/tests/*.sh tests/*.sh
claude plugin validate --strict .
```

The strict validation shows one expected warning, that the root `CLAUDE.md` isn't loaded as
project context. It's this repository's own map, not shipped context. Any other finding stops a
release.

To change a rule, ask Claude or type `/oneloop:update-rules`. It works in a git worktree, runs the
suite, writes a `CHANGELOG.md` entry and a version, then pushes and updates the installed plugin.
Versions are major when a rule or command is removed, renamed or loosened, minor for a new rule, hook or
command, and patch for wording and fixes.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT, see [LICENSE](LICENSE).
