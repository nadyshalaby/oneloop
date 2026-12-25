/**
 * A line from a box back to itself: a small square hook around one of the box's corners.
 * Each loop on the same box takes the next corner, so loops never nest and labels stay clear.
 */
const CORNERS = [
  { isRight: true, isBottom: true },
  { isRight: true, isBottom: false },
  { isRight: false, isBottom: true },
  { isRight: false, isBottom: false },
];
const GAP = 34;
const GAP_STEP = 18;
const INSET = 40;
const LABEL_GAP = 6;

/**
 * box = { x, y, width, height }; order = how many loops this box already has; labelSize = { width, height } or null.
 * Returns { points, x, y, isSelfLoop } like a layout route, x and y being the label's centre.
 */
export function selfLoopRoute(box, order, labelSize) {
  const corner = CORNERS[order % CORNERS.length];
  const gap = GAP + GAP_STEP * Math.floor(order / CORNERS.length);
  const sx = corner.isRight ? 1 : -1;
  const sy = corner.isBottom ? 1 : -1;
  const cx = corner.isRight ? box.x + box.width : box.x;
  const cy = corner.isBottom ? box.y + box.height : box.y;
  const points = [
    { x: cx - sx * INSET, y: cy },
    { x: cx - sx * INSET, y: cy + sy * gap },
    { x: cx + sx * gap, y: cy + sy * gap },
    { x: cx + sx * gap, y: cy - sy * INSET },
    { x: cx, y: cy - sy * INSET },
  ];
  const label = labelSize ?? { width: 0, height: 0 };
  return { points, x: cx + sx * (gap + LABEL_GAP + label.width / 2), y: cy + sy * (gap + LABEL_GAP + label.height / 2), isSelfLoop: true };
}
