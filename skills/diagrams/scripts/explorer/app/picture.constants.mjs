/** Sizes of an exported picture, beside the card sizes in card.constants.mjs. */
export const PICTURE = {
  MARGIN: 48,
  HEADING: 64,
  CORNER: 8,
  NAME_X: 40,
  SIDE_X: 12,
  TITLE_X: 14,
  TYPE_GAP: 14,
  ROW_BASE: 4.5,
};

/** Twice the size on screen, unless that is more than browsers let a canvas hold. */
export const RASTER = { SCALE: 2, MAX_SIDE: 16000, MAX_AREA: 48_000_000, JPEG_QUALITY: 0.95 };

/** Names of the style.css colours a picture uses. */
export const PALETTE_NAMES = ['land', 'card', 'ink', 'soft', 'contour'];

/** Dark ink on the area colours, the same in light and dark, as in style.css. */
export const HEAD_INK = '#13242e';
