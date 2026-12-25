---
name: diagrams
description: "Draws any diagram in one fixed, good-looking style and hands over a link anyone can open in a browser: database schemas and ERDs (straight from TypeScript types, or from SQL, Prisma or a description), UML class diagrams, sequence diagrams, flowcharts, architecture and data-flow drawings. It makes an Excalidraw drawing with a share link, and for a big schema an interactive page with an index, search, areas that close, fields you click to follow and a trail back. Use it whenever the user asks for a diagram, an ERD, UML, a picture of a schema or data model, a flowchart, a sequence or architecture drawing, a way to browse or follow the relations of a schema, or mentions Excalidraw or a .excalidraw file (to read, change or share one). Not for charts of numbers, and not for user journeys with screenshots."
compatibility: "Needs a shell, Node.js 20 or later and npm. The share link needs the internet. Looking at the result uses the browser skill beside it (a Mac with Google Chrome)."
---

# Diagrams

You write one small file that says what the boxes and lines are (the **spec**). Scripts do the layout, the
colours and the sizes, so every diagram looks the same whoever makes it. Don't write Excalidraw JSON, SVG or
Mermaid by hand in its place, and don't choose your own colours or sizes: that is how the look gets lost.

One spec gives two results:

| Result | For | Made by |
|---|---|---|
| **the drawing**, `<name>.excalidraw` and a link | every diagram; friends open the link and can change their own copy | `render.mjs`, then `share.mjs` |
| **the explorer**, `<name>.html`, one file that holds everything | 15 or more boxes, or when the user wants to search, follow or close parts | `explore.mjs` |

Read the page you need: `references/spec-format.md` for the spec and every option in it,
`references/look.md` for colours, fonts, sizes and theme options, `references/explorer.md` for every button,
key and mouse move. `examples/` has a working spec of each kind.

## The tools it uses

| The job | In Claude Code |
|---|---|
| run the scripts | `Bash` |
| read the code or the schema, and look at the screenshots | `Read`, `Grep` |
| write and fix the spec | `Write`, `Edit` |
| ask the user, only when the code can't answer | `AskUserQuestion` |
| look at the result in a real browser | `Skill` with `oneloop:browser` |
| publish the explorer as a private page | the artifact tools, when the session has them |

In OpenCode, Codex, Gemini CLI or Copilot CLI these jobs have other names:
`../user-journeys/references/tools.md` lists them.

| Behind the scripts | What for |
|---|---|
| `@dagrejs/dagre` (MIT) | places the boxes; its exact version is in `scripts/package.json` |
| `typescript` (Apache-2.0) | reads model types, when the project has no TypeScript of its own; version in the same file |
| our own grid router | leads lines between areas around the boxes |
| excalidraw.com | opens the drawing, and keeps the locked copy behind a share link |
| Google Fonts, Overpass and Overpass Mono (OFL) | the explorer's letters, downloaded once and put inside every page |

## The scripts

Start each command with where they are, since the shell forgets it:

`S="$(if [ -n "${OPENCODE:-}" ]; then ls -dt ~/.cache/opencode/npm/*/*/node_modules/oneloop | head -1; else jq -r '.plugins["oneloop@oneloop"][0].installPath' ~/.claude/plugins/installed_plugins.json; fi)/skills/diagrams/scripts"`

| Script | What it does |
|---|---|
| `bash "$S/setup.sh"` | once on each computer: installs the two packages in `~/.local/share/oneloop-diagrams` (or `DIAGRAMS_RUNTIME`), so a plugin update doesn't lose them |
| `node "$S/ts-erd.mjs" <folder or .ts files> [--hints h.json] [--samples rows.json] [--out name.diagram.json]` | TypeScript types to an ERD spec, with the values each column may hold and its comment |
| `node "$S/render.mjs" <name>.diagram.json [out]` | spec to drawing; prints the boxes, lines and size, or every mistake in the spec at once |
| `node "$S/share.mjs" <name>.excalidraw` | locks the drawing, uploads it, reads it back to prove it opens, prints the link last |
| `node "$S/explore.mjs" <name>.diagram.json [page.html] [--serve [port]]` | spec to explorer, one file, `<name>.html`; `--serve` also opens it at `http://127.0.0.1:5199/` until you stop it |
| `node "$S/summarize.mjs" <name>.excalidraw [--full]` | says in plain text what a drawing holds |
| `$S/browser-preview.mjs` | puts a drawing on excalidraw.com to look at it, with no upload; run by the browser skill |

