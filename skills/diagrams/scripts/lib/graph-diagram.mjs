import { layoutAreas } from './area-layout.mjs';
import { FRAME_INK, INK, MUTED_INK } from './excalidraw.constants.mjs';
import { layoutGraph } from './graph-layout.mjs';
import { fontsFor, nodeElements, sizeNode } from './node-shapes.mjs';
import { boundsOfElements, captionElements } from './scene-captions.mjs';
import { arrowElement, bindingAt, frameElement, linkBoundElements, textElement } from './scene-elements.mjs';
import { selfLoopRoute } from './self-loop.mjs';
import { outlinePoint } from './shape-outline.mjs';
import { measureLines } from './text-measure.mjs';

const FRAME_PADDING = 20;
const FAINT_OPACITY = 35;

function frameElements(diagram, layout) {
  return diagram.groups
    .filter((group) => layout.groups.has(group.id))
    .map((group) => {
      const area = layout.groups.get(group.id);
      const box = { x: area.x - FRAME_PADDING, y: area.y - FRAME_PADDING, width: area.width + 2 * FRAME_PADDING, height: area.height + 2 * FRAME_PADDING };
      return frameElement({ id: `frame-${group.id}`, ...box, stroke: FRAME_INK }, group.label);
    });
}

/** dagre ends lines on a shape's bounding box; diamonds and ellipses need their real outline. */
function touchOutlines(points, route) {
  if (points.length < 2) return points;
  const start = route.from.type === 'rectangle' ? points[0] : outlinePoint(route.from, points[1]);
  const end = route.to.type === 'rectangle' ? points.at(-1) : outlinePoint(route.to, points.at(-2));
  return [start, ...points.slice(1, -1), end];
}

function edgeElements(edge, route) {
  const points = touchOutlines(route.points, route);
  const look = { stroke: route.isCrossArea || edge.isFaint ? MUTED_INK : INK, opacity: edge.isFaint ? FAINT_OPACITY : 100 };
  const arrow = arrowElement({
    id: route.id,
    points,
    startBinding: bindingAt(route.from, points[0]),
    endBinding: bindingAt(route.to, points.at(-1)),
    startHead: edge.startHead,
    endHead: edge.endHead,
    strokeStyle: edge.isDashed ? 'dashed' : 'solid',
    ...look,
    isCurved: points.length > 2 && !route.isSharp,
  });
  if (!edge.label) return [arrow];
  const label = textElement({
    id: `${route.id}-label`,
    x: route.labelAt.x - route.labelSize.width / 2,
    y: route.labelAt.y - route.labelSize.height / 2,
    ...route.labelSize,
    text: edge.label,
    font: route.font,
    align: 'center',
    valign: 'middle',
    containerId: route.id,
    color: look.stroke,
    opacity: look.opacity,
  });
  return [arrow, label];
}

/** Every element of an ERD, UML class or flow diagram, laid out and tied together. */
export function buildGraphScene(diagram) {
  const fonts = fontsFor(diagram);
  const sizes = new Map(diagram.nodes.map((node) => [node.id, sizeNode(node, fonts)]));
  const labelSizes = diagram.edges.map((edge) => (edge.label ? measureLines([edge.label], fonts.label) : null));
  const placeAll = diagram.layout === 'areas' ? layoutAreas : layoutGraph;
  const layout = placeAll(diagram, { nodes: sizes, labels: labelSizes });
  const nodes = diagram.nodes.flatMap((node) =>
    nodeElements(node, { at: layout.nodes.get(node.id), size: sizes.get(node.id), fonts, frameId: node.group ? `frame-${node.group}` : null }),
  );
  const shapes = new Map(nodes.map((element) => [element.id, element]));
  const loopsSoFar = new Map();
  const loopRoute = (edge, index) => {
    const order = loopsSoFar.get(edge.from) ?? 0;
    loopsSoFar.set(edge.from, order + 1);
    return selfLoopRoute({ ...layout.nodes.get(edge.from), ...sizes.get(edge.from) }, order, labelSizes[index]);
  };
  const edges = diagram.edges.flatMap((edge, index) => {
    const laidOut = edge.from === edge.to ? loopRoute(edge, index) : layout.edges[index];
    const route = {
      id: `edge-${index}`,
      points: laidOut.points,
      from: shapes.get(edge.from),
      to: shapes.get(edge.to),
      labelAt: laidOut,
      labelSize: labelSizes[index],
      font: fonts.label,
      isCrossArea: Boolean(laidOut.isCrossArea),
      isSharp: Boolean(laidOut.isCrossArea || laidOut.isSelfLoop),
    };
    return edgeElements(edge, route);
  });
  const frames = frameElements(diagram, layout);
  const drawn = [...nodes, ...edges, ...frames];
  return linkBoundElements([...captionElements(diagram, boundsOfElements(drawn)), ...drawn]);
}
