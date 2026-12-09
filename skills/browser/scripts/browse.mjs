#!/usr/bin/env node
// One command per browser action on the skill's Chrome, each at human pace. No arguments prints the list.
// A thin client: the driver (driver.mjs) holds Chrome and runs the command. This starts the driver
// when none answers, sends the command through its owner-only socket and prints what comes back,
// already masked by the driver.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { browserPaths } from './browser-paths.mjs';
import { LAUNCH_TIMED_OUT, PLUGIN_VERSION } from './driver.constants.mjs';
import { tryConnect } from './driver-socket.mjs';

const USAGE = `usage: node browse.mjs <command> [tab] [arguments]
  start                              starts Chrome (or finds it running) and prints its pid
  tabs                               every open tab, numbered
  open <url>                         a new tab; prints the status and every failed request
  goto <tab> <url>                   the same in an open tab
  close <tab>                        never the last tab
  text <tab> [start] [length]        the visible text, frames included (4000 characters from 0)
  fields <tab>                       every field, button and error, with what each shows now
  fill <tab> '<json>' | @<json path> [{css|name|role|placeholder|label, value, kind?, option?, text?, nth?, env?}]
  click <tab> "<name regex>" | '<json field>'   a button, link, tab or menu item by name, else any visible text
  download <tab> "<name regex>" | '<json field>'  clicks it and waits until the file is saved in ~/Downloads
  press <tab> <key>                  Enter, Escape, Tab, ArrowDown ...
  scroll <tab> <pixels>              negative scrolls up
  wait <tab> "<text regex>" [ms]     until the page shows the text (15000)
  shot <tab> <png path>              the page only, never the screen
  eval <tab> '<js expression>'       reads the DOM from a hidden world, prints the JSON it returns
  evalpage <tab> '<js expression>'   the same in the page's own world: sees its variables, and a bot check can see it
  secret <tab> '<json field>' <file> saves the field's value to a new owner-only file and prints only its length
  dialog <tab> accept|dismiss [text] answers the alert, confirm or prompt the tab is waiting on
  notify "<message>"                 a macOS notification: the browser needs the user
  note <site> "<what was learned>"   one dated line of know-how kept for the site's next job; never a secret
  notes [site]                       the site's notes, or every site that has some
  run <script.mjs>                  a flow no command covers: its default export gets { context, print }
  quit                               closes Chrome cleanly; the next command restores every tab and login
<tab> is its number from "tabs", or any part of its URL or title; the newest match wins.
fill kinds: text, select, check, pick (a click-to-open dropdown), combo (type, then choose), date, file.
Secret-looking text in anything printed comes back as [hidden secret, N chars].`;

const NEEDED_ARGUMENTS = Object.freeze({ start: 0, tabs: 0, quit: 0, open: 1, run: 1, goto: 2, close: 1, text: 1, fields: 1, fill: 2, click: 2, press: 2, scroll: 2, wait: 2, shot: 2, eval: 2, evalpage: 2, secret: 3, dialog: 2, download: 2, notify: 1, note: 2, notes: 0 });
const START_WAIT_MS = 75000; // a 45 s launch and the close after a timeout; a driver that gives up ends sooner
const POLL_MS = 250;
const DRIVER = fileURLToPath(new URL('./driver.mjs', import.meta.url));

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function lastLogLine(logPath) {
  if (!existsSync(logPath)) return 'it wrote no log';
  return readFileSync(logPath, 'utf8').trim().split('\n').at(-1);
}

async function startDriver(paths, retries = 1) {
  const driver = spawn(process.execPath, [DRIVER], { detached: true, stdio: 'ignore' });
  driver.unref();
  let exitCode = null;
  driver.once('exit', (code) => {
    exitCode = code ?? 1;
  });
  for (let waited = 0; waited < START_WAIT_MS; waited += POLL_MS) {
    const socket = await tryConnect(paths.socket);
    if (socket) return socket;
    if (exitCode !== null) break;
    await wait(POLL_MS);
  }
  if (exitCode === LAUNCH_TIMED_OUT && retries > 0) return startDriver(paths, retries - 1);
  throw new Error(`the browser driver did not start (${paths.log}): ${lastLogLine(paths.log)}`);
}

async function reachDriver(paths) {
  return (await tryConnect(paths.socket)) ?? startDriver(paths);
}

// The values of the "env" variables a fill names, read here, where the caller set them; never printed.
async function secretsFor([command, , source]) {
  if (command !== 'fill') return {};
  const json = source.startsWith('@') ? await readFile(source.slice(1), 'utf8') : source;
  const parsed = JSON.parse(json);
  const names = (Array.isArray(parsed) ? parsed : [parsed]).map((spec) => spec.env).filter(Boolean);
  const missing = names.filter((name) => process.env[name] === undefined);
  if (missing.length) throw new Error(`the environment variable ${missing.join(', ')} is not set`);
  return Object.fromEntries(names.map((name) => [name, process.env[name]]));
}

// A driver started before an update keeps its code until Chrome quits: say so, since a new command
// fails on it with an error that names none of that.
function noteOldDriver(driverVersion) {
  if (!PLUGIN_VERSION || driverVersion === PLUGIN_VERSION) return;
  const running = driverVersion ? `oneloop ${driverVersion}` : 'an older oneloop';
  process.stderr.write(`note: the browser driver still runs ${running} (this client is ${PLUGIN_VERSION}): "quit", then any command, loads the new code\n`);
}

// Print what the driver streams back; the last message carries the exit code.
async function relay(socket, logPath) {
  let driverVersion = null;
  for await (const line of createInterface({ input: socket })) {
    const message = JSON.parse(line);
    if ('driver' in message) driverVersion = message.driver;
    if ('out' in message) process.stdout.write(`${message.out}\n`);
    if ('err' in message) process.stderr.write(`${message.err}\n`);
    if ('exit' in message) {
      noteOldDriver(driverVersion);
      process.exitCode = message.exit;
      return;
    }
  }
  throw new Error(`the browser driver stopped before answering (${logPath}): ${lastLogLine(logPath)}`);
}

async function main(argv) {
  const [command] = argv;
  if (!(command in NEEDED_ARGUMENTS) || argv.length - 1 < NEEDED_ARGUMENTS[command]) {
    process.stdout.write(`${USAGE}\n`);
    process.exitCode = command ? 2 : 0;
    return;
  }
  const paths = browserPaths();
  const request = { argv, cwd: process.cwd(), secrets: await secretsFor(argv) };
  const socket = await reachDriver(paths);
  socket.write(`${JSON.stringify(request)}\n`);
  await relay(socket, paths.log);
}

// A reader that stopped early (| head) closes the pipe: stop quietly, as cat does, with the code so far.
process.stdout.on('error', (err) => {
  if (err.code === 'EPIPE') process.exit(process.exitCode ?? 0);
  process.stderr.write(`error: ${err.message}\n`);
  process.exit(1);
});

main(process.argv.slice(2)).catch((err) => {
  process.stderr.write(`error: ${err.message}\n`);
  process.exitCode = 1;
});
