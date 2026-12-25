import {
  CARDINALITY_ENDS,
  DIAGRAM_KINDS,
  NAMED_COLORS,
  NODE_SHAPES,
  PLAIN_ENDS,
} from './excalidraw.constants.mjs';
import { DiagramSpecError } from './diagram-spec-error.mjs';
import { typeCell } from './type-cell.mjs';

const DIRECTIONS = ['TB', 'LR', 'BT', 'RL'];
const LAYOUTS = ['layered', 'areas'];
const PALETTE = Object.values(NAMED_COLORS);

/** Excalidraw arrowhead name for a spec line end ('none' or missing = no head). */
export function arrowheadFor(end) {
  if (!end || end === 'none') return null;
  return CARDINALITY_ENDS.includes(end) ? `cardinality_${end}` : end;
}

const isKnownEnd = (end) => !end || end === 'none' || CARDINALITY_ENDS.includes(end) || PLAIN_ENDS.includes(end);

function fieldLine(field) {
  const key = (field.key ?? '').padEnd(2);
  const type = typeCell(field);
  return type ? `${key} ${field.name}: ${type}` : `${key} ${field.name}`;
}

/** Every node becomes a title plus sections of text lines, whatever kind of diagram it is in. */
function sectionsOf(node) {
  const sections = [
    node.fields?.map(fieldLine),
    node.attributes,
    node.methods,
    node.rows,
    node.note ? [node.note] : undefined,
  ];
  return sections.filter((lines) => Array.isArray(lines) && lines.length > 0);
}

function colorOf(name, fallbackIndex) {
  if (!name) return PALETTE[fallbackIndex % PALETTE.length];
  return NAMED_COLORS[name] ?? name;
}

function normalizeGroups(spec) {
  const declared = spec.groups ?? [];
  const used = (spec.nodes ?? []).map((node) => node.group).filter(Boolean);
  const ids = [...new Set([...declared.map((group) => group.id), ...used])];
  return ids.map((id, index) => {
    const group = declared.find((candidate) => candidate.id === id) ?? { id };
    return { id, label: group.label ?? id, color: colorOf(group.color, index) };
  });
}

function normalizeNode(node, groups) {
  const group = groups.find((candidate) => candidate.id === node.group);
  return {
    id: node.id,
    title: node.title ?? node.id,
    group: node.group ?? null,
    shape: node.shape ?? 'rectangle',
    color: node.color ? colorOf(node.color, 0) : (group?.color ?? NAMED_COLORS.gray),
    isDashed: Boolean(node.dashed),
    sections: sectionsOf(node),
  };
}

function normalizeEdge(edge) {
  return {
    from: edge.from,
    to: edge.to,
    label: edge.label ?? '',
    startHead: arrowheadFor(edge.fromEnd),
    endHead: arrowheadFor(edge.toEnd ?? (edge.fromEnd ? undefined : 'arrow')),
    isDashed: Boolean(edge.dashed),
    isFaint: Boolean(edge.faint),
  };
}

function graphProblems(spec) {
  const problems = [];
  const ids = new Set();
  for (const node of spec.nodes ?? []) {
    if (!node.id) problems.push(`a node has no id: ${JSON.stringify(node).slice(0, 80)}`);
    if (ids.has(node.id)) problems.push(`node id "${node.id}" is used twice`);
    if (node.shape && !NODE_SHAPES.includes(node.shape)) problems.push(`node "${node.id}" has unknown shape "${node.shape}"`);
    ids.add(node.id);
  }
  for (const edge of spec.edges ?? []) {
    if (!ids.has(edge.from)) problems.push(`line from unknown node "${edge.from}"`);
    if (!ids.has(edge.to)) problems.push(`line to unknown node "${edge.to}"`);
    if (!isKnownEnd(edge.fromEnd) || !isKnownEnd(edge.toEnd)) problems.push(`line ${edge.from} -> ${edge.to} has an unknown end`);
  }
  return problems;
}

function sequenceProblems(spec) {
  const ids = new Set((spec.participants ?? []).map((participant) => participant.id));
  const problems = ids.size === 0 ? ['a sequence diagram needs participants'] : [];
  for (const message of spec.messages ?? []) {
    if (!ids.has(message.from)) problems.push(`message from unknown participant "${message.from}"`);
    if (!ids.has(message.to)) problems.push(`message to unknown participant "${message.to}"`);
  }
  return problems;
}

function problemsOf(spec) {
  if (!DIAGRAM_KINDS.includes(spec.kind)) return [`kind must be one of ${DIAGRAM_KINDS.join(', ')}`];
  const isBadDirection = Boolean(spec.direction) && !DIRECTIONS.includes(spec.direction);
  const isBadLayout = Boolean(spec.layout) && !LAYOUTS.includes(spec.layout);
  const settings = [
    ...(isBadDirection ? [`direction must be one of ${DIRECTIONS.join(', ')}`] : []),
    ...(isBadLayout ? [`layout must be one of ${LAYOUTS.join(', ')}`] : []),
  ];
  return [...settings, ...(spec.kind === 'sequence' ? sequenceProblems(spec) : graphProblems(spec))];
}

/** Checks a spec and fills in every default, or throws a DiagramSpecError listing all problems. */
export function normalizeSpec(spec) {
  const problems = problemsOf(spec);
  if (problems.length > 0) throw new DiagramSpecError(problems);
  const groups = normalizeGroups(spec);
  return {
    title: spec.title ?? '',
    kind: spec.kind,
    direction: spec.direction ?? (spec.kind === 'flow' ? 'LR' : 'TB'),
    layout: spec.layout ?? 'layered',
    isHandDrawn: spec.font === 'hand',
    legend: spec.legend ?? [],
    groups,
    nodes: (spec.nodes ?? []).map((node) => normalizeNode(node, groups)),
    edges: (spec.edges ?? []).map(normalizeEdge),
    participants: spec.participants ?? [],
    messages: spec.messages ?? [],
  };
}
