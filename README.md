# oneloop

oneloop is a plugin for Claude Code (and OpenCode). It gives the AI one fixed way to work, and a
short set of rules it must follow on every task. You don't have to remember any of it: you just
ask for what you want, and the plugin keeps the AI on the right path.

## A short story

Mona runs a small online shop. She asks Claude: "the price shows $10.00 when the cart is $9.99,
fix it".

Without rules, an AI might change ten files, say "this should work now", and never try it.

With oneloop, Claude does four things, always in the same order:

1. It tells Mona which files it will change, and explains the problem in simple words before it
   touches anything: "the total is rounded up too early, so $9.99 becomes $10.00".
2. It makes the smallest change that fixes it.
3. It checks the change for real. It runs the project's checks, then opens the cart and sees
   $9.99, and it shows Mona that proof.
4. It saves the change in git with a one-line message.

Then it tells Mona what changed, in plain words, with an example she can picture. If it noticed
another problem on the way, it writes that down for later instead of quietly changing it.

That is the whole idea: one loop for every task, from a typo to a new feature.

## What you get

- **One loop for everything.** A small typo fix and a new feature follow the same four steps:
  choose the files, change them, check the change works, save it. There are no special modes.
- **Working code first.** The AI writes the code that works and proves it by running it. Tests
  come after, and only when you ask for one, or when the code touches money, sign-in or the risk
  of losing data.
- **A short rule book that is always on.** It loads at the start of every session. The coding
  rules join it the first time the session opens a code file.
- **Guards that stop the clear slips.** Small scripts watch the work. An edit with no open task,
  outside the task's files, or with a banned pattern is refused until the AI fixes it. Smaller
  breaks get a warning. Only you can lift a rule, for one task: say it in your own message, for
  example "skip the scope rule for this", and the guard checks that you really typed it.
- **A hidden task list.** Every task is one line in `.oneloop-todos/TODO.md`, inside your
  project but kept out of git. You can always see what is open, in progress or done.
- **Simple, friendly words.** Everything the AI writes to you uses simple English that a reader
  with English as a second language can follow: no jargon, no slang, and a small story with an
  example. Before: "the migration is idempotent". After: "this change to the database is safe to
  run twice. if it runs again by mistake, nothing changes". For a message to someone else, it asks
  you each time which tone you want: your own slang, simple words, or formal.
- **A real Chrome browser** for checking pages and for any task that needs a browser. It keeps
  your logins between sessions.
- **A user journeys page** anyone can follow. It walks through the real app, one person and one
  goal at a time, and tells each path as a story with pictures, problems, risks and advice.
  Screens that are not built yet are drawn as sketches and clearly marked.
- **Diagrams you can share.** Ask for a picture of your database, a flowchart, a class diagram, or
  who sends what to whom, and you get one page file that opens with a double click. You search a
  box, click it to see its lines, and step back along your path. It is built from scratch on your
  computer, with no drawing site, and it saves itself as a PDF or a picture too.
- **A status line** at the bottom of Claude Code with the folder, the git branch, the model, how
  full the conversation is, and how much of your plan you have used.

## What you need

- Claude Code 2.1 or later, or OpenCode 2.x
- bash 3.2 or later, `jq` and `git`
- For the browser skill: a Mac, Google Chrome and Node.js
- For the user journeys skill: the same, or Node.js and Playwright on any other system. The file
  `skills/user-journeys/references/tools.md` names the tools it uses in Claude Code, OpenCode,
  Codex, Gemini CLI and Copilot CLI.
- For the diagrams skill: Node.js 20 or later and npm. It installs its two packages by itself the
  first time.

## How to install

### Claude Code

```
claude plugin marketplace add nadyshalaby/oneloop
claude plugin install oneloop@oneloop
bash "$(jq -r '.plugins["oneloop@oneloop"][0].installPath' ~/.claude/plugins/installed_plugins.json)/tools/setup.sh"
```

Run the third line too, on every computer. It does three things a plugin can't do by itself:

- it turns on the status line,
- it writes a short oneloop note at the top of `~/.claude/CLAUDE.md`, which says every task
  follows the loop and the rules win over anything that disagrees with them,
- it turns off other plugins that do the same jobs as oneloop's own tools (the list is
  `competing_plugins` in `settings/loop.json`).

It saves a copy of every file it changes in `~/.claude/backups/oneloop/` first, and it is safe to
run more than once. `--check` tells you what is missing, and `--remove` takes the note and the
status line out again. Until you run it, every new session reminds you what is missing.

New sessions load the plugin. A session that is already open gets it after `/reload-plugins` or a
restart.

```
claude plugin update oneloop@oneloop      # get the newest version from GitHub
claude plugin uninstall oneloop@oneloop   # run tools/setup.sh --remove first
```

### OpenCode

```
opencode plugin add git+https://github.com/nadyshalaby/oneloop.git
opencode plugin update git+https://github.com/nadyshalaby/oneloop.git
opencode plugin remove git+https://github.com/nadyshalaby/oneloop.git
```

OpenCode gets the same rules, guards, skills and helper, through the same scripts. The status
line works only in Claude Code.

## How to use it

Just ask for what you want, in your own words. Every request that changes something follows the
loop:

1. **Scope** (choose the files). Claude reads the project's `CLAUDE.md`, finds the files, prints
   one `scope:` line with them, a short note on what could go wrong, and a plain explanation of
   the change, before it edits anything.
2. **Edit** (change them). The smallest change that does the job, using what the project
   already has.
