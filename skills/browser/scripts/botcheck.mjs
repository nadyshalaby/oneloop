// Proves the driver's Chrome looks normal on two public bot-detection pages, one line per check.
// Run it through the driver: node browse.mjs run <scripts>/botcheck.mjs; exit code 1 when anything is flagged.
import { newTabBehind } from './pacing.mjs';

const REBROWSER = 'https://bot-detector.rebrowser.net/';
const SANNYSOFT = 'https://bot.sannysoft.com/';

async function rebrowserProblems(page, print) {
  await page.goto(REBROWSER, { waitUntil: 'load' });
  await page.waitForTimeout(6000);
  const rows = (await page.evaluate(() => document.body.innerText)).split('\n').filter((line) => /^[🟢🔴🟡⚪️]/u.test(line.trim()));
  rows.forEach((row) => print(`rebrowser ${row.trim().slice(0, 110)}`));
  return rows.filter((row) => /🔴|🟡/u.test(row)).length;
}

async function sannysoftProblems(page, print) {
  await page.goto(SANNYSOFT, { waitUntil: 'load' });
  await page.waitForTimeout(5000);
  const fails = await page.$$eval('td', (cells) => cells.filter((td) => /failed/i.test(td.className) || /^failed$/i.test(td.textContent.trim())).map((td) => td.parentElement.innerText.replace(/\s+/g, ' ').slice(0, 100)));
  fails.forEach((fail) => print(`sannysoft FAIL ${fail}`));
  return fails.length;
}

// A tab made behind the others, so the check never takes the screen, that reads as the front one,
// as every command's tab does.
async function checkTab(context) {
  const page = await newTabBehind(context);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  return page;
}

export default async function botcheck({ context, print }) {
  const page = await checkTab(context);
  const problems = (await rebrowserProblems(page, print)) + (await sannysoftProblems(page, print));
  print(problems ? `NOT CLEAN: ${problems} problem(s)` : 'CLEAN: no automation flag, no leaks, normal Chrome');
  await page.close();
  return problems ? 1 : 0;
}
