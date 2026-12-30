import { visibleRows } from './card-metrics.mjs';
import { CARD } from './card.constants.mjs';
import { escapeHtml } from './dom.mjs';
import { linesMarkup } from './edge-layer.mjs';
import { HEAD_INK, PICTURE } from './picture.constants.mjs';
import { lifelinesOf, sceneBounds, visibleLines } from './scene.mjs';
import { shapePath } from './shape-path.mjs';

function styleOf({ palette, fontCss }) {
  const { ink, soft, contour, card, land } = palette;
  return `${fontCss}
text { font-family: Overpass, 'Helvetica Neue', Arial, sans-serif; }
.heading { font-size: 30px; font-weight: 800; fill: ${ink}; }
.frame { stroke: ${contour}; stroke-width: 2; stroke-dasharray: 6 5; fill-opacity: 0.12; }
.frame-title { font-size: 22px; font-weight: 800; fill: ${contour}; }
.card { fill: ${card}; stroke: ${ink}; stroke-width: 1; }
.card.dashed { stroke: ${soft}; stroke-width: 1.5; stroke-dasharray: 5 4; }
.title { font-size: 16px; font-weight: 800; fill: ${HEAD_INK}; }
.count { font-size: 13px; fill: ${HEAD_INK}; }
.row { font-family: 'Overpass Mono', Menlo, Consolas, monospace; font-size: 13px; fill: ${ink}; }
.key { font-weight: 600; }
.mark { font-weight: 600; fill: ${contour}; }
.type { fill: ${soft}; text-anchor: end; }
.line path { fill: none; stroke: ${ink}; stroke-width: 1.6; opacity: 0.55; }
.line.faint path { opacity: 0.22; }
.line.dashed path { stroke-dasharray: 7 6; }
.line .hit { display: none; }
.line-label { font-family: 'Overpass Mono', Menlo, Consolas, monospace; font-size: 14px; font-weight: 600; text-anchor: middle; dominant-baseline: middle; fill: ${ink}; stroke: ${land}; stroke-width: 6; paint-order: stroke; }
.line-label.beside { text-anchor: start; }
.lifeline { stroke: ${soft}; stroke-width: 2; stroke-dasharray: 6 5; }
.part { stroke: ${ink}; stroke-width: 1; opacity: 0.2; }
.middle { text-anchor: middle; dominant-baseline: central; }
.end { fill: ${land}; stroke: ${ink}; stroke-width: 1.6; }
.end.faint { opacity: 0.4; }
.end.filled { fill: ${ink}; }`;
}

const boxOf = (box) => `x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"`;

function shorten(text, width) {
  const room = Math.max(1, Math.floor(width / CARD.MONO_CHAR));
  return text.length > room ? `${text.slice(0, room - 1)}…` : text;
}

function rowMarkup(row, box, y) {
  const room = box.width - PICTURE.NAME_X - row.name.length * CARD.MONO_CHAR - PICTURE.TYPE_GAP - PICTURE.SIDE_X;
  const type = row.type ? `<text class="row type" x="${box.x + box.width - PICTURE.SIDE_X}" y="${y}">${escapeHtml(shorten(row.type, room))}</text>` : '';
  const mark = row.key ? `<text class="row mark" x="${box.x + PICTURE.SIDE_X}" y="${y}">${escapeHtml(row.key)}</text>` : '';
  const partTop = y - PICTURE.ROW_BASE - CARD.ROW / 2;
  const part = row.isPartStart ? `<path class="part" d="M ${box.x} ${partTop} H ${box.x + box.width}"/>` : '';
  return `${part}${mark}<text class="row${row.key === 'PK' ? ' key' : ''}" x="${box.x + PICTURE.NAME_X}" y="${y}">${escapeHtml(row.name)}</text>${type}`;
}