3. **Check** (prove it works). The project's checks from its `CLAUDE.md` (lint, the type check,
   the tests, the screen check), then one real run of what changed, with the output shown as
   proof.
4. **Commit** (save it). Only the changed files, one commit, one short message.

Say "deploy" and Claude runs the checks, puts the new version live, then checks the live version
for real before it says it's done.

### Commands you can type

| Command | What it does |
|---|---|
| `/oneloop:start [task]` | starts a task, or goes back to one left open |
| `/oneloop:brainstorm <idea>` | talks an idea through, a few questions at a time, until it is ready to build |
| `/oneloop:audit [folder]` | checks all the code in a project against its rules, not only the last change |
| `/oneloop:triage <comments>` | sorts code review comments: fix, disagree, later, or ask what it means |
| `/oneloop:design-spec` | writes or updates the project's design rulebook (colours, fonts, spacing) |
| `/oneloop:release-notes` | prints simple notes on what the current task changed and where it is now |
| `/oneloop:status-report` | shows where things are: doing, done (live, pushed or only on this computer), still to do |
| `/oneloop:update-rules` | changes these rules and releases the change |

These skills also start by themselves when they fit:

| Skill | When it starts |
|---|---|
| `oneloop:explain` | you ask how some code works, and before every change |
| `oneloop:browser` | a page needs checking, a task needs a browser, or research is behind a login |
| `oneloop:human-message` | you ask Claude to write or answer a message for someone |
| `oneloop:user-journeys` | you ask for user journeys, flows, funnels or a tour of the app with pictures, for the whole project, one part or one feature, built or only planned |
| `oneloop:diagrams` | you ask for a diagram, a picture of a database, a flowchart, or a way to browse how tables connect |

## Settings for your project

A project lists its checks in its own `CLAUDE.md`, in four lines:

```
- lint: <command>
- typecheck: <command, or none>
- test: <command>
- ui_check: <command, or none>
```

A `risk_regex: <regex>` line in the same file changes which files count as risky for that project
(for example, payment or sign-in code). The default values are in `settings/loop.json`. Keep the
`CLAUDE.md` under 60 lines: the checks, the main folders, the 5 to 10 files to start from, and the
project's own habits.

## How it works inside

| What | When it loads |
|---|---|
| The main rules, `law/engineering-law.md` | at the start of every session, and again after the conversation is shortened |
| The coding rules, `law/engineering-code.md` | the first time a session reads or edits a code file |
| Skills, `skills/<name>/SKILL.md` | their one-line description always; the full text only when used |
| Reference pages, `references/` | only when a rule points to one |

### The guard scripts (hooks)

A hook is a small script that Claude Code runs at a fixed moment, for example before every file
edit.

| Hook | What it does |
|---|---|
| `session-start.sh` | gives the rules to the session when it starts |
| `loop-reminder.sh` | adds one reminder line to every message you send |
| `code-rules.sh` | gives the coding rules with the first code file |
| `risk-zone.sh` | warns at the first edit to a risky file |
| `scope-check.sh` | stops an edit with no open task or outside the task's files, and warns at one before the file list is shown, in any folder |
| `commit-check.sh` | warns at a commit while a task is still open, or while the task list is not kept out of git |
| `shell-write-check.sh` | warns when a terminal command writes a file the other guards can't see, or changes files with no task open |
| `moments.sh` | says a rule again when it is needed, once per session: it stops the first push, live server change and folder delete one time to show the rule, and shows one beside the first test run and browser work |
| `edit-guard.sh` | stops an edit with a banned pattern, warns at other broken coding rules and at a new function whose name already exists, and says how to fix it |
| `progress-notify.sh` | keeps a progress log and shows a desktop notice when a turn ends or Claude is waiting for you |
| `statusline.sh` | draws the status line |

No hook asks you anything. Each one stops the step or points at the problem, Claude fixes it, and
the work goes on. Every stop and warning is also written to `~/.claude/progress.log`. OpenCode runs
the hooks after an edit, so there they can only warn.

## Folders in this project

```
.claude-plugin/   the plugin and marketplace files, and the icon
law/              the main rules and the coding rules
skills/           one folder for each command and skill
agents/           the one read-only helper, oneloop:er-reader
hooks/            the guard scripts, hooks.json (which script runs when), hooks/tests/
opencode/         the OpenCode entry and its helpers
settings/         loop.json, the default settings, and moments.json, the rules for each moment
tools/            setup.sh, the last install step, and setup-statusline.sh
references/       the numbered pages the rules point to
tests/            this project's own tests and test files
CLAUDE.md         this project's own map
```

## Working on oneloop itself

Run the checks:

```
find . -name '*.test.sh' -not -path './.git/*' | while read -r t; do bash "$t" | tail -n 1; done
shellcheck -x -P SCRIPTDIR -S style tools/*.sh hooks/*.sh hooks/tests/*.sh tests/*.sh
claude plugin validate --strict .
```

The last check shows one warning that is expected: the `CLAUDE.md` in the root is not loaded as
project context. That is fine, because it is this project's own map and is not shipped. Any other
warning or error stops a release.

To change a rule, ask Claude or type `/oneloop:update-rules`. It works on a separate copy of the
project (a git worktree), runs all the tests, writes a `CHANGELOG.md` entry and a new version
number, then pushes the change and updates the installed plugin. The version number goes up in
the first place (major) when a rule or command is removed, renamed or made weaker, in the second
place (minor) for a new rule, hook or command, and in the third place (patch) for wording and
fixes.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT, see [LICENSE](LICENSE).
