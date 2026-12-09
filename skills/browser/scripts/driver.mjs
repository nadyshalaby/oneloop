#!/usr/bin/env node
// The browser skill's driver: one background process per profile. It starts the real Google Chrome
// over a private pipe (no port open on the machine) with the saved profile and its last session,
// and runs the commands browse.mjs sends through an owner-only socket, one at a time.
// Started by browse.mjs when no driver answers; it ends when Chrome closes.
import { execFileSync } from 'node:child_process';
import { appendFileSync, chmodSync, closeSync, existsSync, mkdirSync, openSync, statSync, truncateSync, unlinkSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { browserPaths } from './browser-paths.mjs';
import { runRequest } from './commands.mjs';
import { LAUNCH_TIMED_OUT, PLUGIN_VERSION } from './driver.constants.mjs';
import { createPacing, noteLoaded, settleFocus } from './pacing.mjs';
import { tryConnect } from './driver-socket.mjs';
import { redact } from './redact.mjs';

const OLD_PORT = Number(process.env.BROWSER_PORT || 9334); // 17.2.0 and before: Chrome with an open control port
const LOG_LIMIT = 1024 * 1024;
const CLOSE_WAIT_MS = 15000;
// patchright returns only once every restored tab is set up; the first start on a real profile once sat for 53 s.
const LAUNCH_TIMEOUT_MS = 45000;
const DOWNLOADS = path.join(os.homedir(), 'Downloads');
// The pipe alone sets navigator.webdriver; AutomationControlled off is the one patchright default kept.
const CHROME_FLAGS = Object.freeze(['--remote-debugging-pipe', '--disable-blink-features=AutomationControlled', '--restore-last-session', '--no-first-run', '--no-default-browser-check', '--window-size=1280,900']);

const paths = browserPaths();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (line) => appendFileSync(paths.log, `${new Date().toISOString()} ${redact(line)}\n`, { mode: 0o600 });

// The main Chrome process of each Chrome running with this profile (helpers carry --type=).
function chromePidsOnProfile() {
  const table = execFileSync('ps', ['-axo', 'pid=,args='], { encoding: 'utf8' });
  const flag = `--user-data-dir=${paths.profile}`;
  return table.split('\n').filter((row) => row.includes(flag) && !row.includes('--type=')).map((row) => Number(row.trim().split(/\s+/)[0]));
}

async function untilProfileFree() {
  for (let waited = 0; waited < CLOSE_WAIT_MS; waited += 250) {
    if (chromePidsOnProfile().length === 0) return;
    await wait(250);
  }
  throw new Error(`Chrome still holds ${paths.profile} after ${CLOSE_WAIT_MS / 1000} s`);
}

// One-time move from 17.2.0: a Chrome this profile left on the old open port closes cleanly first.
async function closeOldPortChrome(chromium) {
  const answers = await fetch(`http://127.0.0.1:${OLD_PORT}/json/version`).then(() => true, () => false);
  if (!answers || chromePidsOnProfile().length === 0) return;
  const old = await chromium.connectOverCDP(`http://127.0.0.1:${OLD_PORT}`);
  const cdp = await old.newBrowserCDPSession();
  await cdp.send('Browser.close').catch((err) => log(`old Chrome closed while answering: ${err.message}`));
  await untilProfileFree();
  log(`closed the Chrome left on port ${OLD_PORT}; it reopens over the pipe with its session`);
}

// The first free name in ~/Downloads, claimed at once by creating it empty: a second download at the
// same moment then takes the next name instead of saving over this one.
function claimName(name) {
  const stem = path.parse(name);
  for (let n = 0; ; n += 1) {
    const target = path.join(DOWNLOADS, n ? `${stem.name} (${n})${stem.ext}` : name);
    try {
      closeSync(openSync(target, 'wx'));
      return target;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
  }
}

// A download lands in ~/Downloads under its own name, as Chrome alone would put it; resolves with its path.
async function keepDownload(download) {
  const target = claimName(path.basename(download.suggestedFilename()) || 'download'); // a name, never a path out of the folder
  try {
    await download.saveAs(target);
  } catch (err) {
    unlinkSync(target); // the empty claim of a save that failed
    throw err;
  }
  log(`downloaded ${target}`);
  return target;
}

// Dialogs stay open for the user (a command on that tab says so); downloads are kept; every load
// starts the reading time and the site's spacing, and sets the tab's focus again.
function watchPage(page, session) {
  const { dialogs, pacing } = session;
  page.on('load', () => {
    noteLoaded(pacing, page).catch((err) => log(`a page load was not timed: ${err.message}`));
    settleFocus(session, page).catch((err) => log(`a tab's focus was not set: ${err.message}`));
  });
  page.on('dialog', (dialog) => {
    dialogs.set(page, dialog);
    log(`a dialog (${dialog.type()}) opened on ${page.url()}`);
  });
  page.on('close', () => dialogs.delete(page));
  page.on('download', (download) => {
    const saved = keepDownload(download);
    session.downloads.set(download, saved); // the download command waits on the same save
    saved.catch((err) => log(`a download failed: ${err.message}`));
  });
  page.on('framenavigated', (frame) => {
    if (frame !== page.mainFrame()) return;
    dialogs.delete(page);
    // A new page starts with patchright's focus emulation on: set the tab's own again at once.
    settleFocus(session, page).catch((err) => log(`a tab's focus was not set: ${err.message}`));
  });
}

async function launchChrome() {
  const runtime = path.join(paths.runtime, 'node_modules/patchright/index.mjs');
  const { chromium } = await import(runtime);
  await closeOldPortChrome(chromium);
  const holders = chromePidsOnProfile();
  if (holders.length) throw new Error(`Chrome already runs with ${paths.profile} (pid ${holders.join(', ')}) outside the driver: quit it (Cmd-Q in that window), then run the command again`);
  mkdirSync(paths.profile, { recursive: true, mode: 0o700 });
  chmodSync(paths.profile, 0o700); // the profile holds every login: owner only
  // None of patchright's own flags: its --use-mock-keychain would lock the profile's saved logins away.
  return chromium.launchPersistentContext(paths.profile, {
    channel: 'chrome',
    headless: false,
    viewport: null,
    colorScheme: null,
    ignoreDefaultArgs: true,
    args: [`--user-data-dir=${paths.profile}`, ...CHROME_FLAGS],
    timeout: LAUNCH_TIMEOUT_MS,
    // Not focusControl: with it, patchright never lists the tabs Chrome restores behind the front one.
  });
}

function trimLog() {
  if (existsSync(paths.log) && statSync(paths.log).size > LOG_LIMIT) truncateSync(paths.log, 0);
}

// One request from its JSON line, run in the client's folder so its relative paths mean what they meant there.
async function runInClientFolder(session, line, send) {
  const request = JSON.parse(line);
  process.chdir(request.cwd);
  return runRequest(session, request, send);
}

// Serve one client: read its request line, run it after the ones before it, stream the lines back.
function serveClient(socket, session, queue) {
  const send = (message) => socket.write(`${JSON.stringify(message)}\n`);
  const lines = createInterface({ input: socket });
  lines.once('line', (line) => {
    lines.close();
    queue.run(async () => {
      send({ driver: PLUGIN_VERSION });
      const code = await runInClientFolder(session, line, send).catch((err) => {
        send({ err: `error: ${redact(err.message)}` });
        return 1;
      });
      send({ exit: code });
      await new Promise((resolve) => socket.end(resolve));
    });
  });
}

// Requests run strictly one after another, whichever client sent them.
function createQueue() {
  let tail = Promise.resolve();
  return {
    run: (task) => {
      tail = tail.then(task).catch((err) => log(`a request failed outside its command: ${err.message}`));
    },
  };
}

async function main() {
  mkdirSync(paths.runtime, { recursive: true, mode: 0o700 });
  process.umask(0o077);
  trimLog();
  const other = await tryConnect(paths.socket); // two clients can start a driver at the same moment
  if (other) {
    other.end();
    log('another driver already answers on the socket; this one ends');
    return;
  }
  if (existsSync(paths.socket)) unlinkSync(paths.socket); // left by a driver that died
  const context = await launchChrome();
  const chromePid = chromePidsOnProfile()[0];
  const session = {
    context,
    dialogs: new Map(),
    downloads: new WeakMap(),
    pacing: createPacing(),
    profile: paths.profile,
    chromePid: () => chromePid,
    quit: () => context.close(),
  };
  for (const page of context.pages()) {
    watchPage(page, session);
    settleFocus(session, page).catch((err) => log(`a tab's focus was not set: ${err.message}`));
  }
  context.on('page', (page) => watchPage(page, session));
  const server = net.createServer();
  const queue = createQueue();
  // Chrome closed (quit, or Cmd-Q by hand): no new clients, and the request in flight still gets its answer.
  const finish = () => {
    server.close();
    if (existsSync(paths.socket)) unlinkSync(paths.socket);
    log('Chrome closed; the driver ends');
    queue.run(() => process.exit(0));
  };
  context.on('close', finish);
  server.on('connection', (socket) => serveClient(socket, session, queue));
  server.listen(paths.socket, () => log(`driver ${process.pid} up, Chrome pid ${session.chromePid()}, profile ${paths.profile}`));
  process.on('SIGTERM', () => session.quit());
  process.on('SIGINT', () => session.quit());
}

// A start that timed out: patchright's own clean close gets its chance, then exiting kills a Chrome
// still up, and the client starts the driver once more.
main().catch(async (err) => {
  const timedOut = err.name === 'TimeoutError';
  log(timedOut ? `Chrome did not finish opening its tabs within ${LAUNCH_TIMEOUT_MS / 1000} s` : `the driver could not start: ${err.message}`);
  process.stderr.write(`${redact(err.message)}\n`);
  if (timedOut) await untilProfileFree().catch(() => log('Chrome did not close on its own; the driver closes it as it ends'));
  process.exit(timedOut ? LAUNCH_TIMED_OUT : 1);
});
