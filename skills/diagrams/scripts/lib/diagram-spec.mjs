import { CARDINALITY_ENDS, DEFAULT_LEGENDS, DIAGRAM_KINDS, NAMED_COLORS, NODE_SHAPES, PLAIN_ENDS } from './diagram.constants.mjs';
import { DiagramSpecError } from './diagram-spec-error.mjs';

const DIRECTIONS = ['TB', 'LR', 'BT', 'RL'];
const LAYOUTS = ['layered', 'areas'];
const PALETTE = Object.values(NAMED_COLORS);

/** The page's name for a spec line end ('none' or missing = no head). */
function headFor(end) {
  if (!end || end === 'none') return null;
  return CARDINALITY_ENDS.includes(end) ? `cardinality_${end}` : end;
}

const isKnownEnd = (end) => !end || end === 'none' || CARDINALITY_ENDS.includes(end) || PLAIN_ENDS.includes(end);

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
    about: node.about ?? '',
    group: node.group ?? null,
    shape: node.shape ?? 'rectangle',
    color: node.color ? colorOf(node.color, 0) : (group?.color ?? NAMED_COLORS.gray),
    isDashed: Boolean(node.dashed),
  };
}

function normalizeEdge(edge) {
  return {
    from: edge.from,
    to: edge.to,
    label: edge.label ?? '',
    startHead: headFor(edge.fromEnd),
    endHead: headFor(edge.toEnd ?? (edge.fromEnd ? undefined : 'arrow')),
    isDashed: Boolean(edge.dashed),
    isFaint: Boolean(edge.faint),
  };
}

function normalizeParticipant(participant) {
  return {
    id: participant.id,
    title: participant.title ?? participant.id,
    about: participant.about ?? '',
    color: colorOf(participant.color ?? 'blue', 0),
  };
}

/** Ids that are missing or used twice; `what` names the thing in the message. */
function idProblems(things, what) {
  const seen = new Set();
  return things.flatMap((thing) => {
    if (!thing.id) return [`a ${what} has no id: ${JSON.stringify(thing).slice(0, 80)}`];
    if (seen.has(thing.id)) return [`${what} id "${thing.id}" is used twice`];
    seen.add(thing.id);
    return [];
  });
}

function graphProblems(spec) {
  const nodes = spec.nodes ?? [];
  const ids = new Set(nodes.map((node) => node.id));
  const problems = nodes.length === 0 ? [`a ${spec.kind} diagram needs nodes`] : idProblems(nodes, 'node');
  for (const node of nodes) {
    if (node.shape && !NODE_SHAPES.includes(node.shape)) problems.push(`node "${node.id}" has unknown shape "${node.shape}"`);
  }
  for (const edge of spec.edges ?? []) {
    if (!ids.has(edge.from)) problems.push(`line from unknown node "${edge.from}"`);
    if (!ids.has(edge.to)) problems.push(`line to unknown node "${edge.to}"`);
    if (!isKnownEnd(edge.fromEnd) || !isKnownEnd(edge.toEnd)) problems.push(`line ${edge.from} -> ${edge.to} has an unknown end`);
  }
  return problems;
}

function sequenceProblems(spec) {
  const participants = spec.participants ?? [];
  const ids = new Set(participants.map((participant) => participant.id));
  const problems = participants.length === 0 ? ['a sequence diagram needs participants'] : idProblems(participants, 'participant');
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
    title: spec.title || 'Diagram',
    kind: spec.kind,
    direction: spec.direction ?? (spec.kind === 'flow' ? 'LR' : 'TB'),
    layout: spec.layout ?? 'layered',
    legend: spec.legend ?? DEFAULT_LEGENDS[spec.kind],
    groups,
    nodes: (spec.nodes ?? []).map((node) => normalizeNode(node, groups)),
    edges: (spec.edges ?? []).map(normalizeEdge),
    participants: (spec.participants ?? []).map(normalizeParticipant),
    messages: spec.messages ?? [],
  };
}
