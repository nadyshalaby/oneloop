// Walks one journey in the open browser tab: takes each picture, rings the next press in yellow,
// and saves what was on the screen as evidence, so every sentence on the page can be checked
// against it. A screen that isn't built yet is a page in source/sketch/, walked the same way: its
// pictures are stamped and marked as sketches, whatever the walk says. Imported by a walk, which the
// browser skill runs (`browse.mjs run <walk>`), or run-walk.mjs where that skill can't run.
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { redact } from '../../browser/scripts/redact.mjs';

const COMPUTER = { width: 1280, height: 800 };
const SETTLE_MS = 450; // the time a menu or a small window takes to finish moving
const PICTURE_QUALITY = 76;
const PRESS_WAIT_MS = 5000;
const DRAWN = 'data-journey-drawn'; // on everything this kit adds to a screen for its picture
const STAMP = 'Sketch, not built yet';
const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const SKETCH_KIT = ['sketch.css', 'sketch.js'];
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

// Runs in the page. A popover, so it lies over an open window of the app too.
function drawOver({ words, style, mark }) {
  const layer = document.createElement('div');
  layer.popover = 'manual';
  layer.setAttribute(mark, '');
  layer.textContent = words;
  layer.style.cssText = `position:fixed;inset:auto;margin:0;box-sizing:border-box;pointer-events:none;${style}`;
  document.body.append(layer);
  layer.showPopover();
}

const ringAround = (box) => ({
  words: '',
  mark: DRAWN,
  style: `padding:0;background:none;overflow:visible;border:4px solid #f0b400;border-radius:12px;box-shadow:0 0 0 2px #13232a,0 0 0 9px rgba(255,225,115,.55);left:${box.x - 7}px;top:${box.y - 7}px;width:${box.width + 14}px;height:${box.height + 14}px`,
});

const stampWith = (words) => ({
  words,
  mark: DRAWN,
  style: 'width:max-content;height:auto;padding:4px 12px;border:2px dashed #7a4b00;border-radius:8px;background:#ffe9b8;color:#4a2d00;font:600 13px/1.4 system-ui,sans-serif;inset-inline-start:12px;bottom:var(--stamp-bottom,12px)',
});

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

/**
 * `place` is { id, site, folder }, and `stamp` when the page isn't in English. `act` gets
 * { page, go, sketch, snap, size } and does what the person does: `go` opens an address of the app,
 * `sketch` a page of source/sketch/.
 */
export async function walkJourney(browser, place, act) {
  const page = browser.context.pages().at(-1);
  const drawings = path.join(place.folder, 'source', 'sketch');
  const drawingsAt = `${pathToFileURL(drawings).href}/`;
  const shots = path.join(place.folder, 'shots');
  const evidence = path.join(place.folder, 'source', 'evidence');
  await Promise.all([mkdir(shots, { recursive: true }), mkdir(evidence, { recursive: true })]);
  const pictures = [];
  const failedRequests = [];
  const noteFailure = (response) => {
    if (response.status() >= FIRST_ERROR && place.site && response.url().startsWith(place.site)) failedRequests.push(`${response.status()} ${flat(response.url().replace(place.site, ''))}`);
  };

  const size = (width = COMPUTER.width, height = COMPUTER.height) => page.setViewportSize({ width, height });
  const go = async (address) => {
    await page.goto(new URL(address, place.site).href, { waitUntil: 'networkidle' });
    await page.waitForTimeout(SETTLE_MS);
  };
  const sketch = async (file) => {
    await mkdir(path.join(drawings, 'kit'), { recursive: true });
    await Promise.all(SKETCH_KIT.map((part) => copyFile(path.join(ASSETS, part), path.join(drawings, 'kit', part))));
    await page.goto(new URL(file, drawingsAt).href, { waitUntil: 'networkidle' });
    await page.waitForTimeout(SETTLE_MS);
  };
  const snap = async (name, { press, top } = {}) => {
    if (pictures.some((picture) => picture.name === name)) throw new Error(`two pictures are called "${name}"`);
    if (page.url().startsWith('chrome-error:')) throw new Error(`the screen for picture "${name}" did not open: the last press leads to a page that isn't there`);
    const isSketch = page.url().startsWith(drawingsAt);
    if (top !== undefined) await page.evaluate((y) => window.scrollTo(0, y), top);
    const next = press ? await findPress(page, press) : await page.waitForTimeout(SETTLE_MS);
    const text = flat(await page.evaluate(readScreen));
    await page.evaluate((overlays) => document.querySelectorAll(overlays).forEach((overlay) => { overlay.style.display = 'none'; }), BUILD_TOOL_OVERLAYS);
    if (isSketch) await page.evaluate(drawOver, stampWith(place.stamp ?? STAMP));
    if (next) await page.evaluate(drawOver, ringAround(next.box));
    await page.screenshot({ path: path.join(shots, `${place.id}-${name}.jpg`), type: 'jpeg', quality: PICTURE_QUALITY });
    await page.evaluate((mark) => document.querySelectorAll(`[${mark}]`).forEach((layer) => layer.remove()), DRAWN);
    const address = flat(page.url().replace(isSketch ? drawingsAt : place.site, ''));
    pictures.push({ name, address, ...(isSketch ? { sketch: true } : {}), title: flat(await page.title()), pressed: next?.name, ...page.viewportSize(), text, failedRequests: failedRequests.splice(0) });
  };

  page.on('response', noteFailure);
  try {
    await size();
    await act({ page, go, sketch, snap, size });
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
  for (const picture of pictures) browser.print(`  ${picture.name}  ${picture.sketch ? 'SKETCH ' : ''}${picture.address}${picture.pressed ? `  next press: ${picture.pressed.slice(0, 60)}` : ''}${picture.failedRequests.length ? `  FAILED: ${picture.failedRequests.join(', ')}` : ''}`);
  return 0;
}
