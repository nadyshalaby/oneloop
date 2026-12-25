import { edgeName, runDagre, topLeftOf, usedGroups } from './graph-layout.mjs';
import { routeAroundBoxes } from './orthogonal-router.mjs';
import { outlinePoint } from './shape-outline.mjs';

const AREA_GAP = 150;
const PAGE_RATIO = 1.6;
const LOOSE_AREA = '__loose__';

const areaOf = (node) => node.group ?? LOOSE_AREA;

/** Lays out one area on its own with dagre; positions are relative to the area's top-left corner. */
function layoutArea(areaId, diagram, sizes) {
  const nodes = diagram.nodes.filter((node) => areaOf(node) === areaId);
  const ids = new Set(nodes.map((node) => node.id));
  const edges = diagram.edges.map((edge, index) => ({ edge, index })).filter(({ edge }) => ids.has(edge.from) && ids.has(edge.to));
  const graph = runDagre({ nodes, edges }, sizes, { rankdir: diagram.direction, nodesep: 50, ranksep: 90, edgesep: 20, marginx: 0, marginy: 0 });
  const { width, height } = graph.graph();
  return { id: areaId, graph, nodes, edges, width, height };
}

/** Shelf packing: tallest areas first, rows about PAGE_RATIO times wider than the whole is tall. */
function packAreas(areas) {
  const sorted = [...areas].sort((first, second) => second.height - first.height);
  const totalArea = sorted.reduce((sum, area) => sum + (area.width + AREA_GAP) * (area.height + AREA_GAP), 0);
  const rowWidth = Math.max(...sorted.map((area) => area.width), Math.sqrt(totalArea * PAGE_RATIO));
  const offsets = new Map();
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  for (const area of sorted) {
    if (x > 0 && x + area.width > rowWidth) {
      x = 0;
      y += rowHeight + AREA_GAP;
      rowHeight = 0;
    }
    offsets.set(area.id, { x, y });
    x += area.width + AREA_GAP;
    rowHeight = Math.max(rowHeight, area.height);
  }
  return offsets;
}

const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** The fallback when no way around the boxes exists: a straight line box to box. */
function straightRoute(edge, boxes) {
  const from = boxes.get(edge.from);
  const to = boxes.get(edge.to);
  const start = outlinePoint(from, centreOf(to));
  const end = outlinePoint(to, centreOf(from));
  return { points: [start, end], x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
}

/** Lines between areas: routed through the gaps around every box, straight only when walled off. */
function crossAreaRoutes(diagram, boxes, routes) {
  const pending = diagram.edges.map((edge, index) => ({ edge, index })).filter(({ index }) => !routes.has(index));
  const found = routeAroundBoxes(boxes, pending.map(({ edge }) => edge));
  return new Map(pending.map(({ edge, index }, position) => [index, { ...(found[position] ?? straightRoute(edge, boxes)), isCrossArea: true }]));
}

function shiftRoute(route, offset) {
  return { points: route.points.map((point) => ({ x: point.x + offset.x, y: point.y + offset.y })), x: route.x + offset.x, y: route.y + offset.y };
}

/**
 * Big diagrams: each area is laid out on its own, then the areas are packed like tiles.
 * Lines inside an area follow dagre's routes; lines between areas are routed around every box.
 * Same arguments and return shape as layoutGraph.
 */
export function layoutAreas(diagram, sizes) {
  const areaIds = [...usedGroups(diagram).map((group) => group.id), ...(diagram.nodes.some((node) => !node.group) ? [LOOSE_AREA] : [])];
  const areas = areaIds.map((areaId) => layoutArea(areaId, diagram, sizes));
  const offsets = packAreas(areas);
  const nodes = new Map();
  const routes = new Map();
  for (const area of areas) {
    const offset = offsets.get(area.id);
    for (const node of area.nodes) {
      const corner = topLeftOf(area.graph.node(node.id));
      nodes.set(node.id, { x: corner.x + offset.x, y: corner.y + offset.y });
    }
    for (const { edge, index } of area.edges) routes.set(index, shiftRoute(area.graph.edge({ v: edge.from, w: edge.to, name: edgeName(index) }), offset));
  }
  const boxes = new Map(diagram.nodes.map((node) => [node.id, { ...nodes.get(node.id), ...sizes.nodes.get(node.id) }]));
  const groups = new Map(areas.filter((area) => area.id !== LOOSE_AREA).map((area) => [area.id, { ...offsets.get(area.id), width: area.width, height: area.height }]));
  const crossing = crossAreaRoutes(diagram, boxes, routes);
  return { nodes, groups, edges: diagram.edges.map((edge, index) => routes.get(index) ?? crossing.get(index)) };
}
