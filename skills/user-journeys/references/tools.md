# The tools this skill uses, in every harness

The skill names what it needs by the job. This is what each job is called where you are running. Use
the tool from your column; when yours is named differently or isn't listed, use whatever does that
job. The names were read from each tool's own documentation or program on 17 December 2026, and they
change: what your session lists as its tools always wins over this table.

## Needed

| The job | Where in the skill | Claude Code | OpenCode | Codex | Gemini CLI | Copilot CLI |
|---|---|---|---|---|---|---|
| Run a command | all scripts, counting screens | `Bash` | `shell` or `bash` | `exec_command` or `shell_command` | `run_shell_command` | `shell` or `bash` |
| Read a file | the code, the plan, the evidence | `Read` | `read` | through the shell | `read_file` | `read` or `view` |
| Look at a picture | every picture, before writing about it | `Read` | `read` | `view_image` | `read_file` | not documented |
| Write a file | walks, sketches, sources | `Write` | `write` | `apply_patch` | `write_file` | `write` |
| Change a file | fixing what the build names | `Edit` | `edit` or `patch` | `apply_patch` | `replace` | `edit` |

## Makes it better

| The job | Where in the skill | Claude Code | OpenCode | Codex | Gemini CLI | Copilot CLI | Without it |
|---|---|---|---|---|---|---|---|
| Find files by name | the inventory | `Glob`, or `Bash` | `glob` | through the shell | `glob` | `glob` | `find` or `rg --files` |
| Search in files | the inventory | `Grep`, or `Bash` | `grep` | through the shell | `grep_search` | `grep` | `grep -rn` or `rg -n` |
| Ask the user | step 1 | `AskUserQuestion` | `question` | `request_user_input` | `ask_user` | not documented | ask in one message, best answer first, and wait |
| Keep the list of journeys | step 4 | `TaskCreate`, `TaskUpdate`, `TaskList` | `todowrite` | `update_plan` | `write_todos` | `todo` | keep it in `source/progress.md` |
| Use another skill | the browser, design skills | `Skill` | `skill` | `$browser` | `activate_skill` | not documented | read that skill's `SKILL.md` and follow it |
| Publish the page | step 8 | the artifact tools | none | none | none | none | give the folder; `index.html` opens by itself |

If you can't look at pictures at all, say so to the user and ask them to look: never describe a
picture you haven't seen.

## The browser

| Where you are | How a walk runs |
|---|---|
| a Mac with Google Chrome | the `browser` skill beside this one: `node "$B/browse.mjs" run <walk>` |
| anywhere else | `node "$S/run-walk.mjs" <walk>`, from a folder with Playwright in it (`npm install --save-dev playwright`, then `npx playwright install chromium`). Use a folder of your own when the project doesn't have it, so its files stay as they are |

Both run the same walk files, `page-check.mjs` included. The second has no saved logins and no
guard against sites that block automation, so it is for a local or test copy and for sketches. Don't
drive the walk with a browser tool of the harness: the pictures would come without the ring, the
stamp and the evidence that `build.mjs` checks against.

Also needed: a Node.js release that still gets updates, and the `browser` skill's folder beside this one even when its
Chrome isn't used, since the walk takes its secret masking from there.

## Skills that go well with it

Use the ones the session has; none is required.

| Skill | For |
|---|---|
| `browser` (in this plugin) | every walk and the page check |
| `human-message` (in this plugin) | the message that goes with the link |
| a design skill, such as `impeccable` or `frontend-design` | the look of sketches when the project has no design rules |
| the skill of the project's component library, such as `shadcn` | sketches that match the components it already has |

## Where each harness finds this skill

| Harness | Folders | Started by hand with |
|---|---|---|
| Claude Code | the oneloop plugin, `.claude/skills`, `~/.claude/skills` | `/oneloop:user-journeys`, or `/user-journeys` from a skills folder |
| OpenCode | the oneloop plugin, `.opencode/skills`, `.claude/skills`, `.agents/skills`, `~/.config/opencode/skills` | `@user-journeys` |
| Codex | `.agents/skills`, `~/.agents/skills` | `$user-journeys` |
| Gemini CLI | `.gemini/skills`, `.agents/skills` | asking for it |
| Copilot CLI | `.github/skills`, `.claude/skills`, `.agents/skills` | asking for it |

Copy `user-journeys` and `browser` together into the same folder.
