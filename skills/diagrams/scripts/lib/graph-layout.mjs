import { loadPackage } from './runtime-packages.mjs';

const AREA_PREFIX = 'area::';
/** Tables need room for the ends and curves of many lines; the other kinds read better close together. */
const RANK_GAP = { erd: 120, class: 90, flow: 60 };

export const edgeName = (index) => `edge-${index}`;
export const topLeftOf = (laidOut) => ({ x: laidOut.x - laidOut.width / 2, y: laidOut.y - laidOut.height / 2 });
const boundsOf = (laidOut) => ({ ...topLeftOf(laidOut), width: laidOut.width, height: laidOut.height });

/** The space dagre keeps free on a line for its label. */
export function labelBoxFor(label) {
  return label ? { width: label.width + 8, height: label.height + 4, labelpos: 'c' } : {};
}

/** A dagre graph of these nodes and edges (edges = [{ edge, index }]), laid out. */
export function runDagre(parts, sizes, settings) {
  const dagre = loadPackage('@dagrejs/dagre');
  const graph = new dagre.graphlib.Graph({ compound: true, multigraph: true });
  graph.setGraph(settings);
  graph.setDefaultEdgeLabel(() => ({}));
  for (const node of parts.nodes) graph.setNode(node.id, { ...sizes.nodes.get(node.id) });
  for (const { edge, index } of parts.edges) graph.setEdge(edge.from, edge.to, labelBoxFor(sizes.labels[index]), edgeName(index));
  for (const [childId, parentId] of parts.parents ?? []) {
    graph.setNode(parentId, graph.node(parentId) ?? {});
    graph.setParent(childId, parentId);
  }
  dagre.layout(graph);
  return graph;
}

/** The groups that hold at least one node. */
export function usedGroups(diagram) {
  const used = new Set(diagram.nodes.map((node) => node.group).filter(Boolean));
  return diagram.groups.filter((group) => used.has(group.id));
}

/**
 * Places every node, area and line with dagre in one layered layout (lines routed between boxes).
 * sizes = { nodes: Map(nodeId -> { width, height }), labels: [{ width, height } | null per edge] }.
 * Returns top-left corners per node, bounds per area, and per edge its points and label centre.
 */
export function layoutGraph(diagram, sizes) {
  const parts = {
    nodes: diagram.nodes,
    edges: diagram.edges.map((edge, index) => ({ edge, index })),
    parents: diagram.nodes.filter((node) => node.group).map((node) => [node.id, AREA_PREFIX + node.group]),
  };
  const graph = runDagre(parts, sizes, { rankdir: diagram.direction, nodesep: 60, ranksep: RANK_GAP[diagram.kind], edgesep: 24, marginx: 40, marginy: 40 });
  return {
    nodes: new Map(diagram.nodes.map((node) => [node.id, topLeftOf(graph.node(node.id))])),
    groups: new Map(usedGroups(diagram).map((group) => [group.id, boundsOf(graph.node(AREA_PREFIX + group.id))])),
    edges: diagram.edges.map((edge, index) => graph.edge({ v: edge.from, w: edge.to, name: edgeName(index) })),
  };
}
