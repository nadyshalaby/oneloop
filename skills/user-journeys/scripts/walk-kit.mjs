// Walks one journey in the open browser tab: takes each picture, rings the next press in yellow,
// and saves what was on the screen as evidence, so every sentence on the page can be checked
// against it. Imported by a walk, which the browser skill runs (`browse.mjs run <walk>`).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { redact } from '../../browser/scripts/redact.mjs';

const COMPUTER = { width: 1280, height: 800 };
const SETTLE_MS = 450; // the time a menu or a small window takes to finish moving
const PICTURE_QUALITY = 76;
const PRESS_WAIT_MS = 5000;
const RING_ID = 'journey-ring';
const FIRST_ERROR = 400;
const BUILD_TOOL_OVERLAYS = 'nextjs-portal, vite-error-overlay, #webpack-dev-server-client-overlay';

// Runs in the page: every word a person can see or hear on it, with what the fields show.
function readScreen() {
  const isShown = (element) => element.getClientRects().length > 0;
  const fields = [...document.querySelectorAll('input:not([type=password]):not([type=hidden]), textarea, select')].filter(isShown);
  const fieldWords = fields.flatMap((field) => [field.placeholder, field.selectedOptions ? field.selectedOptions[0]?.text : field.value]);
  const names = [...document.querySelectorAll('[aria-label], img[alt]')].filter(isShown).map((element) => element.getAttribute('aria-label') ?? element.alt);
  return [document.body.innerText, ...fieldWords, ...names].filter(Boolean).join(' | ');
}

// Runs in the page.
function drawRing({ box, id }) {
  const ring = document.createElement('div');
  ring.id = id;
  ring.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;border:4px solid #f0b400;border-radius:12px;box-shadow:0 0 0 2px #13232a,0 0 0 9px rgba(255,225,115,.55);left:${box.x - 7}px;top:${box.y - 7}px;width:${box.width + 14}px;height:${box.height + 14}px`;
  document.body.append(ring);
}

const flat = (text) => redact(text).replace(/\s*\n+\s*/g, ' | ').replace(/\s+/g, ' ').trim();

async function findPress(page, press) {
  await press.scrollIntoViewIfNeeded({ timeout: PRESS_WAIT_MS });
  await page.waitForTimeout(SETTLE_MS);
  const box = await press.boundingBox();
  const view = page.viewportSize();
  const isInside = box && box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height;
  if (!isInside) throw new Error('what is pressed next does not fit on the picture: scroll to it, or ring a smaller part of it');
  const name = await press.evaluate((element) => element.getAttribute('aria-label') || element.innerText || element.labels?.[0]?.innerText || element.placeholder || '');
  return { box, name: flat(name) };
}

/** `place` is { id, site, folder }; `act` gets { page, go, snap, size } and does what the person does. */
export async function walkJourney(browser, place, act) {
  const page = browser.context.pages().at(-1);
  const shots = path.join(place.folder, 'shots');
  const evidence = path.join(place.folder, 'source', 'evidence');
  await Promise.all([mkdir(shots, { recursive: true }), mkdir(evidence, { recursive: true })]);
  const pictures = [];
  const failedRequests = [];
  const noteFailure = (response) => {
    if (response.status() >= FIRST_ERROR && response.url().startsWith(place.site)) failedRequests.push(`${response.status()} ${flat(response.url().replace(place.site, ''))}`);
  };

  const size = (width = COMPUTER.width, height = COMPUTER.height) => page.setViewportSize({ width, height });
  const go = async (address) => {
    await page.goto(new URL(address, place.site).href, { waitUntil: 'networkidle' });
    await page.waitForTimeout(SETTLE_MS);
  };
  const snap = async (name, { press, top } = {}) => {
    if (pictures.some((picture) => picture.name === name)) throw new Error(`two pictures are called "${name}"`);
    if (top !== undefined) await page.evaluate((y) => window.scrollTo(0, y), top);
    const next = press ? await findPress(page, press) : await page.waitForTimeout(SETTLE_MS);
    const text = flat(await page.evaluate(readScreen));
    await page.evaluate((overlays) => document.querySelectorAll(overlays).forEach((overlay) => { overlay.style.display = 'none'; }), BUILD_TOOL_OVERLAYS);
    if (next) await page.evaluate(drawRing, { box: next.box, id: RING_ID });
    await page.screenshot({ path: path.join(shots, `${place.id}-${name}.jpg`), type: 'jpeg', quality: PICTURE_QUALITY });
    await page.evaluate((id) => document.getElementById(id)?.remove(), RING_ID);
    pictures.push({ name, address: flat(page.url().replace(place.site, '')), title: flat(await page.title()), pressed: next?.name, ...page.viewportSize(), text, failedRequests: failedRequests.splice(0) });
  };

  page.on('response', noteFailure);
  try {
    await size();
    await act({ page, go, snap, size });
  } catch (error) {
    const stopped = path.join(evidence, `${place.id}-stopped.png`);
    await page.screenshot({ path: stopped });
    browser.print(`STOPPED ${place.id} after picture "${pictures.at(-1)?.name ?? 'none'}": ${error.message.split('\n').slice(0, 3).join(' ')}\nlook at ${stopped}`);
    return 1;
  } finally {
    page.off('response', noteFailure);
  }
  await writeFile(path.join(evidence, `${place.id}.json`), `${JSON.stringify({ journey: place.id, takenAt: new Date().toISOString(), pictures }, null, 2)}\n`);
  browser.print(`ok ${place.id}: ${pictures.length} pictures`);
  for (const picture of pictures) browser.print(`  ${picture.name}  ${picture.address}${picture.pressed ? `  next press: ${picture.pressed.slice(0, 60)}` : ''}${picture.failedRequests.length ? `  FAILED: ${picture.failedRequests.join(', ')}` : ''}`);
  return 0;
}
