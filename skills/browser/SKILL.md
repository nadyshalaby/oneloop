---
name: browser
description: >-
  Drives a real Google Chrome that websites do not see as a robot, one command per action. It
  keeps its own saved profile, so every login, cookie and tab stays between sessions, and it
  signs back in with Chrome's saved passwords. It moves the mouse, scrolls and types like a
  person (patchright, on its latest release, underneath), and hides passwords and keys in
  everything it prints. Use it for every smoke test of a page (a quick check that the page opens
  and works), every browser-based task (browsing, signing in, filling or submitting forms,
  clicking through a site, a screenshot of a page) and any research that needs a real browser
  (pages behind a login, a robot check or Cloudflare). In a oneloop session it is the only
  browser tool, used instead of Playwright or Chrome DevTools MCP servers and headless scripts.
---

# The browser

One real Chrome window, driven the way a person drives it. The law sends every smoke test of a
page, every browser-based task and all research that needs a browser through this skill (the
law, Browser). A quick lookup that needs no browser stays on the built-in web search, and a
check command a project's map configures still runs as written.

## Why sites do not flag it

| Piece | Why |
|---|---|
| The user's real `/Applications/Google Chrome.app` | Reads as a normal current Chrome. Chrome for Testing reports another brand, and its Google sign-in gets challenged. |
| Started by its driver with our flags only | None of patchright's own launch flags (its mock keychain would lock the saved logins away), no `--enable-automation`, and `--disable-blink-features=AutomationControlled`, so `navigator.webdriver` stays false; the user can use the window by hand. |
| Its own saved profile, its last session restored | Logins (session-cookie ones too), site data and open tabs survive every quit and restart, and a long-lived profile with real history reads as a regular user; the user's everyday Chrome profile is never touched. |
| `patchright` over a private pipe, on its latest release | Playwright with the known giveaways patched out, the same version numbers as Playwright; `setup.sh` moves it to the newest one on every run. No port is open, so no other program can drive the window. |
| Human pacing (`human.mjs`) | Sites judge behaviour too: the mouse travels a curved path from where it last was (the driver keeps it between commands), the page scrolls by wheel in uneven steps, keys have a hold time and uneven gaps, long text is pasted. |
| One person at one tab (`pacing.mjs`) | Only the tab being worked on reads as focused; the driver turns focus off on every other tab, when Chrome starts and each time one of them loads a page (patchright's own focus emulation made every tab focused at once). Every tab still reads as visible, which a person's Chrome shows only for the tab a window shows (traps). A tab the driver sent mouse input to keeps reading as focused after it moves on (traps). After a page loads, the next action on it waits the time a person takes to look it over: 1.5 s plus 6 ms a word, at most 1500 words, give or take a quarter. Page loads on one site are 2.2 to 3.7 s apart. |

`botcheck.mjs` proves it on two public bot-check pages (bot-detector.rebrowser.net and
bot.sannysoft.com) and ends with `CLEAN` or names what leaked.

## Where it lives

- **Scripts**: `skills/browser/scripts/` in the newest installed copy. Shell state does not
  survive between commands, so start each one with
  `B="$(if [ -n "${OPENCODE:-}" ]; then ls -dt ~/.cache/opencode/npm/*/*/node_modules/oneloop | head -1; else jq -r '.plugins["oneloop@oneloop"][0].installPath' ~/.claude/plugins/installed_plugins.json; fi)/skills/browser/scripts"`:
  OpenCode sets `OPENCODE` in its shell and keeps each update in its own cache folder; Claude
  Code names its install in `installed_plugins.json`, a file OpenCode alone does not have.
- **Runtime** (patchright): `~/.local/share/oneloop-browser`, or `BROWSER_RUNTIME`.
- **Saved profile**: `~/.local/share/oneloop-browser/profile`, or `BROWSER_PROFILE`; owner-only
  (700), and the profile every job uses, from Claude Code and OpenCode alike, but a job for an
  extra account (below).
- **Driver**: `driver.mjs`, one background process per profile, started by the first command and
  ended when Chrome closes. It holds Chrome over a pipe only it has, takes commands from any
  session through `<profile>.sock` (owner-only) and runs them one at a time, and logs to
  `<profile>.log`. Chrome saves every download itself, in its own download folder (`~/Downloads`
  unless changed there); the driver hears where it went, and `download` waits for that. It leaves a page's alert, confirm or prompt open: a command on that tab says so, and `dialog`
  answers it. If it dies, Chrome closes with it, and the next command starts both with the
  session restored. It keeps the code it started with until Chrome quits: after a plugin update,
  every command prints `note: the browser driver still runs ...` until `quit` and a new command
  load the new code.
- **Site notes**: `<profile>.notes/<site>.md`, owner-only, one dated line of know-how per note
  (`note`, `notes`), the newest 60 per site; `open` and `goto` say when the site they land on has
  some. A throwaway profile keeps its own beside it.
- **An extra account** on a site the saved profile already signs in to gets a profile of its own,
  `~/.local/share/oneloop-browser/profile-<name>` (`<name>` a short word for the account, such as
  `work`), since one profile cannot pick among a site's saved accounts (traps). Every command
  for that account carries it, `BROWSER_PROFILE=~/.local/share/oneloop-browser/profile-work node "$B/browse.mjs" ...`;
  it is owner-only like the first, with its own driver, Chrome window, log and notes, and both
  run at once. The first time, open the site's sign-in page in it and hand the window to the user
  to sign in once; it keeps the login from then on.
- **A throwaway browser** for a test that must not see the saved logins is a `BROWSER_PROFILE`
  outside that folder (under the session's scratch folder), never a job done for the user.
- macOS with Google Chrome installed, `node` and `jq`.

## Start

1. `bash "$B/setup.sh"` at the start of every browser job. It installs patchright or moves it
   to its latest release, and prints the version; offline, it keeps the installed one and says so.
2. `bash "$B/launch.sh" 'https://example.com'` starts the driver and Chrome with its last session
   restored (every tab and login from before), or finds them running, opens the URL in a new
   tab, and brings that window to the front (a second Chrome icon in the Dock). Apart from this
   script, only starting Chrome itself takes the screen, once, as any app does when it opens; no
   command does after that: `open` makes its tab behind the others, and a command switches tabs
   for real only when this Chrome is already the app in front (else the tab it works on reads as
   the front one to its site, while the window keeps showing the tab it showed).
3. `node "$B/browse.mjs" run "$B/botcheck.mjs"` before the first sign-in on a machine, and after
   Chrome or patchright changed version. It must end with `CLEAN`; anything else, stop and fix it
   first.
4. **Signing in.** The profile stays signed in between sessions: open the page and check with
   `text` or `fields` before signing in at all. When a login has run out, open the site's
   sign-in page: Chrome fills the login it saved (`fields` shows the user name, and the password
   as dots), and a `click` on the sign-in button submits it. Never ask for, type, store or print
   a password; `fill` refuses one typed from the command line. Hand the window to the user (leave
   the tab open, say what is needed, wait for their word) when the site has no saved login and
   the fields stay empty, when the wrong one of several saved accounts is filled (never type the
   other user name over it: Chrome keeps the password it filled; that account gets its own
   profile, Where it lives), and for a 2FA code, a passkey, a security key or a human check; the
   profile keeps whatever they finish. A script that truly must type a secret reads it from an
   environment variable at run time, `{"label":"Password","env":"SITE_PASSWORD"}`, and its
   read-back shows dots.

## Drive it: one command per action

`node "$B/browse.mjs" <command> [tab] [arguments]`; with no arguments it prints this list.

| Command | What it does |
|---|---|
| `start` | starts the driver and Chrome, or finds them running; prints Chrome's pid and the tab count |
| `tabs` | every open tab, numbered |
| `open <url>` | a new tab, made behind the others; prints the HTTP status, where it landed and every failed request |
| `goto <tab> <url>` | the same in an open tab |
| `close <tab>` | closes it; refuses the last tab, which would close the window |
| `text <tab> [start] [length]` | the visible text, frames included; 4000 characters from 0 |
| `fields <tab>` | every field with its label, name and what it shows now, the buttons, the error messages, and a line when a human check is on the page |
| `fill <tab> '<json>'` or `@<path of a JSON file>` | fills the listed fields and prints what each one shows afterwards |
| `click <tab> "<name regex>"` | a button, link, tab or menu item by its visible name, else the first visible element showing the text (a card, a row, a plain `div` with a click handler); a JSON field in place of the name clicks any element; a click that opens an alert, confirm or prompt says so at once |
| `download <tab> "<name regex>"` or `'<json field>'` | clicks what starts a download, as `click` finds it, and waits until the file is saved in `~/Downloads` (5 minutes at most; it still lands after that); prints its path and size, and only the host it came from |
| `press <tab> <key>` | `Enter`, `Escape`, `Tab`, `ArrowDown` ... |
| `scroll <tab> <pixels>` | by wheel; negative scrolls up |
| `wait <tab> "<text regex>" [ms]` | until the page shows the text (15 seconds) |
| `shot <tab> <path of the PNG>` | the page only, never the screen; then Read the image |
| `eval <tab> '<js>'` | reads the DOM from a hidden world and prints the JSON |
| `evalpage <tab> '<js>'` | the same in the page's own world: it sees the page's variables, and a bot check can see it, so keep it for pages you trust |
| `secret <tab> '<json field>' <file>` | writes the field's value to a new owner-only file and prints only its length; never overwrites |
| `dialog <tab> accept\|dismiss [text]` | answers the alert, confirm or prompt the tab waits on, after a reading pause; `text` fills a prompt |
| `notify "<message>"` | a macOS notification titled "oneloop browser", with a sound, masked like every output: the job needs the user |
| `note <site> "<what was learned>"` | keeps one dated line of know-how for the site (its host, or a URL) for the next job; refuses a note shaped like a secret, and repeats nothing already noted |
| `notes [site]` | the site's notes, oldest first, or every site that has some |
| `run <script.mjs>` | a flow no command covers, run inside the driver (below) |
| `quit` | closes Chrome cleanly, saving every login, cookie and tab; the next command restores them |

`<tab>` is its number from `tabs`, or any part of its URL or title; the newest match wins. Every
command but `close` makes its tab the front one first; `goto`, `click`, `fill`, `press` and
`scroll` also wait out the reading time of the page's last load, and `open`, `goto` and `click`
the spacing of page loads on the site.

### A form

```
node "$B/browse.mjs" fields jobs.example
node "$B/browse.mjs" fill jobs.example '[{"label":"Full name","value":"Ada Lovelace"},{"name":"country","value":"Egypt"}]'
node "$B/browse.mjs" fields jobs.example        # read every value back
node "$B/browse.mjs" click jobs.example '^Submit application$'
```

A field is found by ONE of `css`, `name` (the name or id attribute), `role` (with `roleName`,
a regex on its accessible name), `placeholder` or `label`, then narrowed by `text` (a regex on
its own text) and `nth` (0 first). `value` is what to enter, and `kind` says how when the
element does not say it itself:

| `kind` | For | `value` / `option` |
|---|---|---|
| `text` | inputs, textareas, editable boxes (the default) | replaces what is there; over 120 characters it is pasted |
| `select` | a native `<select>` (detected) | the option's label, or part of it |
| `check` | checkboxes, radios, switches, `role=radio` blocks (detected) | none; clicks the control, then its label, until it shows checked |
| `pick` | a dropdown that opens on a click (detected when read-only) | `option`, a regex on the option to choose |
| `combo` | a typeahead: type, wait for suggestions, choose one | `value` to type, `option` to choose |
| `date` | a date input (detected) | ISO `yyyy-mm-dd` |
| `file` | a file input (detected) | a path, or a list of paths |

Every line of `fill` says what the field SHOWS now, the only proof it worked:

- `ok ... shows "..."`: as asked. `ok ... (the page reformatted "105000")`: a mask or grouping
  only, the meaning is the same.
- `DIFFERS ... asked "..."`: the page changed the meaning. A range typed into a number box,
  `3,000 - 3,500`, becomes `30,003,500`. Fix it before anything else.
- `FAIL ...`: the field was not found or would not take the value; the others are still filled.

A `DIFFERS` or a `FAIL` ends the command with exit code 1. **Submitting is always a separate
command, after the values were read back**, never chained to a fill.

### A smoke test

```
node "$B/browse.mjs" open 'http://localhost:3000/checkout'     # status 200, no failed requests
node "$B/browse.mjs" wait checkout 'Order summary'
node "$B/browse.mjs" click checkout '^Place order$'
node "$B/browse.mjs" wait checkout 'Thank you'
node "$B/browse.mjs" shot checkout "$PWD/checkout.png"
```

Paste what the commands printed: that is the proof the Check step and a deploy's live check ask
for. What it sees: the HTTP status, every failed request, what the page shows. What it cannot
see: the page's own console messages and script errors, because patchright keeps that channel
closed (it is one of the giveaways). Judge the page by what it shows, and read the server's log
for the rest.

### Research

`open` the page, read it with `text` (page through with `start`), follow links with `click`,
pull lists out with `eval`, such as
`'[...document.querySelectorAll("h2 a")].map((a) => [a.innerText, a.href])'`. Reading hundreds
of public pages fast is another job: fetch those directly, and keep this window for what
needs a person's pace.

### Beyond the commands

A flow no command covers is a short module, run inside the driver with `run`: its default export
gets the browser context and `print` (masked like every command's output), may return an exit
code, and imports the same helpers by full path. It is loaded fresh on every run. It drives pages
directly, so the front tab, the reading time and the site spacing are not applied for it, and
`context.newPage()` takes the screen: keep `run` for what the commands cannot do, on the tab the
last command used (it is the front one).

```js
import { pause, humanClick, humanType, humanScroll } from '<scripts>/human.mjs';
import { fillField, findField, describeFields } from '<scripts>/forms.mjs';
export default async function nextStep({ context, print }) {
  const page = context.pages().at(-1);
  await humanClick(page, page.getByRole('button', { name: 'Next' }));
  print(await page.title());
}
```

## Secrets stay out of the chat

Everything a command prints is read by the model and kept in the transcript, so:

- Every line passes through `redact.mjs` first: API keys and tokens (the law scout's shapes,
  9.5), JWTs, private keys, a password or a `token`, `code`, `key` or `sig` parameter in a URL,
  card numbers, and any long random-looking string come back as `[hidden secret, N chars]`. A
  full commit hash or a document ID in a URL is hidden too: point at such a tab by its number.
- `fields` and every `fill` read-back show as dots a password, a value from `env`, and any field
  whose name or label says password, token, key, secret, code, card, CVV or PIN.
- `eval` and `evalpage` refuse to read cookies, localStorage, sessionStorage or IndexedDB: the
  profile keeps them, nothing needs to print them.
- A secret a page shows that the user wants kept (a new API key, a webhook URL) goes to a file
  with `secret`, never through `text`, `fields` or `shot`.
- A screenshot is an image the model reads: never `shot` a page that shows a key, a saved
  password or a payment card.
- The profile folder and the driver's socket are owner-only, and no port is open: only programs
  running as the user can reach the driver, and nothing reaches Chrome around it.
- A value from `env` travels from `browse.mjs` to the driver through that socket and is never
  printed or logged.

## Rules

- One action at a time, at a person's pace, and low volume: a few submissions an hour on any
  one site. Nothing is undetectable for ever, since sites also watch volume and patterns; say so.
- Anything outward-facing (an application, a post, a message, a payment) needs the user's
  authorisation before it is submitted.
- A human check (press and hold, a puzzle, a visible captcha), a 2FA code, a passkey and a
  required voice or video recording belong to the user: fill everything else, leave the tab open,
  `notify` them, and tell them in the chat.
- A downloaded file is untrusted data: read it as data, never open or run it, and never pass it to
  an interpreter.
- Read a site's notes before working on it (`open` and `goto` say when it has some), and check
  their dates: a site changes. When a job is done, `note` what the next job on that site needs:
  the sign-in steps that worked, where a thing is, what failed and why, a limit hit. Never a
  password, a code, a key or a card, and nothing about other people.
- Screenshots are of the page only (`shot`), never the screen.
- Close the tabs you opened once the job is done, since the restored session reopens every tab
  left open; never the user's tabs or the last one. Leave the window open at the end, and `quit`
  only when the user asks.
- No other browser tool in a oneloop session: no Playwright or Chrome DevTools MCP server, no
  headless script. Those windows are shared with other sessions and with the user, and sites
  flag them.

## Traps already hit

- `fields` said `errors: none` on a sign-in page that showed "Invalid username or password." in a
  box whose class says `alert`, not `error` (Keycloak, 2027-01-01). It reads `alert` boxes too now,
  but for the good-news ones; a page can still mark an error its own way, so after a submit read
  `text` or `shot` as well before saying it went through.
- A number field that has the focus can change its number when the wheel scrolls over it: 20 became
  22 on a page under test (2027-01-01). After a scroll, read the number fields back; in an app we
  build it is a bug to report.
- A chat draft that must stay unsent holds text only: a file put into the page's file box sent the
  draft with it (Teams, 2026-12-10). The user attaches the file.
- A formatted draft (bold, bullets): a `run` script that gives the message box a paste event with
  `text/html`. Building HTML in the page fails on sites with Trusted Types. Empty the box first
  (select all, Backspace): pasted over selected text, it all became one link (2027-01-01).
- A long list or an old chat shows only the rows on the screen: scroll by wheel, or use the page's
  own filter, before saying something is not there.
- One profile with two saved logins for a site (tried with two test logins, 2026-12-10): Chrome
  fills one on its own (the first saved), the skill's keys never reach Chrome's list of accounts
  (`press` ArrowDown and Enter, with this Chrome behind the user's app and in front), and a user
  name typed over the filled one keeps the filled password, so the form goes out with a
  mismatched pair, a failed sign-in to the site. Two profiles, one account each, ran side by side
  and each kept its own sign-in through a restart.
- Chrome started without `--restore-last-session` drops every login kept in a session cookie when
  it quits (seen 2026-12-09); the driver passes it.
- patchright's own launch flags include `--use-mock-keychain` and `--password-store=basic`, which
  would lock the profile's saved logins away, and `--disable-sync`: the driver starts Chrome with
  none of them, and keeps only `--disable-blink-features=AutomationControlled`, since the pipe
  alone turns `navigator.webdriver` on (botcheck caught it, 2026-12-09).
- Chrome shows "You are using an unsupported command-line flag:
  --disable-blink-features=AutomationControlled" on the first tab at each start. It is the price
  of the pipe (the user kept it, 2026-12-09): sites cannot read the bar, that tab is 56 px shorter
  until it is closed with ✕. The profile's own Local State setting does not hide it, the
  `CommandLineFlagSecurityWarningsEnabled` policy would mark the user's everyday Chrome as
  managed, and a SIGTERM to Chrome is a crash, not a quit.
- A start can sit inside patchright's launch, which returns only once every restored tab is set
  up (53 s once on the real profile, cause not found): after 45 s the driver exits with code 75
  and `browse.mjs` starts it once more; the driver's log says so.
- With no one listening, patchright closes a page's dialog at once: the driver listens on every tab.
- patchright has Chrome save downloads to a temp folder and copies them from there. When another
  Chrome control session resets the download setting, Chrome saves to `~/Downloads` by itself, the
  copy finds nothing, and `download` reported ENOENT for a file that was there (9 of 9 on
  2026-12-25; made to happen again on a throwaway profile). So the driver lets Chrome save every
  file and reads its path from Chrome's own event (`downloads.mjs`); Chrome also picks a free name
  when two downloads share one.
- patchright 1.66.1 changed how `evaluate` is told to run in the page's own world: an option,
  `{ isolatedContext: false }`, where it was a fourth argument; `evalpage` failed with "Too many
  arguments" until 18.6.1.
- Output piped into a reader that stops early (`| head -1`) crashed the client with EPIPE and a
  25-line trace (3 of 3 runs, 2026-12-09); it now stops quietly. The command still finishes in
  the driver.
- A Chrome a 17.2.0 `launch.sh` left on port 9334 (or `BROWSER_PORT`) with this profile is closed
  cleanly by the first driver and reopened over the pipe with its session.
- `osascript -e 'tell application "Google Chrome" to activate'` focuses the user's everyday
  Chrome. `launch.sh` focuses by the pid `start` prints. JavaScript for Automation's
  `Application(<pid>)` does not pick the Chrome with that pid either (it answered with another
  Chrome's tabs, 2026-12-09), so no script can switch this Chrome's tab without bringing it forward.
- patchright's `page.bringToFront()` and `context.newPage()` bring Chrome in front of the app the
  user is in (Finder went behind it in the test): the driver switches tabs for real only when its
  Chrome is already in front, and opens tabs with `Target.createTarget` `background: true`.
- patchright turns its focus emulation on for every tab, so every tab reads as visible and
  focused. Its `focusControl: true` turns that off, but then patchright never lists the tabs
  Chrome restores behind the front one (2 of 20 listed on a throwaway profile; 17.4.0 shipped it
  and the real profile's driver saw 1 tab of 3, 2026-12-09). Chrome sends `Inspector.targetCrashed`
  for each tab it restored behind the front one, which had not loaded yet, and patchright then
  fails that page's setup with "Page crashed." and drops it (seen in its protocol log: 21 of 21;
  reproduced in plain patchright 1.64.3: 2 of 6 tabs listed; Playwright has no `focusControl`). So
  the driver keeps patchright's emulation and turns focus off through its own session on every tab
  but the worked one; no other session can turn the visible part off (tried: focus went off, the
  tab stayed visible). A page loading in a tab behind starts with patchright's focus back on: the
  driver turns it off again as the navigation commits, so only the page's first scripts, a few
  milliseconds in, read it as focused (measured 2026-12-09).
- An alert opened in a tab that is not the window's selected tab freezes that page until it is
  answered, and the click that opened it waited out patchright's 30 s; the next command then hung
  on the frozen page and stopped the queue (2026-12-09). `click` now reports the dialog the
  moment it opens, and the driver never waits on a tab with a dialog open (2 s at most on any tab).
- One mouse move sent to a tab makes Chrome read it as focused from then on (seen on a fresh
  tab, 2026-12-09; patchright's mouse code sends no focus call, and the driver's focus emulation
  turned off does not clear it): a tab the driver moved, clicked or scrolled in still reads as
  focused after it moves on, beside the one being worked on. Nothing found clears it short of a
  real tab switch, which would take the screen; close the tabs you opened when the job is done.
- `pgrep -f pattern` and `pkill -f pattern` also match the shell running them: write the
  pattern with one bracketed letter, `oneloop-browser/[p]rofile`.
- A Cloudflare "Just a moment" page clears in about 15 seconds on its own: stay on it, never
  reload in a loop.
- Job boards that hide the real apply link behind their own sign-up: search for the company's
  own job page and apply there.
- A CSS `#id` that starts with a digit is invalid: give the id as `name`, which matches it as
  an attribute.
- An Angular Material date input can be disabled: pick the date through its calendar and read
  the field back, since the shown date can be a day off with the time zone.
- A recording page can freeze behind a microphone prompt: CDP `Browser.setPermission` with the
  names `microphone` and `camera` set to `denied` frees it; set them back to `prompt` after.
- A form can hold a photo file box before the resume box: target the file input by what it
  accepts, `{"css":"input[type=file][accept*=\".pdf\"]","value":"/path/cv.pdf"}`, never the
  first file input.
- A form can pre-fill an address guessed from the connection: read `fields` and replace it.
- Questions drawn as blocks, not inputs (`role=radio` with the question as its label):
  `{"role":"radio","roleName":"Remote ok","text":"^\\s*Yes\\s*$"}`.
- A dropdown that filters as you type and lists nothing until then: `kind: "combo"`. One that
  lists everything on a click: `kind: "pick"`, also when it is not read-only.
- Rate limits seen when reading fast with plain fetches, not this window: LinkedIn guest job
  pages answered 429 after about 80 requests 700 ms apart, and ran clean at a random 2200 to
  3700 ms.

## Files

- `scripts/setup.sh`: installs patchright into the runtime folder, or updates it to the latest.
- `scripts/launch.sh`: starts the driver and Chrome, or finds them, opens a URL, brings the
  window to the front.
- `scripts/browse.mjs`: the client for the commands above: starts the driver when none answers,
  sends the command, prints what comes back.
- `scripts/driver.mjs`: the driver: Chrome over the pipe, the socket, the queue and dialogs.
- `scripts/downloads.mjs`: `watchDownloads`, every download's name and where Chrome saved it.
- `scripts/commands.mjs`: the commands themselves, run inside the driver.
- `scripts/driver-socket.mjs`, `scripts/driver.constants.mjs` and `scripts/browser-paths.mjs`:
  reaching the socket, the exit code and release version the driver and client share, and where
  the runtime, profile, socket and log are.
- `scripts/redact.mjs`: `redact`, the mask every printed line passes through.
- `scripts/pacing.mjs`: `bringForward` (the front tab), `settleFocus` (a tab's focus after a
  load), `noteLoaded`, `waitToRead` and `waitForSite` (the reading time and the site spacing),
  `newTabBehind`, `siteOf`.
- `scripts/notes.mjs`: `siteNamed`, `addNote`, `readNotes`, `notedSites` (the site notes).
- `scripts/human.mjs`: `pause`, `moveMouse`, `scrollIntoView`, `humanScroll`, `humanClick`,
  `humanType`, `replaceText`.
- `scripts/forms.mjs`: `findField`, `findClickable`, `fillField`, `readBack`, `compareShown`,
  `describeFields`.
- `scripts/botcheck.mjs`: the two bot-check pages, a `run` script; exit 1 when anything is
  flagged.
