import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { RUNTIME_FOLDER } from './runtime.constants.mjs';

const SHEET_URL = 'https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;800&family=Overpass+Mono:wght@400;600&display=swap';
/** Google sends the small woff2 files only to a browser it knows. */
const BROWSER_NAME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const FETCH_LIMIT_MS = 10_000;
const SAVED_LETTERS = join(RUNTIME_FOLDER, 'page-letters.css');
const LATIN_FACE = /\/\* latin \*\/\s*@font-face \{([^}]*)\}/g;

async function fetchOk(url) {
  const answer = await fetch(url, { headers: { 'user-agent': BROWSER_NAME }, signal: AbortSignal.timeout(FETCH_LIMIT_MS) });
  if (!answer.ok) throw new DOMException(`${url} answered ${answer.status}`, 'NetworkError');
  return answer;
}

/** One entry per font file: Google lists the same file once for each weight. */
function filesIn(sheet) {
  const files = new Map();
  for (const [, face] of sheet.matchAll(LATIN_FACE)) {
    const url = face.match(/url\(([^)]+)\)/)[1];
    const weight = Number(face.match(/font-weight: (\d+)/)[1]);
    const file = files.get(url) ?? { url, family: face.match(/font-family: '([^']+)'/)[1], weights: [] };
    file.weights.push(weight);
    files.set(url, file);
  }
  return [...files.values()];
}

async function faceOf({ url, family, weights }) {
  const letters = Buffer.from(await (await fetchOk(url)).arrayBuffer()).toString('base64');
  return `@font-face { font-family: '${family}'; font-weight: ${Math.min(...weights)} ${Math.max(...weights)}; src: url(data:font/woff2;base64,${letters}) format('woff2'); }`;
}

async function downloadLetters() {
  const files = filesIn(await (await fetchOk(SHEET_URL)).text());
  if (files.length === 0) throw new DOMException('Google Fonts sent no Latin letters', 'NotFoundError');
  const css = (await Promise.all(files.map(faceOf))).join('\n');
  await mkdir(RUNTIME_FOLDER, { recursive: true });
  await writeFile(SAVED_LETTERS, css);
  return css;
}

/**
 * The explorer's fonts as CSS with the letters inside, so a page needs no internet. Downloaded once and
 * kept beside the packages. With no internet the first time it is empty: { css, problem }.
 */
export async function pageLetters() {
  try {
    return { css: await readFile(SAVED_LETTERS, 'utf8'), problem: '' };
  } catch (missing) {
    if (missing.code !== 'ENOENT') throw missing;
  }
  try {
    return { css: await downloadLetters(), problem: '' };
  } catch (error) {
    return { css: '', problem: error.message };
  }
}
