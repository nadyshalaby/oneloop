import { cardHeight } from '../explorer/app/card-metrics.mjs';
import { CARD } from '../explorer/app/card.constants.mjs';
import { layoutAreas } from './area-layout.mjs';
import { DiagramSpecError } from './diagram-spec-error.mjs';
import { normalizeSpec } from './diagram-spec.mjs';
import { layoutGraph } from './graph-layout.mjs';
import { typeCell } from './type-cell.mjs';

const EXPLORABLE_KINDS = new Set(['erd', 'class', 'flow']);

/** What the info icon opens: null when nothing is known about the field, and then it has no icon. */
function infoOf(field) {
  const { about = '', values = [], examples = [] } = field;
  if (!about && values.length === 0 && examples.length === 0) return null;
  return { about, values, examples, type: field.type ?? '' };
}

/** One card row: { key, name, type, info } from ERD fields, UML lines or plain rows. */
function rowsOf(rawNode) {
  if (rawNode.fields) return rawNode.fields.map((field) => ({ key: field.key ?? '', name: field.name, type: typeCell(field), info: infoOf(field) }));
  const lines = [...(rawNode.attributes ?? []), ...(rawNode.methods ?? []), ...(rawNode.rows ?? [])];
  return lines.map((line) => ({ key: '', name: line, type: '', info: null }));
}

function widthOf(node) {
  const title = node.title.length * CARD.TITLE_CHAR + CARD.SIDE_PADDING;
  const rows = node.rows.map((row) => CARD.KEY_COLUMN + (row.name.length + row.type.length) * CARD.MONO_CHAR + (row.info ? CARD.INFO_COLUMN : 0) + CARD.COLUMN_GAP + CARD.SIDE_PADDING);
  return Math.round(Math.min(CARD.MAX_WIDTH, Math.max(CARD.MIN_WIDTH, title, ...rows)));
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
  return placeAll(diagram, { nodes: sizes, labels: diagram.edges.map(() => null) });
}

/**
 * The explorer's data for a diagram spec: tables with rows, sizes and start positions from the skill's
 * own layout, areas, and lines with the row each end attaches to. Flow and class specs work too.
 */
export function explorerDataOf(spec) {
  const diagram = normalizeSpec(spec);
  if (!EXPLORABLE_KINDS.has(diagram.kind)) throw new DiagramSpecError([`the explorer draws erd, class and flow specs, not ${diagram.kind}`]);
  const rawById = new Map((spec.nodes ?? []).map((node) => [node.id, node]));
  const sized = diagram.nodes.map((node) => {
    const raw = rawById.get(node.id);
    const table = { id: node.id, title: node.title, about: raw.about ?? '', group: node.group, color: node.color, isDashed: node.isDashed, rows: rowsOf(raw) };
    return { ...table, width: widthOf(table) };
  });
  const layout = layoutOf(diagram, sized);
  const nodes = sized.map((node) => ({ ...node, x: Math.round(layout.nodes.get(node.id).x), y: Math.round(layout.nodes.get(node.id).y) }));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edges = diagram.edges.map((edge, index) => ({
    id: `e${index}`,
    from: edge.from,
    to: edge.to,
    label: edge.label ?? '',
    startHead: edge.startHead,
    endHead: edge.endHead,
    isDashed: edge.isDashed,
    isFaint: edge.isFaint,
    ...anchorsOf(edge, byId),
  }));
  return { title: diagram.title ?? 'Diagram', kind: diagram.kind, legend: diagram.legend ?? [], groups: diagram.groups, nodes, edges };
}
