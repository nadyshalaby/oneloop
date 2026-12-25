#!/usr/bin/env node
/**
 * Uploads an Excalidraw file to excalidraw.com the way its "Share > Export to link" does, reads it
 * back to prove the link opens, and prints the link on the last line.
 * The scene is encrypted here first; the key lives only after the # in the link, so the server
 * stores bytes it can't read. Anyone holding the link can open the drawing and edit their own copy.
 * usage: node share.mjs <name.excalidraw>
 */
import { readFile } from 'node:fs/promises';

import { SHARE_APP_URL, SHARE_GET_URL, SHARE_POST_URL } from './lib/excalidraw.constants.mjs';
import { decryptScene, encryptScene } from './lib/scene-crypto.mjs';
import { ShareLinkError } from './lib/share-link-error.mjs';

const USAGE = 'usage: node share.mjs <name.excalidraw>';

/** The file as JSON, with a missing file or broken JSON turned into a plain ShareLinkError. */
async function readJson(filePath) {
  const text = await readFile(filePath, 'utf8').catch((cause) => {
    throw new ShareLinkError(`cannot read ${filePath} (${cause.code ?? cause.message})`, { cause });
  });
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new ShareLinkError(`${filePath} is not an Excalidraw file (not JSON)`, { cause });
  }
}

async function readScene(filePath) {
  const scene = await readJson(filePath);
  if (scene?.type !== 'excalidraw' || !Array.isArray(scene.elements)) throw new ShareLinkError(`${filePath} is not an Excalidraw file`);
  const elements = scene.elements.filter((element) => !element.isDeleted);
  if (elements.some((element) => element.type === 'image')) console.warn('warning: images are not uploaded, they will show as empty boxes');
  const appState = { viewBackgroundColor: scene.appState?.viewBackgroundColor ?? '#ffffff', gridSize: scene.appState?.gridSize ?? null };
  return { type: 'excalidraw', version: 2, source: 'https://excalidraw.com', elements, appState };
}

async function upload(payload) {
  const response = await send(SHARE_POST_URL, { method: 'POST', body: payload });
  const answer = await response.json().catch((cause) => {
    throw new ShareLinkError(`excalidraw.com answered ${response.status} without JSON`, { cause });
  });
  if (answer.id) return answer.id;
  if (answer.error_class === 'RequestTooLargeError') throw new ShareLinkError('the drawing is too big for a share link');
  throw new ShareLinkError(`excalidraw.com refused the upload (${response.status}): ${JSON.stringify(answer).slice(0, 200)}`);
}

/** fetch, with a network failure (no internet, DNS, refused) turned into a plain ShareLinkError. */
async function send(url, init) {
  try {
    return await fetch(url, init);
  } catch (cause) {
    const reason = cause.cause?.code ?? cause.cause?.message ?? cause.message;
    throw new ShareLinkError(`could not reach ${new URL(url).host} (${reason})`, { cause });
  }
}

async function readBack(id, key) {
  const response = await send(`${SHARE_GET_URL}${id}`);
  if (!response.ok) throw new ShareLinkError(`reading the link back failed with ${response.status}`);
  const scene = JSON.parse(await decryptScene(new Uint8Array(await response.arrayBuffer()), key));
  return scene.elements.length;
}

async function share(filePath) {
  const scene = await readScene(filePath);
  const { payload, key } = await encryptScene(JSON.stringify(scene));
  const id = await upload(payload);
  const count = await readBack(id, key);
  if (count !== scene.elements.length) throw new ShareLinkError(`sent ${scene.elements.length} elements but the link holds ${count}`);
  console.log(`checked: the link opens and holds all ${count} elements (${payload.byteLength} bytes, encrypted)`);
  console.log(`${SHARE_APP_URL}#json=${id},${key}`);
}

const [filePath] = process.argv.slice(2);
if (!filePath) {
  console.error(USAGE);
  process.exit(2);
}
try {
  await share(filePath);
} catch (error) {
  if (!(error instanceof ShareLinkError)) throw error;
  console.error(`share failed: ${error.message}`);
  process.exit(1);
}
