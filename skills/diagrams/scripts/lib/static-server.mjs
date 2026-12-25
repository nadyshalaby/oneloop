import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const LOCAL_HOST = '127.0.0.1';

async function answer(pagePath, request, response) {
  if (new URL(request.url, 'http://local').pathname !== '/') {
    response.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
    return;
  }
  try {
    const page = await readFile(pagePath);
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(page);
  } catch (error) {
    response.writeHead(500, { 'content-type': 'text/plain' }).end(`the page could not be read (${error.code ?? error.name})`);
  }
}

/** Serves one page to this machine only; returns the address to open. */
export async function servePage(pagePath, port) {
  const server = createServer((request, response) => answer(pagePath, request, response));
  server.listen(port, LOCAL_HOST);
  await once(server, 'listening');
  return `http://${LOCAL_HOST}:${port}/`;
}
