---
name: diagrams
description: "Builds any diagram from scratch, in one fixed, good-looking style, as one web page file that opens with a double click: database schemas and ERDs (straight from TypeScript types, or from SQL, Prisma, Drizzle or a description), UML class diagrams, sequence diagrams, flowcharts, architecture and data-flow drawings. The page has an index, search, areas that close, boxes to drag, lines to follow and a trail back, and saves itself as a PDF, PNG or SVG. Everything is drawn by the skill's own code, with no outside drawing app or site. Use it whenever the user asks for a diagram, an ERD, UML, a picture of a schema or data model, a flowchart, a sequence or architecture drawing, or a way to browse or follow the relations of a schema. Not for charts of numbers, and not for user journeys with screenshots."
compatibility: "Needs a shell, Node.js 20 or later and npm. Looking at the result uses the browser skill beside it (a Mac with Google Chrome)."
---

# Diagrams

Every diagram is built from scratch: you read the source, write down what the boxes and lines are, and the
skill's own code draws them as one web page. No drawing app, no drawing site, no upload. Don't use one in its
place, also not Mermaid or PlantUML, and don't write the SVG by hand: one look for every diagram is the point.

A small story: Mona asks how a return works in her shop. You read the code, find seven steps and two
questions, and write them in `returns.diagram.json`. One command makes `returns.html`. She opens it with a
double click, sees the two diamonds, and follows the "no" line to where the customer is refused.

| File | What it is |
|---|---|
| `<name>.diagram.json` | the **spec**: what the boxes and lines are. You write it; it is the source of truth |
| `<name>.html` | the **page**: the whole diagram in one file. `explore.mjs` makes it; never edit it by hand |

Read the page you need: `references/spec-format.md` for every option of the spec, `references/how-it-draws.md`
for how the code places boxes and lines, and how to change it, `references/look.md` for colours, fonts and
sizes, `references/explorer.md` for every button, key and mouse move. `examples/` has a working spec of each
kind: start from the nearest one.

## Which kind

| The question to answer | `kind` | Boxes | Lines |
|---|---|---|---|
| What is stored, and how is it linked? | `erd` | tables with their columns | foreign keys, with how many on each end |
| What happens, in what order, and where does it split? | `flow` | steps, questions, ends | arrows, with the answer on them |
| Which parts are there, and who talks to whom? (architecture, data flow) | `flow` with `groups` | apps, services, stores | what goes over the line |
| Who says what to whom, turn by turn? | `sequence` | people and systems | messages from top to bottom |
| What are the types, and what builds on what? | `class` | classes with their fields and methods | is a kind of, owns, has |

One diagram answers one question. Two questions are two diagrams, each with its own title.

## Build it, step by step

1. **Read the source.** The code, the schema, the migrations or the user's words, never memory. List the boxes
   first, then the lines. Every box and line must have a place in the source you can point at. What the
   source doesn't say, ask the user or leave out and say so.
2. **Write the spec**, `<name>.diagram.json`, beside the work (`docs/diagrams/` in a repository), with the
   recipe for its kind below.
3. **Make the page:** `node "$S/explore.mjs" <name>.diagram.json`. It prints the boxes, lines and areas it
   drew, or every mistake in the spec at once. Compare the numbers with your own count of the source.
4. **Look at it** before anyone else does (below). Something wrong: change the spec and make it again.
5. **Hand it over:** the `.html` file, and a few plain lines on what it shows and what you couldn't work out.
   In a repository, also put the commands in a README beside the files.

To change a diagram later, change the spec and do the steps again.

### A database (`erd`)

- One node per table: `id` is the table's name, `about` says in one or two sentences what one row is.
- One field per column, in the order of the source: `name`, `type`, and `key` (`PK`, `FK`, or empty). A foreign
  key's type is an arrow and the table: `→ Order`. Add ` | null` when it may be empty.
- Say what each column means: `about`, one plain sentence, also what an empty value means. A closed list goes in
  `values`, all of it, from the enum or the check. Else give a few made-up `examples`.
- One edge per foreign key, from the table it points at to the table that holds it, and `label` is the column's
  exact name. That name ties the line to its row. The end at the parent is `exactly_one`, or `zero_or_one` when
  the column may be empty; the end at the holder is `zero_or_many`, or `zero_or_one` when the column is unique.
- A foreign key of several columns is one edge, named after the column that points at the row.
- From 15 tables on: put them in `groups` of 3 to 10 by subject, use `layout: "areas"`, and mark the lines to a
  table almost everything points at `faint`.
- **From TypeScript types** `ts-erd.mjs` writes all this for you. Fix each "no table found" it prints with a
  hints file kept beside the spec, and write the column descriptions it says are missing, from the code that
  uses the column, until none is left.
- **From another source with many tables** (SQL, Prisma, Drizzle) write a short script that reads the source and
  writes the spec, and keep it beside the spec, so the diagram can be made again when a table changes. Let it
  stop when a column has no description.
- Count the tables and foreign keys in the source with a second method, such as `grep -c` in the migrations. The
  numbers must match what `explore.mjs` printed.

### A flowchart (`flow`)

