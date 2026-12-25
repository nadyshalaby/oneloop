import { FONT_FAMILY, FONT_SIZE, MIN_BOX_WIDTH, PADDING, PAPER } from './excalidraw.constants.mjs';
import { lineElement, shapeElement, textElement } from './scene-elements.mjs';
import { measureLines } from './text-measure.mjs';

const SHAPE_GROWTH = { rectangle: 1, ellipse: 1.35, diamond: 1.75 };

/** The three fonts a graph diagram uses: box titles, the rows under them, and line labels. */
export function fontsFor(diagram) {
  const family = diagram.isHandDrawn ? FONT_FAMILY.HAND : FONT_FAMILY.SANS;
  return {
    header: { family, size: FONT_SIZE.HEADER },
    row: { family: FONT_FAMILY.MONO, size: FONT_SIZE.ROW },
    label: { family, size: FONT_SIZE.LABEL },
  };
}

const hasRows = (node) => node.sections.length > 0;

function sizeLabelShape(node, fonts) {
  const label = measureLines(node.title.split('\n'), fonts.header);
  const growth = SHAPE_GROWTH[node.shape];
  return {
    width: Math.max(MIN_BOX_WIDTH, (label.width + 2 * PADDING) * growth),
    height: (label.height + 2 * PADDING) * growth,
  };
}

function sizeRowBox(node, fonts) {
  const title = measureLines([node.title], fonts.header);
  const sections = node.sections.map((lines) => measureLines(lines, fonts.row));
  const headerHeight = title.height + 1.4 * PADDING;
  const sectionHeights = sections.map((section) => section.height + 1.2 * PADDING);
  return {
    width: Math.max(MIN_BOX_WIDTH, title.width + 2 * PADDING, ...sections.map((section) => section.width + 2 * PADDING)),
    height: headerHeight + sectionHeights.reduce((sum, height) => sum + height, 0),
    headerHeight,
    titleHeight: title.height,
    sectionHeights,
  };
}

/** How big a node's box must be to fit its title and rows. */
export function sizeNode(node, fonts) {
  return hasRows(node) ? sizeRowBox(node, fonts) : sizeLabelShape(node, fonts);
}

function labelShapeElements(node, place) {
  const { size, fonts } = place;
  const strokeStyle = node.isDashed ? 'dashed' : 'solid';
  const shape = shapeElement(node.shape, { id: node.id, ...place.at, ...size, fill: node.color, strokeStyle, frameId: place.frameId, roundness: { type: 3 } });
  const label = measureLines(node.title.split('\n'), fonts.header);
  const text = textElement({
    id: `${node.id}-label`,
    x: place.at.x + (size.width - label.width) / 2,
    y: place.at.y + (size.height - label.height) / 2,
    ...label,
    text: node.title,
    font: fonts.header,
    align: 'center',
    valign: 'middle',
    containerId: node.id,
    frameId: place.frameId,
  });
  return [shape, text];
}

function sectionElements(node, place, box) {
  const common = { groupIds: [`box-${node.id}`], frameId: place.frameId };
  const elements = [];
  let top = place.at.y + box.headerHeight;
  node.sections.forEach((lines, index) => {
    if (index > 0) elements.push(lineElement({ id: `${node.id}-rule-${index}`, points: [{ x: place.at.x, y: top }, { x: place.at.x + box.width, y: top }], ...common }));
    const size = measureLines(lines, place.fonts.row);
    elements.push(textElement({ id: `${node.id}-rows-${index}`, x: place.at.x + PADDING, y: top + 0.6 * PADDING, ...size, text: lines.join('\n'), font: place.fonts.row, ...common }));
    top += box.sectionHeights[index];
  });
  return elements;
}

function rowBoxElements(node, place) {
  const box = place.size;
  const common = { groupIds: [`box-${node.id}`], frameId: place.frameId, strokeStyle: node.isDashed ? 'dashed' : 'solid' };
  const body = shapeElement('rectangle', { id: node.id, ...place.at, width: box.width, height: box.height, fill: PAPER, ...common });
  const header = shapeElement('rectangle', { id: `${node.id}-header`, ...place.at, width: box.width, height: box.headerHeight, fill: node.color, ...common });
  const titleSize = measureLines([node.title], place.fonts.header);
  const title = textElement({
    id: `${node.id}-title`,
    x: place.at.x + PADDING,
    y: place.at.y + (box.headerHeight - box.titleHeight) / 2,
    ...titleSize,
    text: node.title,
    font: place.fonts.header,
    ...common,
  });
  return [body, header, title, ...sectionElements(node, place, box)];
}

/** The Excalidraw elements for one node, its top-left corner at place.at. The main shape's id is the node id. */
export function nodeElements(node, place) {
  return hasRows(node) ? rowBoxElements(node, place) : labelShapeElements(node, place);
}
