// Runs a walk where the browser skill can't run (not a Mac, or no driver): it opens a new Chrome with
// the Playwright that the folder it's started from has installed, and no saved logins.
//   node run-walk.mjs <walk.mjs> [--show]
// On a Mac with the browser skill, run the walk with that skill's `browse.mjs run` instead.
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DRIVERS = ['playwright', 'patchright', 'playwright-core', '@playwright/test'];

function findDriver() {
  const { resolve } = createRequire(path.join(process.cwd(), 'walk.js'));
  for (const name of DRIVERS) {
    try {
      return pathToFileURL(resolve(name)).href;
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  }
  return undefined;
}

async function openChrome(chromium, isShown) {
  try {
    return await chromium.launch({ channel: 'chrome', headless: !isShown });
  } catch (error) {
    console.log(`Google Chrome did not open (${error.message.split('\n')[0]}), trying Playwright's own`);
    return chromium.launch({ headless: !isShown });
  }
}

async function run(walk, isShown) {
  const driver = findDriver();
  if (!driver) {
    console.log(`no Playwright in ${process.cwd()}: run "npm install --save-dev playwright" and "npx playwright install chromium" there, or in a folder of your own, and start this from it`);
    return 2;
  }
  const library = await import(driver);
  const chrome = await openChrome(library.chromium ?? library.default.chromium, isShown);
  try {
    const context = await chrome.newContext();
    await context.newPage();
    const { default: walkIt } = await import(pathToFileURL(path.resolve(walk)).href);
    return (await walkIt({ context, print: (line) => console.log(line) })) ?? 0;
  } finally {
    await chrome.close();
  }
}

const [walk, flag] = process.argv.slice(2);
if (walk) {
  process.exitCode = await run(walk, flag === '--show');
} else {
  console.log('usage: node run-walk.mjs <walk.mjs> [--show]');
  process.exitCode = 2;
}
