import { randomInt } from 'node:crypto';

import { INK, LINE_HEIGHT } from './excalidraw.constants.mjs';

const newSeed = () => randomInt(1, 2 ** 31 - 1);

/** The fields every Excalidraw element carries (see _ExcalidrawElementBase in packages/element/src/types.ts). */
function elementBase(kind, box) {
  const now = Date.now();
  return {
    id: box.id,
    type: kind,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    angle: 0,
    strokeColor: box.stroke ?? INK,
    backgroundColor: box.fill ?? 'transparent',
    fillStyle: 'solid',
    strokeWidth: box.strokeWidth ?? 1,
    strokeStyle: box.strokeStyle ?? 'solid',
    roughness: 0,
    opacity: box.opacity ?? 100,
    groupIds: box.groupIds ?? [],
    frameId: box.frameId ?? null,
    roundness: box.roundness ?? null,
    seed: newSeed(),
    version: 1,
    versionNonce: newSeed(),
    index: null,
    isDeleted: false,
    boundElements: [],
    updated: now,
    created: now,
    link: null,
    locked: false,
  };
}

/** A rectangle, ellipse or diamond. */
export function shapeElement(kind, box) {
  return elementBase(kind, box);
}

/** A text block. A containerId puts it inside a shape or on an arrow, centred by Excalidraw. */
export function textElement(spec) {
  return {
    ...elementBase('text', { ...spec, stroke: spec.color }),
    text: spec.text,
    originalText: spec.text,
    fontSize: spec.font.size,
    fontFamily: spec.font.family,
    textAlign: spec.align ?? 'left',
    verticalAlign: spec.valign ?? 'top',
    containerId: spec.containerId ?? null,
    autoResize: true,
    lineHeight: LINE_HEIGHT[spec.font.family],
  };
}

/** Points are absolute; Excalidraw stores them relative to the first one. */
function relativePath(points) {
  const [first] = points;
  const relative = points.map((point) => [point.x - first.x, point.y - first.y]);
  const xs = relative.map(([x]) => x);
  const ys = relative.map(([, y]) => y);
  return {
    x: first.x,
    y: first.y,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    points: relative,
  };
}

/** An arrow along absolute points, with Excalidraw arrowhead names at each end (null = none). */
export function arrowElement(spec) {
  const path = relativePath(spec.points);
  return {
    ...elementBase('arrow', { ...spec, ...path, roundness: spec.isCurved ? { type: 2 } : null }),
    points: path.points,
    lastCommittedPoint: null,
    startBinding: spec.startBinding ?? null,
    endBinding: spec.endBinding ?? null,
    startArrowhead: spec.startHead ?? null,
    endArrowhead: spec.endHead ?? null,
    elbowed: false,
  };
}

/** A plain line (no heads, never bound), e.g. a lifeline or a rule between box sections. */
export function lineElement(spec) {
  const path = relativePath(spec.points);
  return {
    ...elementBase('line', { ...spec, ...path }),
    points: path.points,
    lastCommittedPoint: null,
    startBinding: null,
    endBinding: null,
    startArrowhead: null,
    endArrowhead: null,
  };
}

/** A named frame: Excalidraw draws the name above it and moves its children with it. */
export function frameElement(box, name) {
  return { ...elementBase('frame', box), name };
}

/** Ties an arrow end to a shape at the point where it touches it, so the arrow follows the shape. */
export function bindingAt(shape, point) {
  const clamp = (ratio) => Math.min(1, Math.max(0, ratio));
  return {
    elementId: shape.id,
    fixedPoint: [clamp((point.x - shape.x) / shape.width), clamp((point.y - shape.y) / shape.height)],
    mode: 'orbit',
  };
}

/** Fills every shape's boundElements from the texts inside it and the arrows tied to it. */
export function linkBoundElements(elements) {
  const bound = new Map();
  const note = (ownerId, entry) => {
    const known = bound.get(ownerId) ?? [];
    if (!known.some((existing) => existing.id === entry.id)) bound.set(ownerId, [...known, entry]);
  };
  for (const element of elements) {
    if (element.type === 'text' && element.containerId) note(element.containerId, { id: element.id, type: 'text' });
    if (element.type !== 'arrow') continue;
    if (element.startBinding) note(element.startBinding.elementId, { id: element.id, type: 'arrow' });
    if (element.endBinding) note(element.endBinding.elementId, { id: element.id, type: 'arrow' });
  }
  return elements.map((element) => ({ ...element, boundElements: bound.get(element.id) ?? [] }));
}
