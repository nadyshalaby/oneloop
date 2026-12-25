import { PALETTE_NAMES } from './picture.constants.mjs';

const FONT_SHEET = 'link[href^="https://fonts.googleapis.com/"]';
const LATIN_FACE = /\/\* latin \*\/\s*(@font-face \{[^}]*\})/g;
const FACE_URL = /url\((https:[^)]+)\)/;
const FETCH_LIMIT_MS = 8000;

/** The page's colours as plain values, in the light or dark look the reader sees. */
function readPalette() {
  const probe = document.body.appendChild(document.createElement('i'));
  const palette = Object.fromEntries(
    PALETTE_NAMES.map((name) => {
      probe.style.color = `var(--${name})`;
      return [name, getComputedStyle(probe).color];
    }),
  );
  probe.remove();
  return palette;
}

async function fetchOk(url) {
  const answer = await fetch(url, { signal: AbortSignal.timeout(FETCH_LIMIT_MS) });
  if (!answer.ok) throw new DOMException(`${url} answered ${answer.status}`, 'NetworkError');
  return answer;
}

async function dataUrlOf(url) {
  const reader = new FileReader();
  const blob = await (await fetchOk(url)).blob();
  return new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function embeddedFaces(sheetUrl) {
  const sheet = await (await fetchOk(sheetUrl)).text();
  const faces = [...sheet.matchAll(LATIN_FACE)].map((match) => match[1]);
  const urls = [...new Set(faces.map((face) => face.match(FACE_URL)?.[1]).filter(Boolean))];
  const inlined = new Map(await Promise.all(urls.map(async (url) => [url, await dataUrlOf(url)])));
  return faces.map((face) => face.replace(FACE_URL, (_whole, url) => `url(${inlined.get(url)})`)).join('\n');
}

/** Colours and letters for a picture. Offline there are no letters to put in, and hasFonts says so. */
export async function readLook() {
  const palette = readPalette();
  try {
    const fontCss = await embeddedFaces(document.querySelector(FONT_SHEET).href);
    return { palette, fontCss, hasFonts: fontCss !== '' };
  } catch (error) {
    return { palette, fontCss: '', hasFonts: false, reason: String(error) };
  }
}
