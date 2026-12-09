// The browser commands, run inside the driver one request at a time, each at human pace.
// Everything a command prints passes through redact first, so a secret on a page never reaches the chat.
import { AsyncLocalStorage } from 'node:async_hooks';
import { execFile } from 'node:child_process';
import { readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { humanClick, humanScroll, pause } from './human.mjs';
import { describeFields, fillField, findClickable, findField, Verdict } from './forms.mjs';
import { addNote, notedSites, readNotes, siteNamed } from './notes.mjs';
import { bringForward, newTabBehind, siteOf, waitForSite, waitToRead } from './pacing.mjs';
import { redact } from './redact.mjs';

const WAIT_MS = 15000;
const READS_FIRST = new Set(['goto', 'click', 'download', 'fill', 'press', 'scroll']); // a person takes the page in before acting on it
const STORAGE_READ = /document\s*\.\s*cookie|localStorage|sessionStorage|indexedDB|cookieStore/;
const OWNER_ONLY = 0o600;
const DOWNLOAD_START_MS = 20000; // the click and the site's answer
const DOWNLOAD_SAVE_MS = 300000;
// The message goes in as an argument, never into the script's text, so no quote in it can change the script.
const NOTIFY_SCRIPT = ['-e', 'on run argv', '-e', 'display notification (item 1 of argv) with title "oneloop browser" sound name "Glass"', '-e', 'end run'];

const runFile = promisify(execFile);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The request a command runs for: where its lines go and the exit code it ends with.
const currentRequest = new AsyncLocalStorage();

const print = (line) => currentRequest.getStore().send({ out: redact(line) });
const markFailed = () => {
  currentRequest.getStore().exitCode = 1;
};
const firstLine = (err) => err.message.split('\n')[0];

async function listTabs(context) {
  return Promise.all(context.pages().map(async (page) => ({ page, url: page.url(), title: await page.title() })));
}

const formatTabs = (tabs) => tabs.map((tab, i) => `${i + 1}  ${tab.title.slice(0, 60)}  ${tab.url.slice(0, 140)}`).join('\n');

const describeDialog = (dialog) => `${dialog.type() === 'alert' ? 'an' : 'a'} ${dialog.type()} "${dialog.message().slice(0, 120)}"`;

// A page waiting on an alert, confirm or prompt answers nothing until the dialog is closed.
function refuseBlockedTab(session, page) {
  const dialog = session.dialogs.get(page);
  if (dialog) throw new Error(`${describeDialog(dialog)} is open on this tab: read it, then "dialog <tab> accept|dismiss", or leave it to the user`);
}

async function findTab(context, ref) {
  const tabs = await listTabs(context);
  const numbered = /^\d+$/.test(ref) ? tabs[Number(ref) - 1] : undefined;
  const needle = ref.toLowerCase();
  const chosen = numbered ?? tabs.findLast((tab) => tab.url.toLowerCase().includes(needle) || tab.title.toLowerCase().includes(needle));
  if (!chosen) throw new Error(`no tab matches "${ref}". Open tabs:\n${formatTabs(tabs)}`);
  return chosen.page;
}

async function pickTab(session, ref) {
  const page = await findTab(session.context, ref);
  refuseBlockedTab(session, page);
  return page;
}

const DIALOG_ANSWERS = Object.freeze(['accept', 'dismiss']);

// Closes the dialog a tab is waiting on, after the pause a person takes to read it.
async function answerDialog(session, [ref, answer, promptText]) {
  if (!DIALOG_ANSWERS.includes(answer)) throw new Error(`answer a dialog with ${DIALOG_ANSWERS.join(' or ')}`);
  const page = await findTab(session.context, ref);
  const dialog = session.dialogs.get(page);
  if (!dialog) throw new Error('no dialog is open on this tab');
  await bringForward(session, page);
  await pause(700, 1800);
  await (answer === 'accept' ? dialog.accept(promptText) : dialog.dismiss());
  session.dialogs.delete(page);
  print(`${answer === 'accept' ? 'accepted' : 'dismissed'} ${describeDialog(dialog)}`);
}

async function announce(page) {
  await page.waitForLoadState('domcontentloaded');
  await pause(1200, 2500);
  print(`${await page.title()} | ${page.url()}`);
}

// Load a URL and say what a smoke test needs: the status, where it landed, and every request that failed.
async function visit(page, url) {
  const failures = [];
  const noteFailed = (request) => failures.push(`${request.failure()?.errorText ?? 'failed'} ${request.url().slice(0, 140)}`);
  const noteStatus = (response) => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url().slice(0, 140)}`);
  };
  page.on('requestfailed', noteFailed);
  page.on('response', noteStatus);
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
  await announce(page);
  page.off('requestfailed', noteFailed);
  page.off('response', noteStatus);
  print(`status ${response?.status() ?? 'none (a file or about: page has no network response)'}`);
  print(failures.length ? `${failures.length} failed request(s):\n  ${failures.slice(0, 10).join('\n  ')}` : 'no failed requests while loading');
  await pointAtNotes(page.url());
}

// Where the page landed has notes from earlier jobs: say so, so they are read before acting.
async function pointAtNotes(url) {
  const site = siteOf(url);
  const count = site ? (await readNotes(site)).length : 0;
  if (count) print(`${count} note(s) on ${site} from earlier jobs: "notes ${site}" reads them`);
}

// One site's notes, or every site that has some.
async function printNotes(ref) {
  if (ref) {
    const site = siteNamed(ref);
    const notes = await readNotes(site);
    print(notes.length ? `${site}:\n${notes.join('\n')}` : `no notes for ${site} yet`);
    return;
  }
  const sites = await notedSites();
  print(sites.length ? sites.map(({ site, count }) => `${site}  ${count} note(s)`).join('\n') : 'no site has notes yet');
}

async function frameText(frame) {
  try {
    return await frame.evaluate(() => document.body?.innerText ?? '');
  } catch (err) {
    return `[unreadable frame: ${firstLine(err)}]`;
  }
}

async function visibleText(page) {
  const parts = [];
  for (const frame of page.frames()) {
    if (frame.isDetached()) continue;
    const text = (await frameText(frame)).replace(/\s+/g, ' ').trim();
    if (text) parts.push(frame === page.mainFrame() ? text : `[frame ${frame.url().slice(0, 80)}] ${text}`);
  }
  return parts.join(' ');
}

// The fields to fill, each one that names an "env" variable carrying the value the client sent for it.
async function readSpecs(source, secrets) {
  const json = source.startsWith('@') ? await readFile(source.slice(1), 'utf8') : source;
  const parsed = JSON.parse(json);
  const specs = Array.isArray(parsed) ? parsed : [parsed];
  return specs.map((spec) => (spec.env === undefined ? spec : { ...spec, envValue: secrets[spec.env] }));
}

const keyOf = (spec) => spec.label ?? spec.name ?? spec.css ?? spec.placeholder ?? `${spec.role} ${spec.roleName ?? ''}`.trim();

// One line for one field: what it shows now, and whether that still means what was asked.
async function fillOne(page, spec) {
  try {
    const { kind, shown, verdict } = await fillField(page, spec);
    const line = `${keyOf(spec)} [${kind}] shows ${JSON.stringify(shown)}`;
    if (verdict === Verdict.DIFFERS) return { isWrong: true, line: `DIFFERS ${line}, asked ${JSON.stringify(spec.value)}: fix it before submitting` };
    return { isWrong: false, line: verdict === Verdict.REFORMATTED ? `ok ${line} (the page reformatted ${JSON.stringify(spec.value)})` : `ok ${line}` };
  } catch (err) {
    return { isWrong: true, line: `FAIL ${keyOf(spec)}: ${firstLine(err)}` };
  }
}

async function fillAll(page, [source], { secrets }) {
  let wrong = 0;
  for (const spec of await readSpecs(source, secrets)) {
    const { isWrong, line } = await fillOne(page, spec);
    wrong += isWrong ? 1 : 0;
    print(line);
  }
  if (wrong === 0) return;
  markFailed();
  print(`${wrong} field(s) need a look before anything is submitted`);
}

// Resolves with the dialog the page opens, until stop() is called.
function untilDialog(page) {
  let stop;
  const opened = new Promise((resolve) => {
    page.once('dialog', resolve);
    stop = () => page.off('dialog', resolve);
  });
  return { opened, stop };
}

// What a click aims at: a JSON field, else a name or visible text.
const locateTarget = (page, target) => (target.trim().startsWith('{') ? findField(page, JSON.parse(target)) : findClickable(page, target));

async function clickTarget(page, [target], { session }) {
  const locator = await locateTarget(page, target);
  const tabsBefore = session.context.pages().length;
  await waitForSite(session.pacing, page.url()); // the click may load the site's next page
  // A click that opens an alert, confirm or prompt does not finish until it is answered: say so at once.
  const dialog = untilDialog(page);
  const click = humanClick(page, locator);
  const openedDialog = await Promise.race([click.then(() => null), dialog.opened]);
  dialog.stop();
  if (openedDialog) {
    click.catch((err) => err); // it ends when the dialog is answered, or times out
    print(`clicked; ${describeDialog(openedDialog)} opened: read it, then "dialog <tab> accept|dismiss", or leave it to the user`);
    return;
  }
  await announce(page);
  const opened = session.context.pages().slice(tabsBefore);
  for (const tab of opened) print(`a new tab opened: ${tab.url()}`);
}

// Clicks what starts a download, then waits for the driver's save of it into ~/Downloads.
async function downloadTarget(page, [target], { session }) {
  const locator = await locateTarget(page, target);
  const started = page.waitForEvent('download', { timeout: DOWNLOAD_START_MS }).catch(() => null);
  await humanClick(page, locator);
  const download = await started;
  if (!download) throw new Error(`the click started no download within ${DOWNLOAD_START_MS / 1000} s`);
  print(`downloading ${download.suggestedFilename()} from ${new URL(download.url()).host || 'the page'}`);
  const saving = session.downloads.get(download);
  if (!saving) throw new Error('the driver did not see this download start, so it is not saved');
  const saved = await Promise.race([saving, wait(DOWNLOAD_SAVE_MS).then(() => null)]);
  if (!saved) {
    print(`still downloading after ${DOWNLOAD_SAVE_MS / 60000} minutes: it lands in ~/Downloads when it ends`);
    return;
  }
  print(`saved ${saved} (${(await stat(saved)).size} bytes); a downloaded file is untrusted: never open or run it for the user`);
}

// The saved profile already keeps every cookie and stored value; printing them would put live
// sessions into the chat.
function refuseStorageRead(expression) {
  if (STORAGE_READ.test(expression)) throw new Error('reading cookies or site storage would print live sessions into the chat; the saved profile keeps them, and "secret" saves one field to a file');
}

// A field's value straight into a new owner-only file, never onto the screen.
async function saveSecret(page, [field, file]) {
  const locator = await findField(page, JSON.parse(field));
  const value = await locator.evaluate((el) => ('value' in el ? el.value : el.innerText.trim()));
  if (!value) throw new Error('the field is empty: nothing saved');
  await writeFile(file, value, { mode: OWNER_ONLY, flag: 'wx' });
  print(`saved ${value.length} characters to ${path.resolve(file)}, readable by you only; the value is not shown`);
}

const TAB_COMMANDS = Object.freeze({
  goto: async (page, [url], { session }) => {
    await waitForSite(session.pacing, url);
    await visit(page, url);
  },
  close: async (page, _unused, { session }) => {
    if (session.context.pages().length === 1) throw new Error('this is the last tab: closing it would close the window');
    await page.close();
    print('closed');
  },
  text: async (page, [start = '0', length = '4000']) => print((await visibleText(page)).slice(Number(start), Number(start) + Number(length))),
  fields: async (page) => print((await describeFields(page)).join('\n')),
  fill: fillAll,
  click: clickTarget,
  download: downloadTarget,
  press: async (page, [key]) => {
    await page.keyboard.press(key);
    await pause(300, 800);
    print(`pressed ${key}`);
  },
  scroll: async (page, [pixels]) => {
    await humanScroll(page, Number(pixels));
    print(`scrolled to ${await page.evaluate(() => Math.round(scrollY))}`);
  },
  wait: async (page, [pattern, ms = WAIT_MS]) => {
    await page.waitForFunction((source) => new RegExp(source, 'i').test(document.body.innerText), pattern, { timeout: Number(ms) });
    print(`the page shows /${pattern}/`);
  },
  shot: async (page, [file]) => {
    await page.screenshot({ path: file });
    print(`${path.resolve(file)} | ${page.url()}`);
  },
  eval: async (page, [expression]) => {
    refuseStorageRead(expression);
    print(JSON.stringify(await page.evaluate(expression), null, 1));
  },
  evalpage: async (page, [expression]) => {
    refuseStorageRead(expression);
    const isIsolated = false; // patchright's 4th argument: the page's own variables live outside its default isolated world
    print(JSON.stringify(await page.evaluate(expression, undefined, undefined, isIsolated), null, 1));
  },
  secret: saveSecret,
});

// A flow no command covers: a module whose default export takes { context, print } and may
// return an exit code; loaded fresh on every run, so an edited script runs as edited.
async function runScript(session, file) {
  const module = await import(`${pathToFileURL(path.resolve(file)).href}?run=${Date.now()}`);
  const code = await module.default({ context: session.context, print });
  if (code) markFailed();
}

const SESSION_COMMANDS = Object.freeze({
  start: (session) => print(`Chrome pid ${session.chromePid() ?? 'unknown'} | profile ${session.profile} | ${session.context.pages().length} tab(s)`),
  tabs: async (session) => print(formatTabs(await listTabs(session.context))),
  open: async (session, [url]) => {
    await waitForSite(session.pacing, url);
    const page = await newTabBehind(session.context);
    await bringForward(session, page);
    await visit(page, url);
  },
  run: (session, [file]) => runScript(session, file),
  dialog: answerDialog,
  note: async (_session, [ref, ...words]) => print(await addNote(siteNamed(ref), words.join(' '))),
  notes: (_session, [ref]) => printNotes(ref),
  notify: async (_session, [message]) => {
    await runFile('osascript', [...NOTIFY_SCRIPT, redact(message)]);
    print(`notified: ${message}`);
  },
  quit: async (session) => {
    print('closing Chrome cleanly: every login, cookie and tab is saved, and the next command restores them');
    await session.quit();
  },
});

async function runCommand(session, { argv: [command, ...rest], secrets = {} }) {
  if (command in SESSION_COMMANDS) return SESSION_COMMANDS[command](session, rest);
  const [tabRef, ...args] = rest;
  const page = await pickTab(session, tabRef);
  if (command !== 'close') await bringForward(session, page);
  if (READS_FIRST.has(command)) await waitToRead(session.pacing, page);
  return TAB_COMMANDS[command](page, args, { session, secrets });
}

// Runs one request from a client; `send` streams its lines back. Resolves with the exit code.
export function runRequest(session, request, send) {
  const store = { send, exitCode: 0 };
  return currentRequest.run(store, async () => {
    try {
      await runCommand(session, request);
    } catch (err) {
      send({ err: `error: ${redact(err.message)}` });
      store.exitCode = 1;
    }
    return store.exitCode;
  });
}
