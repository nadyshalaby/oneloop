import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const LOCAL_HOST = '127.0.0.1';
const CONTENT_TYPES = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

function fileFor(folder, requestUrl) {
  const path = normalize(decodeURIComponent(new URL(requestUrl, 'http://local').pathname));
  const file = join(folder, path === sep ? 'index.html' : path);
  return file.startsWith(folder + sep) ? file : null;
}

async function answer(folder, request, response) {
  const file = fileFor(folder, request.url);
  try {
    if (!file) throw new URIError(request.url);
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch (error) {
    response.writeHead(404, { 'content-type': 'text/plain' }).end(`not found (${error.code ?? error.name})`);
  }
}

/** Serves one folder to this machine only; returns the address to open. */
export async function serveFolder(folder, port) {
  const server = createServer((request, response) => answer(folder, request, response));
  server.listen(port, LOCAL_HOST);
  await once(server, 'listening');
  return `http://${LOCAL_HOST}:${port}/`;
}
