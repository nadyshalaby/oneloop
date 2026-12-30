import { cardHeight } from '../explorer/app/card-metrics.mjs';
import { CARD, SHAPE_ROOM } from '../explorer/app/card.constants.mjs';
import { layoutAreas } from './area-layout.mjs';
import { BOX_NOUNS } from './diagram.constants.mjs';
import { normalizeSpec } from './diagram-spec.mjs';
import { layoutGraph } from './graph-layout.mjs';
import { sequenceDataOf } from './sequence-data.mjs';
import { outlinePoint } from './shape-outline.mjs';
import { typeCell } from './type-cell.mjs';

const LABEL_HEIGHT = 20;

/** What the info icon opens: null when nothing is known about the field, and then it has no icon. */
function infoOf(field) {
  const { about = '', values = [], examples = [] } = field;
  if (!about && values.length === 0 && examples.length === 0) return null;
  return { about, values, examples, type: field.type ?? '' };
}

const fieldRow = (field) => ({ key: field.key ?? '', name: field.name, type: typeCell(field), info: infoOf(field) });
const textRow = (line) => ({ key: '', name: line, type: '', info: null });

/** The rows of a card: { key, name, type, info }. The first row of a new part carries `isPartStart`. */
function rowsOf(rawNode) {
  const parts = [
    (rawNode.fields ?? []).map(fieldRow),
    (rawNode.attributes ?? []).map(textRow),
    (rawNode.methods ?? []).map(textRow),
    (rawNode.rows ?? []).map(textRow),
    rawNode.note ? [textRow(rawNode.note)] : [],
  ].filter((part) => part.length > 0);
  return parts.flatMap((part, partIndex) => part.map((row, index) => (partIndex > 0 && index === 0 ? { ...row, isPartStart: true } : row)));
}

/** A box with only a title is drawn as its shape, with room for the text inside the outline. */
function shapeSizeOf(node) {
  const room = SHAPE_ROOM[node.shape];
  const text = node.title.length * CARD.TITLE_CHAR + CARD.SIDE_PADDING;
  return { width: Math.round(Math.max(CARD.MIN_BOX_WIDTH, text * room.widen)), height: room.height };
}

function tableWidthOf(node) {
  const title = node.title.length * CARD.TITLE_CHAR + CARD.SIDE_PADDING;
  const rows = node.rows.map((row) => CARD.KEY_COLUMN + (row.name.length + row.type.length) * CARD.MONO_CHAR + (row.info ? CARD.INFO_COLUMN : 0) + CARD.COLUMN_GAP + CARD.SIDE_PADDING);
  return Math.round(Math.min(CARD.MAX_WIDTH, Math.max(CARD.MIN_WIDTH, title, ...rows)));
}

/** Tables keep their card; in the other kinds a box without rows is a shape. */
function sizedNode(node, rawNode, kind) {
  const card = { ...node, rows: rowsOf(rawNode) };
  if (kind !== 'erd' && card.rows.length === 0) return { ...card, ...shapeSizeOf(card) };
  return { ...card, shape: 'rectangle', width: tableWidthOf(card) };
}

const bareName = (text) => text.replace(/\?$/, '').replace(/\s*\(.*\)$/, '');
const rowIndexOf = (node, label) => (label ? node.rows.findIndex((row) => bareName(row.name) === bareName(label)) : -1);
const keyRowOf = (node) => node.rows.findIndex((row) => row.key === 'PK');

/** Which end holds the field the line is named after (the FK side), and the row each end attaches to. */
function anchorsOf(edge, byId) {
  const from = byId.get(edge.from);
  const to = byId.get(edge.to);
  const toRow = rowIndexOf(to, edge.label);
  const fromRow = rowIndexOf(from, edge.label);
  if (toRow >= 0 && edge.from !== edge.to) return { holder: edge.to, fromRow: keyRowOf(from), toRow };
  if (fromRow >= 0) return { holder: edge.from, fromRow, toRow: keyRowOf(to) };
  return { holder: null, fromRow: -1, toRow: -1 };
}

function layoutOf(diagram, nodes) {
  const sizes = new Map(nodes.map((node) => [node.id, { width: node.width, height: cardHeight(node, 'all') }]));
  const placeAll = diagram.layout === 'areas' ? layoutAreas : layoutGraph;
  const hasWords = diagram.kind !== 'erd';
  const labels = diagram.edges.map((edge) => (hasWords && edge.label ? { width: edge.label.length * CARD.LABEL_CHAR, height: LABEL_HEIGHT } : null));
  return placeAll(diagram, { nodes: sizes, labels });
}

const rounded = (point) => ({ x: Math.round(point.x), y: Math.round(point.y) });

/** The laid-out way around the boxes, ending on each shape's real outline, and where its words go. */
function routeOf(edge, laidOut, byId) {
  if (edge.from === edge.to || laidOut.points.length < 2) return null;
  const outlineOf = (id) => ({ ...byId.get(id), type: byId.get(id).shape, height: cardHeight(byId.get(id), 'all') });
  const { points } = laidOut;
  const isRound = (id) => byId.get(id).shape !== 'rectangle';
  const start = isRound(edge.from) ? outlinePoint(outlineOf(edge.from), points[1]) : points[0];
  const end = isRound(edge.to) ? outlinePoint(outlineOf(edge.to), points.at(-2)) : points.at(-1);
  // The layout gives a place for the words only to a line that has some
  const middle = Number.isFinite(laidOut.x) ? laidOut : points[Math.floor(points.length / 2)];
  return { points: [start, ...points.slice(1, -1), end].map(rounded), middle: rounded(middle) };
}

function graphDataOf(diagram, spec) {
  const rawById = new Map(spec.nodes.map((node) => [node.id, node]));
  const sized = diagram.nodes.map((node) => sizedNode(node, rawById.get(node.id), diagram.kind));
  const layout = layoutOf(diagram, sized);
  const nodes = sized.map((node) => ({ ...node, ...rounded(layout.nodes.get(node.id)) }));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edges = diagram.edges.map((edge, index) => {
    const anchors = anchorsOf(edge, byId);
    const route = anchors.holder ? null : routeOf(edge, layout.edges[index], byId);
    return { id: `e${index}`, ...edge, ...anchors, ...(route ? { route } : {}) };
  });
  return { nodes, edges };
}

/**
 * The page's data for a diagram spec: boxes with rows, sizes and start positions, areas, and lines
 * with the row or the route each one takes. Works for every kind of diagram.
 */
export function explorerDataOf(spec) {
  const diagram = normalizeSpec(spec);
  const { title, kind, legend, groups } = diagram;
  const drawn = kind === 'sequence' ? sequenceDataOf(diagram) : graphDataOf(diagram, spec);
  return { title, kind, noun: BOX_NOUNS[kind], legend, groups, ...drawn };
}
