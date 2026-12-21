---
name: user-journeys
description: "Walks every user journey of a project, a module or one feature in the real app and builds one shareable page: the business told as a story, who uses it, the funnels screen by screen, a map, then each journey with its steps, a carousel of screenshots with the next press ringed, every other way it can go, and all problems, risks, suggestions and recommendations, written so a business owner with no technical background can picture it and decide. When there is no UI yet, or a screen is missing, it draws well-styled sketch screens from the plan and walks those, marked as sketches. Use it whenever the user asks for user journeys, user flows, app flows, funnels, wireframes or mockups of a flow, a walkthrough or tour of the app with screenshots, how clients move through the system, which screens people go through, or a UX/UI review page to share; also to refresh such a page after the app changed."
compatibility: "Needs a shell, file reading and writing, picture viewing, Node.js and Chrome. On a Mac it uses the browser skill beside it; anywhere else, Playwright. Made for Claude Code, OpenCode, Codex, Gemini CLI and Copilot CLI: references/tools.md has the name of every tool in each."
allowed-tools: Read Glob Grep Skill AskUserQuestion TaskCreate TaskUpdate TaskList
---

# User journeys

The page this makes has one reader in mind: somebody who pays for the system, has never seen its
code, may read English as a second language, and may not have the person who shared it beside
them. So the page uses simple words, no jargon and no slang or idioms (5.3), and tells it all as a
story with real examples. After reading it they can close their
eyes, see a client go from the first screen to the last, and decide what to keep, change or drop.
Everything else on the page serves that.

Two things ruin such a page, so the work is built around them. A sentence that is **not true**
(written from a guess, from the spec, or from memory of another journey), and a sentence that is
true but **only clear to the person who wrote it**. Scripts catch much of both; you catch the rest.

## The tools it uses

| The job | In Claude Code |
|---|---|
| run the scripts, count the screens | `Bash` |
| read the code, the plan and the evidence; look at every picture | `Read` |
| write walks, sketches and sources; fix them | `Write`, `Edit` |
| search for the inventory | `Glob`, `Grep`, or `Bash` |
| ask the user, once | `AskUserQuestion` |
| keep the list of journeys | `TaskCreate`, `TaskUpdate`, `TaskList` |
| walk the app and check the page | `Skill` with `oneloop:browser` |
| publish the page | the artifact tools, when the session has them |

Running somewhere else (OpenCode, Codex, Gemini CLI, Copilot CLI or another)? Read
`references/tools.md` first: it has each of these by its name there, what to do when one is missing,
and how to walk without the browser skill. Below, a tool is called by its Claude Code name.

## What it makes

```
docs/user-journeys/                the folder, unless the project keeps docs elsewhere
  index.html                       the page, always built, never edited by hand
  shots/<journey>-<name>.jpg       the pictures
  source/overview.json             the start of the page: story, people, funnels, map, words
  source/inventory.json            everything the scope holds, each with its place in the code
  source/journeys/<id>.json        one file per journey
  source/evidence/<id>.json        what was on screen at each picture, written by the walk
  source/walks/<id>.mjs            the walk itself, so the page can be refreshed later
  source/sketch/<screen>.html      a drawn screen, only for what isn't built yet
```

`references/data.md` has every field of those files, with an example. `references/writing.md` has
how to write them, with before and after. Read both before writing the first journey, and
`references/sketching.md` before drawing the first screen.

