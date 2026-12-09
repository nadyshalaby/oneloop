// Page-level pacing, run inside the driver: one tab in front at a time, a reading pause after each
// load, and page loads on one site spaced out, the way one person at one browser goes.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pause } from './human.mjs';

const runFile = promisify(execFile);
const READ_BASE_MS = 1500;
const READ_MS_PER_WORD = 6;
const READ_WORD_CAP = 1500;
const READ_JITTER = 0.25;
const SITE_GAP_MIN_MS = 2200; // LinkedIn guest pages ran clean at 2.2 to 3.7 s apart (SKILL.md, traps)
const SITE_GAP_MAX_MS = 3700;
const FRONT_APP_PID = 'tell application "System Events" to get unix id of first process whose frontmost is true';
const CDP_WAIT_MS = 2000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
const between = (min, max) => min + Math.random() * (max - min);

export function createPacing() {
  return { front: null, focusSessions: new WeakMap(), readyAt: new WeakMap(), lastLoad: new Map() };
}

// The site a URL belongs to (for pacing and site notes): its host without "www.", or null for
// chrome:, about: and file: pages.
export function siteOf(url) {
  if (!URL.canParse(url)) return null;
  const { protocol, hostname } = new URL(url);
  return protocol.startsWith('http') ? hostname.replace(/^www\./, '') : null;
}

// A page finished loading: when a person would have taken it in, and when its site last loaded a page.
export async function noteLoaded(pacing, page) {
  const site = siteOf(page.url());
  if (site) pacing.lastLoad.set(site, Date.now());
  const words = await page.evaluate(() => (document.body?.innerText.match(/\S+/g) ?? []).length).catch(() => 0);
  const readMs = (READ_BASE_MS + Math.min(words, READ_WORD_CAP) * READ_MS_PER_WORD) * between(1 - READ_JITTER, 1 + READ_JITTER);
  pacing.readyAt.set(page, Date.now() + readMs);
}

// Before acting on a page: the reading time since it loaded has passed.
export const waitToRead = (pacing, page) => wait((pacing.readyAt.get(page) ?? 0) - Date.now());

// Before loading a page of a site: the last load on that site is 2.2 to 3.7 s behind.
export async function waitForSite(pacing, url) {
  const last = pacing.lastLoad.get(siteOf(url));
  if (last) await wait(last + between(SITE_GAP_MIN_MS, SITE_GAP_MAX_MS) - Date.now());
}

async function isChromeInFront(chromePid) {
  const answer = await runFile('osascript', ['-e', FRONT_APP_PID]).catch(() => ({ stdout: '' }));
  return Number(answer.stdout.trim()) === chromePid;
}

// A call to a tab that cannot answer (a page frozen in an alert) is given up on after 2 s, so one
// tab never stops the queue.
function withinTime(promise) {
  const late = new Promise((resolve) => setTimeout(() => resolve('late'), CDP_WAIT_MS));
  return Promise.race([promise.catch((err) => err), late]);
}

// The driver's own focus emulation on one tab: on, it reads as focused while it is worked on; off, as
// not focused. patchright's own emulation keeps every tab reading as visible. A tab with a dialog
// open is left alone: its page is frozen until the dialog is answered.
async function emulateFocus(session, page, enabled) {
  if (page.isClosed() || session.dialogs.has(page)) return;
  const sessions = session.pacing.focusSessions;
  if (!sessions.has(page)) sessions.set(page, session.context.newCDPSession(page)); // one session per tab, shared by calls that overlap
  const cdp = await withinTime(sessions.get(page));
  if (cdp instanceof Error) sessions.delete(page); // tried again next time
  if (typeof cdp?.send !== 'function') return;
  await withinTime(cdp.send('Emulation.setFocusEmulationEnabled', { enabled }));
}

// A tab's focus as it should read now: focused only when it is the one being worked on.
export const settleFocus = (session, page) => emulateFocus(session, page, session.pacing.front === page);

// The tab about to be worked on comes to the front: a real tab switch when the driver's Chrome is the
// app in front (it takes the screen from nobody), and the focus moves to it from the last one.
export async function bringForward(session, page) {
  const { pacing } = session;
  if (pacing.front === page) return;
  if (await isChromeInFront(session.chromePid())) {
    await withinTime(page.bringToFront());
    await pause(250, 700);
  }
  if (pacing.front) await emulateFocus(session, pacing.front, false);
  await emulateFocus(session, page, true);
  pacing.front = page;
}

// A new tab made behind the others, so opening one never takes the screen; bringForward shows it.
export async function newTabBehind(context) {
  const cdp = await context.browser().newBrowserCDPSession();
  const created = context.waitForEvent('page', { predicate: (page) => page.url() === 'about:blank' });
  await cdp.send('Target.createTarget', { url: 'about:blank', background: true });
  await cdp.detach();
  return created;
}
