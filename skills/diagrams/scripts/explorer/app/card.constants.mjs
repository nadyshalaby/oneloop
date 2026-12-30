/** Card sizes shared by the build step (layout) and the page (drawing); style.css uses the same numbers. */
export const CARD = {
  HEADER: 40,
  ROW: 24,
  PAD: 6,
  KEY_COLUMN: 34,
  INFO_COLUMN: 24,
  MONO_CHAR: 7.9,
  TITLE_CHAR: 9.6,
  LABEL_CHAR: 8.6,
  MIN_WIDTH: 200,
  MAX_WIDTH: 460,
  MIN_BOX_WIDTH: 130,
  SIDE_PADDING: 40,
  COLUMN_GAP: 18,
};

/** Boxes with only a title: how much wider than its words each shape must be, and how tall it is. */
export const SHAPE_ROOM = {
  rectangle: { widen: 1, height: 52 },
  ellipse: { widen: 1.25, height: 60 },
  diamond: { widen: 1.5, height: 92 },
};

export const DETAIL_LEVELS = ['all', 'keys', 'names'];
