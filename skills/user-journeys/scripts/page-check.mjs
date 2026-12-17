// Opens the built page in the browser and tries everything on it, at three sizes. Imported by
// source/walks/page.mjs, which holds these two lines and is run with `browse.mjs run`:
//   import { checkPage } from '<scripts>/page-check.mjs';
//   export default (browser) => checkPage(browser, '/full/path/docs/user-journeys');
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SIZES = Object.freeze([['computer', 1440, 900], ['tablet', 820, 1100], ['phone', 390, 844]]);
const PARTS = Object.freeze(['story', 'people', 'funnels', 'map-part', 'first', 'how', 'all', 'notes']);
const SETTLE_MS = 700;

// Runs in the page.
async function findDefects() {
  const content = JSON.parse(document.getElementById('content').textContent);
  const pictures = Object.keys(content.pictures).map((name) => `shots/${name}.jpg`); // the ones that only open on a press too
  const loads = (src) => new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = src;
  });
  const loaded = await Promise.all(pictures.map(loads));
  const links = [...document.querySelectorAll('a[href^="#"]')].map((link) => link.getAttribute('href').slice(1));
  return {
    journeys: document.querySelectorAll('.journey').length,
    pictures: pictures.length,
    missingPictures: pictures.filter((_src, i) => !loaded[i]),
    deadLinks: [...new Set(links.filter((id) => !document.getElementById(id)))],
    leftovers: [...new Set((document.body.innerText.match(/\{\{?\w+\}?\}|\bundefined\b|\[object|\bNaN\b/g) ?? []))],
  };
}

async function tryControls(page) {
  const journey = await page.locator('.journey').first().getAttribute('id');
  const strip = page.locator(`#strip-${journey}`);
  await page.locator(`#${journey} .flow button`).last().click();
  await page.waitForTimeout(SETTLE_MS);
  const isMoved = (await strip.evaluate((element) => Math.abs(element.scrollLeft))) > 0;
  await page.locator(`#${journey} .strip .pic`).first().click();
  const first = await page.locator('#bigcap').innerText();
  const [onward, back] = (await page.evaluate(() => document.dir)) === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  await page.keyboard.press(onward);
  const isTurned = (await page.locator('#bigcap').innerText()) !== first;
  await page.keyboard.press(back);
  const isBack = isTurned && (await page.locator('#bigcap').innerText()) === first;
  await page.keyboard.press('Escape');
  await page.locator(`#v-${journey}-change`).check();
  await page.locator(`#n-${journey}`).fill('A note to keep');
  await page.reload();
  const isKept = (await page.locator(`#v-${journey}-change`).isChecked()) && (await page.locator(`#n-${journey}`).inputValue()) === 'A note to keep';
  await page.evaluate(() => localStorage.removeItem('user-journey-notes'));
  return { 'a step moves the pictures': isMoved, 'the bigger picture turns both ways': isBack, 'notes stay after a reload': isKept };
}

export async function checkPage(browser, folder) {
  const page = browser.context.pages().at(-1);
  const address = pathToFileURL(path.join(folder, 'index.html')).href;
  const views = path.join(folder, 'source', 'evidence', 'page');
  await mkdir(views, { recursive: true });
  let failures = 0;
  const judge = (name, isGood, detail = '') => {
    failures += isGood ? 0 : 1;
    browser.print(`${isGood ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  };
  for (const [name, width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto(address, { waitUntil: 'load' });
    await page.waitForTimeout(SETTLE_MS);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    judge(`${name}: nothing is wider than the screen`, over <= 0, over > 0 ? `${over}px` : '');
    await page.screenshot({ path: path.join(views, `${name}-top.png`) });
    for (const part of PARTS) {
      if (!(await page.locator(`#${part}`).count())) continue;
      await page.evaluate((id) => document.getElementById(id).scrollIntoView(), part);
      await page.waitForTimeout(SETTLE_MS);
      await page.screenshot({ path: path.join(views, `${name}-${part}.png`) });
    }
    await page.evaluate(() => document.querySelector('.journey').scrollIntoView());
    await page.waitForTimeout(SETTLE_MS);
    await page.screenshot({ path: path.join(views, `${name}-journey.png`) });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const theme of ['light', 'dark']) {
    await page.evaluate((name) => { document.documentElement.dataset.theme = name; }, theme);
    await page.screenshot({ path: path.join(views, `whole-${theme}.png`), fullPage: true });
  }
  const defects = await page.evaluate(findDefects);
  judge(`${defects.journeys} journeys are drawn`, defects.journeys > 0);
  judge(`${defects.pictures} pictures load`, !defects.missingPictures.length, defects.missingPictures.join(', '));
  judge('every link leads somewhere', !defects.deadLinks.length, defects.deadLinks.join(', '));
  judge('no unfinished text', !defects.leftovers.length, defects.leftovers.join(', '));
  for (const [name, isGood] of Object.entries(await tryControls(page))) judge(name, isGood);
  browser.print(`pictures of the page to look at: ${views}`);
  return failures ? 1 : 0;
}