## Steps

1. **Write the spec**, `<name>.diagram.json`, beside the work (`docs/diagrams/` in a repository), from the
   code and not from memory. For TypeScript types run `ts-erd.mjs`, then fix each "no table found" it prints
   with a hints file kept beside the spec. For SQL, Prisma or a talk with the user, write it by hand from the
   nearest example. From 15 boxes on: put them in `groups`, use `layout: "areas"`, and make the lines to a
   table almost everything points at `faint` (in hints: `hubs`).
   For an ERD also say what each column means: one plain sentence (`about`), every value it may hold when that
   is a closed list (`values`), else a few examples (`examples`). `ts-erd.mjs` finds the values and the comments
   by itself and prints how many columns still have no description: write those in the hints, from the code
   that uses the column, until none is left. Say it to the user when a meaning is your own reading.
2. **Draw it** with `render.mjs`.
3. **Look at it** before anyone else does. With the browser skill (`$B` is its scripts folder):
   ```
   node "$B/browse.mjs" open https://excalidraw.com/
   cp <name>.excalidraw ~/.local/share/oneloop-diagrams/preview.excalidraw
   node "$B/browse.mjs" run "$S/browser-preview.mjs"
   node "$B/browse.mjs" press excalidraw.com Shift+Digit1
   node "$B/browse.mjs" shot excalidraw.com <path>.png
   ```
   This replaces what was on that canvas, so when the user has a drawing of their own there, ask first.
   Read the picture against the list at the end of `references/look.md`. Something wrong: change the
   direction, layout, groups or faint lines in the spec and draw again. With no browser, say it wasn't
   looked at.
4. **Share it** with `share.mjs`. It must print `checked: the link opens and holds all N elements`. Anything
   else is a failure: tell the user, and give them the file.
5. **Make the explorer** when the diagram is big or the user wants to browse it. Serve it, open it in the
   browser, follow one field, open the i beside one, and look at it in light and dark. To give it to others,
   send the `.html` file: it opens with a double click. The page's Export button also saves it as a PDF, a
   PNG or an SVG, for people who only want to look. For a link, publish the same file as a private page. When
   publishing says it can't be attached, ask the user to add its folder to the session (`/add-dir <folder>`
   in Claude Code); don't copy it somewhere else.
6. **Hand over** the link, the files, and a few plain lines: what the diagram shows, and what you couldn't
   work out. In a repository, also put the link and the commands in a README beside the files.

To change a diagram, change the spec and do the steps again. That gives a new link; the old one keeps the
old drawing. To read somebody's drawing use `summarize.mjs`: the file itself is mostly layout numbers and can
fill the whole conversation.

## Before you share

- A diagram asked for is a diagram shared: the link is part of the result, so don't ask first. But the link
  is the only key. Anyone who has it can open the drawing, and it can't be taken back.
- So first check the spec for passwords, keys, names of real people or customers, real figures, and anything
  the project's `CLAUDE.md` says is private. If there is any, take it out, or ask the user first.
- The drawing is locked on this computer before it goes up, and the key is the part of the link after `#`,
  which browsers don't send. excalidraw.com keeps bytes it can't read.
- Pictures inside a drawing aren't uploaded; they show as empty boxes.

## Things that went wrong before

- Example values taken from an app's test data held the names of real companies and people. Search the
  finished spec for the names that must stay private before anybody else sees it.
- One layout for 50 tables with one table everything points at made a column 15,000 px tall. `areas` and
  faint lines made it a poster of 3,600 x 4,000 px.
- Straight lines between areas ran through boxes and hid the text, so now they go around.
- Lines from a table to itself came out as long diagonals; now each is a small hook on its own corner.
- Before 18.6.0 the explorer was a folder, `<name>-explorer/`, that stayed empty on a double click. Now it is
  one file: delete the old folder when you draw it again.
- Two explorers with the same title share their saved layout: give each its own title.

The first version started from the excalidraw skill of softaworks/agent-toolkit (MIT).
