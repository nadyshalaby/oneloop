import { cardHeight } from './card-metrics.mjs';

const COLUMN_GAP = 190;
const CARD_GAP = 34;
const MAX_COLUMN_HEIGHT = 1500;

/** Splits tables into columns no taller than the limit, so a table with 20 links stays on one screen. */
function columnsOf(nodes, detail) {
  const columns = [];
  let height = Number.POSITIVE_INFINITY;
  for (const node of nodes) {
    const step = cardHeight(node, detail) + CARD_GAP;
    if (height + step > MAX_COLUMN_HEIGHT) {
      columns.push([]);
      height = 0;
    }
    columns.at(-1).push(node);
    height += step;
  }
  return columns;
}

function placeSide(nodes, side) {
  const placed = {};
  let edge = side.startX;
  for (const column of columnsOf(nodes, side.detail)) {
    const width = Math.max(...column.map((node) => node.width));
    const total = column.reduce((sum, node) => sum + cardHeight(node, side.detail) + CARD_GAP, -CARD_GAP);
    const left = side.direction > 0 ? edge : edge - width;
    let top = -total / 2;
    for (const node of column) {
      placed[node.id] = { x: side.direction > 0 ? left : left + width - node.width, y: top };
      top += cardHeight(node, side.detail) + CARD_GAP;
    }
    edge = side.direction > 0 ? left + width + COLUMN_GAP : left - COLUMN_GAP;
  }
  return placed;
}

/** One table in the middle, the tables it points at on the right, the tables pointing at it on the left. */
export function focusPositions(index, id, detail) {
  const centre = index.nodes.get(id);
  const links = index.linksOf(id);
  const right = new Set([...links.pointsTo, ...links.other].map((link) => link.other).filter((other) => other !== id));
  const left = new Set(links.pointedAtBy.map((link) => link.other).filter((other) => other !== id && !right.has(other)));
  const nodesOf = (ids) => [...ids].map((other) => index.nodes.get(other));
  return {
    [id]: { x: -centre.width / 2, y: -cardHeight(centre, detail) / 2 },
    ...placeSide(nodesOf(right), { direction: 1, startX: centre.width / 2 + COLUMN_GAP, detail }),
    ...placeSide(nodesOf(left), { direction: -1, startX: -centre.width / 2 - COLUMN_GAP, detail }),
  };
}
