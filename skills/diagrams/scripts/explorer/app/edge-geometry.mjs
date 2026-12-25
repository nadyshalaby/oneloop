const SIDE_GAP = 40;
const LOOP_REACH = 70;

function sidesFor(from, to) {
  if (to.x > from.x + from.width + SIDE_GAP) return { fromSide: 1, toSide: -1 };
  if (to.x + to.width + SIDE_GAP < from.x) return { fromSide: -1, toSide: 1 };
  return { fromSide: 1, toSide: 1 };
}

const edgeX = (box, side) => (side > 0 ? box.x + box.width : box.x);

/**
 * A curve from one field row to another, leaving each card sideways like dbdiagram does.
 * Returns { path, middle } with middle where the label goes.
 */
export function curveFor(line) {
  const { from, to } = { from: line.from.box, to: line.to.box };
  const { fromSide, toSide } = line.from.key === line.to.key ? { fromSide: 1, toSide: 1 } : sidesFor(from, to);
  const start = { x: edgeX(from, fromSide), y: line.fromY };
  const end = { x: edgeX(to, toSide), y: line.toY };
  const reach = Math.max(LOOP_REACH, Math.abs(end.x - start.x) / 2);
  const c1 = { x: start.x + fromSide * reach, y: start.y };
  const c2 = { x: end.x + toSide * reach, y: end.y };
  const at = (key) => (start[key] + 3 * c1[key] + 3 * c2[key] + end[key]) / 8;
  return {
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`,
    middle: { x: at('x'), y: at('y') },
  };
}
