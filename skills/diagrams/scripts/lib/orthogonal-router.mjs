import { MinHeap } from './min-heap.mjs';

/**
 * Routes lines between boxes around every other box, along a grid, with corners only.
 * A* over (cell, heading): each step costs 1, a turn costs TURN_COST more, and a cell another line
 * already uses costs CROWD_COST more per line, so lines keep to the gaps and spread out.
 */
const CELL = 20;
const MARGIN_CELLS = 8;
const BOX_CLEARANCE = 10;
const TURN_COST = 4;
const CROWD_COST = 2;
const HEADINGS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const isInside = (box, point) => point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;

function cellAt(grid, point) {
  const column = Math.min(grid.columns - 1, Math.max(0, Math.floor((point.x - grid.minX) / CELL)));
  const row = Math.min(grid.rows - 1, Math.max(0, Math.floor((point.y - grid.minY) / CELL)));
  return row * grid.columns + column;
}

function centreOfCell(grid, cell) {
  return { x: grid.minX + ((cell % grid.columns) + 0.5) * CELL, y: grid.minY + (Math.floor(cell / grid.columns) + 0.5) * CELL };
}

function markBox(grid, box, index) {
  const first = cellAt(grid, { x: box.x - BOX_CLEARANCE, y: box.y - BOX_CLEARANCE });
  const last = cellAt(grid, { x: box.x + box.width + BOX_CLEARANCE, y: box.y + box.height + BOX_CLEARANCE });
  for (let row = Math.floor(first / grid.columns); row <= Math.floor(last / grid.columns); row += 1) {
    for (let column = first % grid.columns; column <= last % grid.columns; column += 1) grid.owner[row * grid.columns + column] = index;
  }
}

/** A grid over the drawing; each cell knows which box covers it (-1 = free) and how many lines use it. */
function buildGrid(boxes) {
  const all = [...boxes.values()];
  const minX = Math.min(...all.map((box) => box.x)) - MARGIN_CELLS * CELL;
  const minY = Math.min(...all.map((box) => box.y)) - MARGIN_CELLS * CELL;
  const columns = Math.ceil((Math.max(...all.map((box) => box.x + box.width)) + MARGIN_CELLS * CELL - minX) / CELL);
  const rows = Math.ceil((Math.max(...all.map((box) => box.y + box.height)) + MARGIN_CELLS * CELL - minY) / CELL);
  const ids = [...boxes.keys()];
  const grid = { minX, minY, columns, rows, owner: new Int32Array(columns * rows).fill(-1), crowd: new Uint16Array(columns * rows), indexOf: new Map(ids.map((id, index) => [id, index])) };
  ids.forEach((id, index) => markBox(grid, boxes.get(id), index));
  return grid;
}

function stepFrom(grid, cell, heading) {
  const column = (cell % grid.columns) + HEADINGS[heading][0];
  const row = Math.floor(cell / grid.columns) + HEADINGS[heading][1];
  if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows) return -1;
  return row * grid.columns + column;
}

function isBlocked(grid, cell, ends) {
  const owner = grid.owner[cell];
  return owner !== -1 && owner !== ends.fromIndex && owner !== ends.toIndex;
}

function unwind(cameFrom, goalState) {
  const cells = [];
  for (let state = goalState; state !== -1; state = cameFrom[state]) cells.push(state >> 2);
  return cells.reverse();
}

/** Cheapest grid path from ends.start to ends.goal, as a list of cells, or null when walled off. */
function search(grid, ends) {
  const total = grid.columns * grid.rows * 4;
  const cost = new Float64Array(total).fill(Number.POSITIVE_INFINITY);
  const cameFrom = new Int32Array(total).fill(-1);
  const isClosed = new Uint8Array(total);
  const goal = { column: ends.goal % grid.columns, row: Math.floor(ends.goal / grid.columns) };
  const estimate = (cell) => Math.abs((cell % grid.columns) - goal.column) + Math.abs(Math.floor(cell / grid.columns) - goal.row);
  const heap = new MinHeap();
  for (let heading = 0; heading < 4; heading += 1) {
    cost[ends.start * 4 + heading] = 0;
    heap.push(estimate(ends.start), ends.start * 4 + heading);
  }
  while (heap.size > 0) {
    const state = heap.pop();
    if (isClosed[state]) continue;
    isClosed[state] = 1;
    if (state >> 2 === ends.goal) return unwind(cameFrom, state);
    for (let heading = 0; heading < 4; heading += 1) {
      const next = stepFrom(grid, state >> 2, heading);
      if (next < 0 || isBlocked(grid, next, ends)) continue;
      const nextState = next * 4 + heading;
      const stepCost = cost[state] + 1 + (heading === (state & 3) ? 0 : TURN_COST) + grid.crowd[next] * CROWD_COST;
      if (stepCost >= cost[nextState]) continue;
      cost[nextState] = stepCost;
      cameFrom[nextState] = state;
      heap.push(stepCost + estimate(next), nextState);
    }
  }
  return null;
}

/** Where an axis-aligned step from inside a box to outside it crosses the box's edge. */
function edgeCrossing(box, inside, outside) {
  if (inside.x === outside.x) return { x: outside.x, y: outside.y > inside.y ? box.y + box.height : box.y };
  return { x: outside.x > inside.x ? box.x + box.width : box.x, y: outside.y };
}

/** Keeps the part of the path between the two boxes, starting and ending exactly on their edges. */
function trimToGap(points, from, to) {
  const first = points.findIndex((point) => !isInside(from, point));
  const last = points.findLastIndex((point) => !isInside(to, point));
  if (first < 1 || last < first || last >= points.length - 1) return null;
  return [edgeCrossing(from, points[first - 1], points[first]), ...points.slice(first, last + 1), edgeCrossing(to, points[last + 1], points[last])];
}

const isStraight = (before, point, after) => (before.x === point.x && point.x === after.x) || (before.y === point.y && point.y === after.y);

function cornersOnly(points) {
  return points.filter((point, index) => index === 0 || index === points.length - 1 || !isStraight(points[index - 1], point, points[index + 1]));
}

/** The point halfway along a polyline, where its label goes. */
function halfwayAlong(points) {
  const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y));
  let remaining = lengths.reduce((sum, length) => sum + length, 0) / 2;
  for (const [index, length] of lengths.entries()) {
    if (remaining <= length) {
      const share = length === 0 ? 0 : remaining / length;
      return { x: points[index].x + (points[index + 1].x - points[index].x) * share, y: points[index].y + (points[index + 1].y - points[index].y) * share };
    }
    remaining -= length;
  }
  return points.at(-1);
}

function routeOne(grid, boxes, request) {
  const from = boxes.get(request.from);
  const to = boxes.get(request.to);
  const ends = { start: cellAt(grid, centreOf(from)), goal: cellAt(grid, centreOf(to)), fromIndex: grid.indexOf.get(request.from), toIndex: grid.indexOf.get(request.to) };
  const cells = search(grid, ends);
  if (!cells) return null;
  for (const cell of cells) grid.crowd[cell] += 1;
  const trimmed = trimToGap(cells.map((cell) => centreOfCell(grid, cell)), from, to);
  if (!trimmed) return null;
  const points = cornersOnly(trimmed);
  return { points, ...halfwayAlong(points) };
}

/**
 * boxes = Map(id -> { x, y, width, height }); requests = [{ from, to }] (box ids).
 * Returns per request { points, x, y } (x, y = label spot), or null when no path exists.
 */
export function routeAroundBoxes(boxes, requests) {
  const grid = buildGrid(boxes);
  return requests.map((request) => routeOne(grid, boxes, request));
}
