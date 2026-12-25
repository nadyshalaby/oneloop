import { cardHeight, visibleRows } from './card-metrics.mjs';
import { CARD } from './card.constants.mjs';

const FRAME_PAD = 26;
const CHIP = { width: 230, height: 58 };
/** With every area collapsed the boxes move closer together, so they are readable on one screen. */
const CHIPS_ONLY_SPREAD = 1 / 2.6;

export const positionOf = (store, node) => (store.focus ? store.focus.positions[node.id] : store.positions[node.id]) ?? { x: node.x, y: node.y };
export const chipIdOf = (groupId) => `area:${groupId}`;

/** The canvas box that stands for a table: its card, its area's chip when collapsed, or null when hidden. */
export function standInFor(id, scene) {
  if (scene.cards.has(id)) return { key: id, box: scene.cards.get(id), isChip: false };
  const node = scene.index.nodes.get(id);
  const chip = node?.group ? scene.chips.get(node.group) : null;
  return chip && !scene.store.hidden.has(id) ? { key: chipIdOf(node.group), box: chip, isChip: true } : null;
}

function boundsOf(boxes) {
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function placeAreas(scene) {
  for (const group of scene.index.diagram.groups) {
    const members = scene.index.members.get(group.id).filter((id) => !scene.store.hidden.has(id)).map((id) => scene.index.nodes.get(id));
    if (members.length === 0) continue;
    const corners = members.map((node) => ({ ...positionOf(scene.store, node), width: node.width, height: cardHeight(node, scene.store.detail) }));
    const bounds = boundsOf(corners);
    if (scene.store.collapsed.has(group.id)) {
      scene.chips.set(group.id, { x: bounds.x * scene.spread, y: bounds.y * scene.spread, ...CHIP, group, count: members.length });
      continue;
    }
    scene.frames.set(group.id, { x: bounds.x - FRAME_PAD, y: bounds.y - FRAME_PAD, width: bounds.width + 2 * FRAME_PAD, height: bounds.height + 2 * FRAME_PAD, group, count: members.length });
  }
}

function isOnCanvas(store, node) {
  if (store.focus) return node.id in store.focus.positions;
  return !store.hidden.has(node.id) && !(node.group && store.collapsed.has(node.group));
}

/**
 * What the canvas shows for a store state: cards, area frames and the chips of collapsed areas.
 * In the focus view only the picked table and its neighbours are there, without area frames.
 */
export function buildScene(store, index) {
  const scene = { store, index, cards: new Map(), frames: new Map(), chips: new Map() };
  for (const node of index.diagram.nodes.filter((candidate) => isOnCanvas(store, candidate))) {
    scene.cards.set(node.id, { ...positionOf(store, node), width: node.width, height: cardHeight(node, store.detail), node });
  }
  scene.spread = scene.cards.size === 0 ? CHIPS_ONLY_SPREAD : 1;
  if (!store.focus) placeAreas(scene);
  return scene;
}

function rowCentre(end, rowIndex, detail) {
  if (end.isChip) return end.box.y + end.box.height / 2;
  const shown = visibleRows(end.box.node, detail).findIndex((row) => row.index === rowIndex);
  return shown < 0 ? end.box.y + CARD.HEADER / 2 : end.box.y + CARD.HEADER + CARD.PAD + (shown + 0.5) * CARD.ROW;
}

/** Lines to draw: both ends resolved to a card or chip; lines between the same two chips merge into one. */
export function visibleLines(scene) {
  const merged = new Map();
  for (const edge of scene.index.diagram.edges) {
    const from = standInFor(edge.from, scene);
    const to = standInFor(edge.to, scene);
    if (!from || !to || (from.isChip && from.key === to.key)) continue;
    const isMerged = from.isChip || to.isChip;
    const key = isMerged ? [from.key, to.key].sort().join('|') : edge.id;
    const line = merged.get(key) ?? { edge, from, to, isMerged, edges: [], fromY: rowCentre(from, edge.fromRow, scene.store.detail), toY: rowCentre(to, edge.toRow, scene.store.detail) };
    line.edges.push(edge);
    merged.set(key, line);
  }
  return [...merged.values()];
}

export function sceneBounds(scene) {
  const boxes = [...scene.frames.values(), ...scene.chips.values(), ...scene.cards.values()];
  return boxes.length > 0 ? boundsOf(boxes) : { x: 0, y: 0, width: 800, height: 600 };
}
