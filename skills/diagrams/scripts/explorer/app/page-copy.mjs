import { jsonForScript } from './dom.mjs';

/** The page as it was opened, kept before anything is drawn into it. */
const openedPage = document.documentElement.cloneNode(true);

/** The whole page as one HTML text, opening with the tables where they are now. */
export function pageCopy(diagram, layout) {
  const page = openedPage.cloneNode(true);
  page.querySelector('#diagram').textContent = jsonForScript({ ...diagram, layout });
  return `<!DOCTYPE html>\n${page.outerHTML}\n`;
}