/** The coloured top of a card: round corners above, straight below when rows follow. */
function headPath(box) {
  const { CORNER } = PICTURE;
  const right = box.x + box.width;
  const bottom = box.y + CARD.HEADER;
  return `M ${box.x} ${bottom} V ${box.y + CORNER} Q ${box.x} ${box.y} ${box.x + CORNER} ${box.y} H ${right - CORNER} Q ${right} ${box.y} ${right} ${box.y + CORNER} V ${bottom} Z`;
}

/** A box with only a title: its shape in its colour, the title in the middle. */
function shapeMarkup(box) {
  const { node } = box;
  const look = `class="card${node.isDashed ? ' dashed' : ''}" style="fill:${node.color}"`;
  const path = shapePath(node.shape, box);
  const shape = path ? `<path ${look} d="${path}"/>` : `<rect ${look} ${boxOf(box)} rx="${PICTURE.CORNER}"/>`;
  return `<g>${shape}<text class="title middle" x="${box.x + box.width / 2}" y="${box.y + box.height / 2}">${escapeHtml(node.title)}</text></g>`;
}

function cardMarkup(box, detail) {
  const { node } = box;
  if (node.height) return shapeMarkup(box);
  const top = box.y + CARD.HEADER + CARD.PAD;
  const rows = visibleRows(node, detail).map((row, at) => rowMarkup(row, box, top + (at + 0.5) * CARD.ROW + PICTURE.ROW_BASE)).join('');
  const isBare = box.height <= CARD.HEADER;
  const head = isBare ? `<rect ${boxOf(box)} rx="${PICTURE.CORNER}" fill="${node.color}"/>` : `<path d="${headPath(box)}" fill="${node.color}"/>`;
  const outline = `<rect class="card${node.isDashed ? ' dashed' : ''}" ${boxOf(box)} rx="${PICTURE.CORNER}"`;
  return `<g>${outline}/>${head}${outline} style="fill:none"/><text class="title" x="${box.x + PICTURE.TITLE_X}" y="${box.y + 26}">${escapeHtml(node.title)}</text>${rows}</g>`;
}

const frameMarkup = (frame) =>
  `<rect class="frame" ${boxOf(frame)} rx="18" fill="${frame.group.color}"/><text class="frame-title" x="${frame.x + 6}" y="${frame.y - 8}">${escapeHtml(frame.group.label)} ${frame.count}</text>`;

const lifelineMarkup = (line) => `<path class="lifeline" d="M ${line.x} ${line.y} v ${line.height}"/>`;

const chipMarkup = (chip, countText) =>
  `<rect ${boxOf(chip)} rx="12" fill="${chip.group.color}"/><text class="title" x="${chip.x + 16}" y="${chip.y + 26}">${escapeHtml(chip.group.label)}</text><text class="count" x="${chip.x + 16}" y="${chip.y + 45}">${countText}</text>`;

/**
 * What the map shows now as one SVG text, with the title on top and nothing loaded from outside.
 * `look` holds the resolved colours and the letters: { palette, fontCss }.
 */
export function pictureOf(scene, look) {
  const bounds = sceneBounds(scene);
  const left = bounds.x - PICTURE.MARGIN;
  const top = bounds.y - PICTURE.MARGIN - PICTURE.HEADING;
  const { title } = scene.index.diagram;
  const width = Math.ceil(Math.max(bounds.width, title.length * 17) + 2 * PICTURE.MARGIN);
  const height = Math.ceil(bounds.height + 2 * PICTURE.MARGIN + PICTURE.HEADING);
  const layers = [
    `<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="${look.palette.land}"/>`,
    `<text class="heading" x="${bounds.x}" y="${top + PICTURE.MARGIN + 14}">${escapeHtml(title)}</text>`,
    ...[...scene.frames.values()].map(frameMarkup),
    ...lifelinesOf(scene).map(lifelineMarkup),
    linesMarkup(visibleLines(scene), null),
    ...[...scene.chips.values()].map((chip) => chipMarkup(chip, scene.index.countOf(chip.count))),
    ...[...scene.cards.values()].map((box) => cardMarkup(box, scene.store.detail)),
  ];
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}"><style>${styleOf(look)}</style>${layers.join('')}</svg>`;
  return { markup, width, height };
}
