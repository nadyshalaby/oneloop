import { homedir } from 'node:os';
import { join } from 'node:path';

/** Where setup.sh installs the packages: outside the plugin, whose folder every update replaces. */
export const RUNTIME_FOLDER = process.env.DIAGRAMS_RUNTIME || join(homedir(), '.local/share/oneloop-diagrams');

/** The drawing browser-preview.mjs drops onto excalidraw.com. */
export const PREVIEW_PATH = join(RUNTIME_FOLDER, 'preview.excalidraw');
