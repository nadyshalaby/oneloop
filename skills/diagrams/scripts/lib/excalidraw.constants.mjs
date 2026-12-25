/** Excalidraw font ids, from FONT_FAMILY in packages/common/src/constants.ts. */
export const FONT_FAMILY = Object.freeze({ HAND: 5, SANS: 2, MONO: 3 });

/** Line height per font id, the way Excalidraw measures text. */
export const LINE_HEIGHT = Object.freeze({ 5: 1.25, 2: 1.15, 3: 1.2 });

/** Average glyph width as a share of the font size, rounded up so text never spills out of its box. */
export const CHAR_WIDTH = Object.freeze({ 5: 0.62, 2: 0.6, 3: 0.62 });

export const FONT_SIZE = Object.freeze({ TITLE: 30, HEADER: 20, ROW: 15, LABEL: 14, LEGEND: 14 });

export const PADDING = 14;
export const MIN_BOX_WIDTH = 170;

export const INK = '#1e1e1e';
export const MUTED_INK = '#868e96';
export const PAPER = '#ffffff';
export const FRAME_INK = '#adb5bd';

/** Excalidraw's own light palette, used for box headers and areas. */
export const NAMED_COLORS = Object.freeze({
  blue: '#a5d8ff',
  green: '#b2f2bb',
  yellow: '#ffec99',
  red: '#ffc9c9',
  violet: '#d0bfff',
  cyan: '#99e9f2',
  orange: '#ffd8a8',
  pink: '#eebefa',
  teal: '#96f2d7',
  gray: '#e9ecef',
});

/** Line ends for ERDs (crow's foot), from CardinalityArrowhead in packages/element/src/types.ts. */
export const CARDINALITY_ENDS = Object.freeze(['one', 'many', 'one_or_many', 'exactly_one', 'zero_or_one', 'zero_or_many']);

/** Line ends for UML and flow diagrams, from Arrowhead in packages/element/src/types.ts. */
export const PLAIN_ENDS = Object.freeze([
  'arrow',
  'bar',
  'circle',
  'circle_outline',
  'triangle',
  'triangle_outline',
  'diamond',
  'diamond_outline',
]);

export const DIAGRAM_KINDS = Object.freeze(['erd', 'class', 'flow', 'sequence']);
export const NODE_SHAPES = Object.freeze(['rectangle', 'ellipse', 'diamond']);

/** excalidraw.com's share backend, from VITE_APP_BACKEND_V2_* in .env.production. */
export const SHARE_POST_URL = 'https://json.excalidraw.com/api/v2/post/';
export const SHARE_GET_URL = 'https://json.excalidraw.com/api/v2/';
export const SHARE_APP_URL = 'https://excalidraw.com/';
