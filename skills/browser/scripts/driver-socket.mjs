// Reaching the driver's socket: a connected socket, or null when no driver answers there yet.
import net from 'node:net';

const NOT_ANSWERING = new Set(['ENOENT', 'ECONNREFUSED']);

export function tryConnect(socketPath) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(socketPath);
    socket.once('connect', () => resolve(socket));
    socket.once('error', (err) => (NOT_ANSWERING.has(err.code) ? resolve(null) : reject(err)));
  });
}