Scripts, in `scripts/` beside this file (`S` below is that folder's full path):

| Script | What it does |
|---|---|
| `walk-kit.mjs` | imported by each walk: takes the pictures, draws the ring, stamps sketches, saves the evidence |
| `run-walk.mjs <walk>` | runs a walk with Playwright, where the browser skill can't run |
| `build.mjs <folder>` | checks the sources against the evidence, the code and the writing rules, then builds `index.html`; with any problem it lists them and builds nothing |
| `page-check.mjs` | opens the built page in the browser at three sizes and tries everything on it |

## The steps

### 1. Settle the scope, and ask once

The scope is what the user named: the whole project, a module, or a feature. Unnamed means the
whole project. For a module or a feature, include the step just before it and the step just after
it, so the reader sees where people come from and where they go, and say on the page what was left
outside.

Read the project's map and its spec, then ask with one `AskUserQuestion` only what they cannot
answer. Usually these, recommended option first:

- **Who will read it** besides the user. It changes what the opening explains.
- **What matters most to the business**, so the story and the groups start there.
- **Which language** the page is in, when the product has more than one.
- **Which copy of the app to walk**, when there is more than one, and which sign-ins to use.

Then see what there is to walk: the app runs, some screens are missing, or there is no UI at all.
Missing screens are sketched (step 4), so the page can be made at any stage; don't ask whether to
wait. With no UI, add what the sketches depend on: the brand or a look the user likes, and anything
in the plan that is open and changes the flow. Do not ask about anything the code settles. Write the answers in `overview.json` under `interview`, so a refresh does not ask again.

### 2. Make the inventory before naming any journey

Journeys picked from memory are the ones everybody already knows; the forgotten ones are where the
problems are. So list what exists first, from the code, each with its `file:line`:

- every **screen** (routes or pages), counted with a command, the command and its number kept
- every **kind of person** (roles, plans, signed out, invited, removed, our own staff)
- every **way in** (a link in an email, a notification, a search result, an ad, an API, a phone)
- every **action that changes something** (forms, buttons that save, send, pay, delete)
- every **message that goes out** (email, text, chat, push) and everything that runs **on a timer**
- every **state** the code can put a thing in (trial, overdue, failed, archived, waiting)

`build.mjs` refuses the page while an item is in no journey and has no reason for being left out,
or while the count differs from the list. That is what "covers everything" means here.

With no code, the list comes from the plan, each item with its `file:line` in the plan, and the
screens counted are the ones the plan needs.

### 3. Name the journeys and put them in order

A journey is one person wanting one thing, from the moment they want it to the moment they have it
or give up. Name it the way that person would say it: "Pay an invoice", not "Billing module".
Split it when a second person takes over for a different goal; keep it whole when they hand over
inside the same goal (a customer asks, an expert answers).

Order follows the business, not the menu: how a client finds it and gets in, the first thing that
makes it worth it, what they do each day, what keeps it right, what makes them pay and stay, how
they leave, and last what the staff do behind it. Skip the parts this business does not have.

Tell the user the list in a few lines, with what each covers, and carry on.

### 4. Take one journey at a time, all the way

Finish a journey (walk, look, write, build) before starting the next one. Mixing them is how a
button from one ends up in the story of another. Keep one task per journey in the task list.

**Walk it.** Use the `oneloop:browser` skill: its setup, its Chrome, a throwaway profile outside
the saved one for a local or test copy. Write `source/walks/<id>.mjs`:

```js
import { walkJourney } from '<S>/walk-kit.mjs';

const place = { id: 'sign-up', site: 'http://localhost:3000', folder: '/full/path/docs/user-journeys' };

export default (browser) => walkJourney(browser, place, async ({ page, go, snap, size }) => {
  await go('/sign-up');
  const create = page.getByRole('button', { name: 'Create the account' });
  await page.getByLabel('Work email').fill('not-an-email');
  await create.click();
  await snap('wrong-email');                       // another way it can go
  await page.getByLabel('Work email').fill('mona@example.com');
  await snap('1', { press: create });              // step 1, the next press ringed
  await create.click();
  await page.waitForURL(/welcome/);
  await snap('2');
});
```

and run it with `node "$B/browse.mjs" run <walk>`. Press what a person would press, by the name on
the button. Never jump to an address a person could not reach by pressing; when a screen can only
be reached by its address, that is a finding.

**Sketch what isn't built.** A screen the plan asks for and the app doesn't have is drawn as a page
in `source/sketch/`, by `references/sketching.md`: the project's own look, real content, linked to
the next screen. The walk opens it with `sketch('pay.html')` and presses through it like the app.
Its pictures get a stamp, and each sketched step says in `basis` whether the plan says so or you made
it up. Never sketch a screen that exists.

**Look at every picture** with Read before writing about it. Check that the ring is on the right
thing, that nothing is cut off or still loading, and note what looks wrong: that is half the value.

**Walk the other ways too.** For each journey answer all eight situations, in `situations`:

| Key | What happens when |
|---|---|
| `mistake` | they type something wrong or leave it empty |
| `nothing` | there is nothing there yet, or nothing is found |
| `stop` | they leave halfway and come back later |
| `refused` | they are not allowed |
| `fails` | a service, a payment or a file fails |
| `limit` | a limit, a plan or a date runs out |
| `again` | they do it twice, or open an old link again |
| `phone` | they are on a phone |

Each one points at an entry in `other`, or says in a sentence why it cannot happen here, or starts
with `unchecked:` and says why it could not be checked; those end up on the page in the open.

**Follow every promise.** When the app says something will happen ("we'll email you", "your
manager is told"), go and look, signed in as the other person. A promise the app does not keep is
the most valuable thing this page can find.

**Write it** from the evidence file and the pictures, by `references/writing.md`. Then run
`node "$S/build.mjs" <folder> --draft`, which checks the journeys written so far and builds nothing.

### 5. Say what you found, and what you would do

Every journey gets its findings, and each is complete on its own, because the reader may open the
page at that line:

- `problem`: it is broken, or it says something that is not true
- `risk`: it works today, and here is how it can cost money, time, trust or data
- `suggestion`: nothing is wrong, and this would make it better

Each says what happens **now**, why it **matters** to the client or the business, and what you
**recommend**, as a decision the reader can say yes or no to. Give one recommendation, the most
effective one, and name what it costs or gives up. Mark with `first` the few that should be decided
before the rest, ten at most on the whole page, most harmful first.

Each also carries its `proof`: `seen:<picture>`, `code:<file>:<line>`, `plan:<file>:<line>`,
`assumed:<why>` or `unchecked:<why>`. The page shows that to the reader in words ("Seen in the app",
"Read in the code", "The plan says this", "I made this up", "Not checked"). A sketch is never `seen`. A
security hole or lost money goes to the user at once, not only on the page. Nothing is fixed here.

### 6. Write the start last

The start is what most readers will read, and it can only be honest once the journeys are done. It
goes from far to near, and assumes nothing:

1. **What this is**: the business in three or four sentences, for someone hearing of it today. When
   nothing is built, it says "will" and not "does".
2. **The story**: five to eight chapters following named people through the main path, in the order
   it happens, each with the picture of its most telling screen.
3. **Who uses it**: each kind of person, what they come for, what they can and cannot do.
4. **The funnels**: each path a client takes, every screen in order, where they can leave it and
   what brings them back.
5. **The map**: how the journeys lead to each other.
6. **What to decide first**: the `first` findings, whole.
7. **Words used here**: any word a newcomer would stop at.

### 7. Build, check, look

1. `node "$S/build.mjs" <folder>` until it says the page is built. Fix the source, never the rule:
   a quote that is not in the evidence means the sentence is wrong, or the walk must be redone.
2. Read the whole page once as the reader, from the top, with no knowledge of the project. Every
   place you need something you only know from the code, rewrite it.
3. Write `source/walks/page.mjs` with the two lines in `page-check.mjs`, run it in the browser, and
   Read its pictures. Nothing sideways, no dead link, no missing picture, notes still there after a
   reload.

### 8. Share it

Publish `index.html` and the pictures it uses as one private artifact, when the session has the
artifact tools (call their guide first), and give the link. Refreshing means the same artifact:
read its current version, publish over it, take away pictures no longer used. Without those tools,
give the folder: `index.html` opens by itself.

Before publishing, make sure the pictures show sample or test data. If they show real clients, real
money or anything private, stop and ask the user first, even for a private page.

Tell the user in a few lines: what it covers, how many journeys work, what to decide first, what
could not be checked, what is only a sketch and what you made up for it, and the link.

## Refreshing after the app changed

Compare the inventory with the code again: new items need a journey, gone ones are removed. Run
every walk again; one that fails shows where the app changed. Read the evidence that differs,
rewrite only those journeys, then the start. A sketched screen that is built by now is walked for
real. Journey ids stay the same, since the reader's notes are saved under them.

## When it cannot be walked

- **There is no UI, or a screen is missing**: sketch it (step 4).
- **The app does not start**: fix nothing; say what is missing and ask for a copy that runs. A page
  made only from code is the last resort and only on the user's word: every step then carries
  `unseen` with the reason, and the page says so at the top.
- **Only the live product exists**: look, never submit. No payment, message, deletion or sign-up
  happens there without the user's yes for that exact action. Steps beyond it are `unseen`.
- **A phone, desktop or command-line product**: the pictures come from its own simulator or window
  instead; save them in `shots/` and write the evidence file by hand from what they show.
- **A secret on a screen** (a key, a card, a password): no picture of it. Walk around it and say so.
- **A very large project**: the inventory covers all of it first, then go group by group, checking
  with `--draft` after each. Every file is on disk, so a later session goes on where this stopped.
