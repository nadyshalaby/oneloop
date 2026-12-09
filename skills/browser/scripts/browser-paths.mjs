// Where the browser skill keeps its runtime, the saved profile, the driver's socket and log, and the site notes.
import os from 'node:os';
import path from 'node:path';

const SOCKET_PATH_LIMIT = 103; // macOS caps a unix socket path at 104 bytes, the last one a NUL

export function browserPaths() {
  const runtime = process.env.BROWSER_RUNTIME || path.join(os.homedir(), '.local/share/oneloop-browser');
  const profile = path.resolve(process.env.BROWSER_PROFILE || path.join(runtime, 'profile'));
  const socket = `${profile}.sock`;
  if (Buffer.byteLength(socket) > SOCKET_PATH_LIMIT) throw new Error(`the profile path is too long for the driver's socket (${socket}): use a shorter BROWSER_PROFILE`);
  return { runtime, profile, socket, log: `${profile}.log`, notes: `${profile}.notes` }; // a throwaway profile keeps its own notes
}
