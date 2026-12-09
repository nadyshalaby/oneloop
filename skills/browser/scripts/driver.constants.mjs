// What the driver and its client agree on outside the socket.
import { readFileSync } from 'node:fs';

// The driver's exit code when Chrome did not finish opening in time; the client then starts it once more.
export const LAUNCH_TIMED_OUT = 75;

// The oneloop release these scripts came in (the plugin's package.json), or null when it cannot be read.
function readVersion() {
  try {
    return JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')).version;
  } catch {
    return null;
  }
}

// The driver sends it with every answer: a client from a newer release then knows the running driver
// still has the old code (it keeps it until Chrome quits).
export const PLUGIN_VERSION = readVersion();
