import { PALETTE_NAMES } from './picture.constants.mjs';

/** The page's colours as plain values, in the light or dark look the reader sees. */
function readPalette() {
  const probe = document.body.appendChild(document.createElement('i'));
  const palette = Object.fromEntries(
    PALETTE_NAMES.map((name) => {
      probe.style.color = `var(--${name})`;
      return [name, getComputedStyle(probe).color];
    }),
  );
  probe.remove();
  return palette;
}

/** Colours and letters for a picture; both are already in the page. */
export const readLook = () => ({ palette: readPalette(), fontCss: document.querySelector('#letters').textContent });
