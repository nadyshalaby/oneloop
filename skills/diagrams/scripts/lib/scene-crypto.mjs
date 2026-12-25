import { deflateSync, inflateSync } from 'node:zlib';

import { ShareLinkError } from './share-link-error.mjs';

/**
 * The byte format of an excalidraw.com share link, copied from compressData / decompressData in
 * packages/excalidraw/data/encode.ts and encryption.ts: chunks joined with a 4-byte version and
 * 4-byte big-endian lengths; scene zlib-deflated (pako@1) then AES-GCM-128 encrypted.
 */
const CONCAT_VERSION = 1;
const SIZE_BYTES = 4;
const IV_BYTES = 12;
const KEY_BITS = 128;
const ENCODING_INFO = { version: 2, compression: 'pako@1', encryption: 'AES-GCM' };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Joins chunks the way Excalidraw's concatBuffers does. */
export function concatBuffers(chunks) {
  const total = SIZE_BYTES + chunks.reduce((sum, chunk) => sum + SIZE_BYTES + chunk.byteLength, 0);
  const joined = new Uint8Array(total);
  const view = new DataView(joined.buffer);
  view.setUint32(0, CONCAT_VERSION);
  let cursor = SIZE_BYTES;
  for (const chunk of chunks) {
    view.setUint32(cursor, chunk.byteLength);
    joined.set(chunk, cursor + SIZE_BYTES);
    cursor += SIZE_BYTES + chunk.byteLength;
  }
  return joined;
}

/** Splits bytes made by concatBuffers back into their chunks. */
export function splitBuffers(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0) > CONCAT_VERSION) throw new ShareLinkError('the shared file uses a newer Excalidraw format');
  const chunks = [];
  let cursor = SIZE_BYTES;
  while (cursor < bytes.byteLength) {
    const size = view.getUint32(cursor);
    chunks.push(bytes.slice(cursor + SIZE_BYTES, cursor + SIZE_BYTES + size));
    cursor += SIZE_BYTES + size;
  }
  return chunks;
}

function importKey(key, usage) {
  const jwk = { alg: 'A128GCM', ext: true, k: key, key_ops: ['encrypt', 'decrypt'], kty: 'oct' };
  return crypto.subtle.importKey('jwk', jwk, { name: 'AES-GCM', length: KEY_BITS }, false, [usage]);
}

/** Locks a scene for upload. Returns the bytes to POST and the key that goes after the # in the link. */
export async function encryptScene(sceneJson) {
  const generated = await crypto.subtle.generateKey({ name: 'AES-GCM', length: KEY_BITS }, true, ['encrypt', 'decrypt']);
  const { k: key } = await crypto.subtle.exportKey('jwk', generated);
  const contents = concatBuffers([encoder.encode(JSON.stringify(null)), encoder.encode(sceneJson)]);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, generated, deflateSync(contents)));
  return { payload: concatBuffers([encoder.encode(JSON.stringify(ENCODING_INFO)), iv, locked]), key };
}

/** Opens bytes from the share backend with the link's key and returns the scene JSON text. */
export async function decryptScene(payload, key) {
  const [encodingBytes, iv, locked] = splitBuffers(payload);
  const encoding = JSON.parse(decoder.decode(encodingBytes));
  if (encoding.encryption !== 'AES-GCM') throw new ShareLinkError(`unexpected encryption "${encoding.encryption}"`);
  const opened = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await importKey(key, 'decrypt'), locked);
  const [, sceneBytes] = splitBuffers(new Uint8Array(inflateSync(new Uint8Array(opened))));
  return decoder.decode(sceneBytes);
}
