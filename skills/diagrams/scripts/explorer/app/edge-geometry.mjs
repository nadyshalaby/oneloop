const SIDE_GAP = 40;
const LOOP_REACH = 70;
const LOOP_SPREAD = 12;
const CORNER = 18;
const TURN_LOOP = { width: 44, height: 24 };
const WORDS_ABOVE = 12;

function sidesFor(from, to) {
  if (to.x > from.x + from.width + SIDE_GAP) return { fromSide: 1, toSide: -1 };
  if (to.x + to.width + SIDE_GAP < from.x) return { fromSide: -1, toSide: 1 };
  return { fromSide: 1, toSide: 1 };
}

const edgeX = (box, side) => (side > 0 ? box.x + box.width : box.x);
const centreX = (box) => box.x + box.width / 2;

/** A smooth line that leaves `start` and reaches `end` along their own directions. */
function smooth(start, end) {
  const c1 = { x: start.x + start.dx, y: start.y + start.dy };
  const c2 = { x: end.x + end.dx, y: end.y + end.dy };
  const at = (key) => (start[key] + 3 * c1[key] + 3 * c2[key] + end[key]) / 8;
  return {
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`,
    middle: { x: at('x'), y: at('y') },
  };
}

/** From one field row to another, leaving each card sideways. */
function sidewaysCurve(line) {
  const from = line.from.box;
  const to = line.to.box;
  const isLoop = line.from.key === line.to.key;
  const { fromSide, toSide } = isLoop ? { fromSide: 1, toSide: 1 } : sidesFor(from, to);
  const spread = isLoop && line.fromY === line.toY ? LOOP_SPREAD : 0;
  const start = { x: edgeX(from, fromSide), y: line.fromY - spread };
  const end = { x: edgeX(to, toSide), y: line.toY + spread };
  const reach = Math.max(LOOP_REACH, Math.abs(end.x - start.x) / 2);
  return smooth({ ...start, dx: fromSide * reach, dy: 0 }, { ...end, dx: toSide * reach, dy: 0 });
}

/** Between two whole boxes, one above the other: from the bottom of one to the top of the other. */
function verticalCurve(line) {
  const from = line.from.box;
  const to = line.to.box;
  const isDown = to.y > from.y;
  const start = { x: centreX(from), y: isDown ? from.y + from.height : from.y };
  const end = { x: centreX(to), y: isDown ? to.y : to.y + to.height };
  const reach = (end.y - start.y) / 2;
  return smooth({ ...start, dx: 0, dy: reach }, { ...end, dx: 0, dy: -reach });
}

/** A line of a line of points, with round corners. */
function roundedPath(points) {
  const toward = (corner, other) => {
    const length = Math.hypot(other.x - corner.x, other.y - corner.y) || 1;
    const share = Math.min(CORNER, length / 2) / length;
    return `${corner.x + (other.x - corner.x) * share} ${corner.y + (other.y - corner.y) * share}`;
  };
  const bends = points.slice(1, -1).map((corner, index) => `L ${toward(corner, points[index])} Q ${corner.x} ${corner.y} ${toward(corner, points[index + 2])}`);
  return [`M ${points[0].x} ${points[0].y}`, ...bends, `L ${points.at(-1).x} ${points.at(-1).y}`].join(' ');
}

/** A message in a sequence diagram: level, at the height of its turn. */
function turnLine(line) {
  const { y } = line.edge;
  const start = centreX(line.from.box);
  const end = centreX(line.to.box);
  if (line.from.key !== line.to.key) return { path: `M ${start} ${y} L ${end} ${y}`, middle: { x: (start + end) / 2, y: y - WORDS_ABOVE } };
  const { width, height } = TURN_LOOP;
  return { path: `M ${start} ${y} h ${width} v ${height} h ${-width}`, middle: { x: start + width + 8, y: y + height / 2 }, isBeside: true };
}

function areStacked(from, to) {
  const isApart = to.y > from.y + from.height || to.y + to.height < from.y;
  const isBeside = to.x > from.x + from.width + SIDE_GAP || to.x + to.width + SIDE_GAP < from.x;
  return isApart && !isBeside;
}

/**
 * The path of a line and `middle`, where its words go (`isBeside`: they start there). A line keeps its
 * laid-out route while its boxes stand where they were placed; after a drag it becomes a curve.
 */
export function curveFor(line) {
  if (line.isTurn) return turnLine(line);
  if (line.route) return { path: roundedPath(line.route.points), middle: line.route.middle };
  if (line.isWholeBox && areStacked(line.from.box, line.to.box)) return verticalCurve(line);
  return sidewaysCurve(line);
}
