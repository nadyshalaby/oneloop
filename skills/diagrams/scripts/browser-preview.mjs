/**
 * oneloop browser `run` script: drops ~/.local/share/oneloop-diagrams/preview.excalidraw onto the
 * open excalidraw.com tab, as if dragged in. Nothing is uploaded; use it to look before sharing.
 * Copy the file there first, then: node "$B/browse.mjs" run <this file>, then press Shift+Digit1 to fit.
 */
import { readFile } from 'node:fs/promises';

import { PREVIEW_PATH } from './lib/runtime.constants.mjs';

export default async function browserPreview({ context, print }) {
  const page = context.pages().findLast((candidate) => candidate.url().startsWith('https://excalidraw.com'));
  if (!page) {
    print('open https://excalidraw.com/ in the browser first');
    return 1;
  }
  const sceneText = await readFile(PREVIEW_PATH, 'utf8');
  const outcome = await page.evaluate((text) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([text], 'preview.excalidraw', { type: 'application/json' }));
    const target = document.querySelector('.excalidraw-container') ?? document.querySelector('.excalidraw');
    if (!target) return 'no Excalidraw canvas on the page';
    for (const kind of ['dragenter', 'dragover', 'drop']) target.dispatchEvent(new DragEvent(kind, { dataTransfer: transfer, bubbles: true, cancelable: true }));
    return `dropped ${text.length} characters`;
  }, sceneText);
  print(outcome);
  return 0;
}