- A step is a `rectangle`, a question a `diamond`, a start or an end an `ellipse`. Give each sort one colour.
- A step starts with who or what does it, in a few words: "Shop checks the item". A question ends with "?".
- Every line out of a diamond has a `label` with the answer: "yes", "no", "over 100". Every answer has a line.
- A step back, or a line that is not the normal way, is `dashed`.
- Every way ends in an ellipse. A box with no line out that isn't an end is a hole in the story: find out.
- Up to about 8 steps in a row read well from left to right (`LR`, the default). Longer: `direction: "TB"`.
- More to say about a box? Put it in `about`, not in the title.

### Parts of a system (`flow` with `groups`)

- One box per app, service or store; `rows` for two or three facts, such as the language or the port.
- One group per place they run in, such as "Our servers" and "Outside".
- The label says what goes over the line: "orders, as JSON". The arrow points where it goes.

### Turn by turn (`sequence`)

- `participants` from left to right in the order they first speak: the person, the page, the API, the rest.
- One message per line, in the order it happens. The label says what is sent, in a few words.
- An answer is `dashed`. Something a system does by itself is a message from it to itself.
- Draw the normal way first. A failure worth showing is its own diagram.
- More than about 6 participants or 20 messages: split it.

### Types (`class`)

- `attributes` and `methods` are lists of text lines, with `+` for public and `-` for private.
- "Is a kind of" goes from the child to the parent with `toEnd: "triangle_outline"`. "Owns" starts at the owner
  with `fromEnd: "diamond"`, "has" with `fromEnd: "diamond_outline"`, both with `toEnd: "none"`.

## Look at it

Serve the page and open it with the browser skill (`$B` is its scripts folder):

```
node "$S/explore.mjs" <name>.diagram.json --serve      # keeps running: start it in the background
node "$B/browse.mjs" open http://127.0.0.1:5199/
node "$B/browse.mjs" shot 127.0.0.1 <path>.png
```

Pick one box and look at its lines; in an ERD also follow one field and open the i beside one. Look at it in
light and in dark (`eval 127.0.0.1 'document.documentElement.dataset.theme="dark"'`). Then go through the list
at the end of `references/look.md`. With no browser, say it wasn't looked at.

| What you see | What to change in the spec |
|---|---|
| very wide or very tall, the text too small | the other `direction`; for tables `layout: "areas"` |
| lines everywhere | `faint` for the lines to the table everything points at; or two diagrams |
| related boxes far apart | put them in one group |
| a title cut off | a shorter title, and the rest in `about` |

## The scripts

Start each command with where they are, since the shell forgets it:

`S="$(if [ -n "${OPENCODE:-}" ]; then ls -dt ~/.cache/opencode/npm/*/*/node_modules/oneloop | head -1; else jq -r '.plugins["oneloop@oneloop"][0].installPath' ~/.claude/plugins/installed_plugins.json; fi)/skills/diagrams/scripts"`

| Script | What it does |
|---|---|
| `bash "$S/setup.sh"` | once on each computer: installs the two packages in `~/.local/share/oneloop-diagrams` (or `DIAGRAMS_RUNTIME`), so a plugin update doesn't lose them |
| `node "$S/explore.mjs" <name>.diagram.json [page.html] [--serve [port]]` | spec to page; `--serve` also opens it at `http://127.0.0.1:5199/` until you stop it |
| `node "$S/ts-erd.mjs" <folder or .ts files> [--hints h.json] [--samples rows.json] [--out name.diagram.json]` | TypeScript types to an ERD spec, with the values each column may hold and its comment |

## What it uses

| The job | In Claude Code |
|---|---|
| run the scripts | `Bash` |
| read the source, and look at the screenshots | `Read`, `Grep` |
| write and fix the spec | `Write`, `Edit` |
| ask the user, only when the source can't answer | `AskUserQuestion` |
| look at the result in a real browser | `Skill` with `oneloop:browser` |
| publish the page as a private page | the artifact tools, when the session has them |

In OpenCode, Codex, Gemini CLI or Copilot CLI these jobs have other names:
`../user-journeys/references/tools.md` lists them.

| Behind the scripts | What for |
|---|---|
| our own code in `scripts/` | the shapes, the lines, the page and every export |
| `@dagrejs/dagre` (MIT) | works out where the boxes go, on this computer; its version is in `scripts/package.json` |
| `typescript` (Apache-2.0) | reads model types, when the project has no TypeScript of its own; version in the same file |
| Overpass and Overpass Mono (OFL), from Google Fonts | the page's letters, downloaded once and put inside every page |

## Sharing it

- Send the `.html` file: it opens with a double click, and nothing in it goes to a server. For somebody who only
  wants to look, the page's Export button saves a PDF, a PNG or an SVG.
- When the user wants a link, publish the same file as a private page. When publishing says it can't be
  attached, ask the user to add its folder to the session (`/add-dir <folder>` in Claude Code); don't copy it
  somewhere else.
- Before it leaves this computer, search the spec for passwords, keys, names of real people or customers, real
  figures, and anything the project's `CLAUDE.md` says is private. Take it out, or ask the user first. A table
  hidden on the page is still inside the file.

## Things that went wrong before

- Example values taken from an app's test data held the names of real companies and people. Search the
  finished spec for the names that must stay private before anybody else sees it.
- One layout for 50 tables with one table everything points at made a column 15,000 px tall. `areas` and
  faint lines made it a poster of 3,600 x 4,000 px.
- An edge label that isn't exactly the column's name leaves the line hanging on the table's title instead of
  its row.
- Two pages with the same title share their saved layout: give each its own title.
