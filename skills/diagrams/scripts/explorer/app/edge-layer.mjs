import { escapeHtml } from './dom.mjs';
import { curveFor } from './edge-geometry.mjs';

/** Line-end symbols in a 26 x 16 box, tip at the right edge, touching the card. */
const END_SHAPES = {
  cardinality_one: 'M 18 2 V 14',
  cardinality_exactly_one: 'M 14 2 V 14 M 19 2 V 14',
  cardinality_zero_or_one: 'M 19 2 V 14 M 12 8 m -4 0 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0',
  cardinality_many: 'M 12 8 L 26 1 M 12 8 L 26 15',
  cardinality_one_or_many: 'M 12 8 L 26 1 M 12 8 L 26 15 M 10 2 V 14',
  cardinality_zero_or_many: 'M 12 8 L 26 1 M 12 8 L 26 15 M 8 8 m -4 0 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0',
  triangle_outline: 'M 26 8 L 12 1 V 15 Z',
  triangle: 'M 26 8 L 12 1 V 15 Z',
  diamond: 'M 26 8 L 18 2 L 10 8 L 18 14 Z',
  diamond_outline: 'M 26 8 L 18 2 L 10 8 L 18 14 Z',
  arrow: 'M 14 2 L 26 8 L 14 14',
  bar: 'M 24 2 V 14',
  circle: 'M 22 8 m -4 0 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0',
  circle_outline: 'M 22 8 m -4 0 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0',
};
const FILLED = new Set(['triangle', 'diamond', 'circle']);
const LOOKS = ['plain', 'faint', 'hot'];

const markerId = (shape, look) => `end-${shape}-${look}`;

function markerDefs() {
  return LOOKS.flatMap((look) =>
    Object.entries(END_SHAPES).map(
      ([shape, path]) =>
        `<marker id="${markerId(shape, look)}" viewBox="0 0 26 16" markerWidth="26" markerHeight="16" refX="26" refY="8" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path class="end ${look}${FILLED.has(shape) ? ' filled' : ''}" d="${path}"/></marker>`,
    ),
  ).join('');
}

const headRef = (shape, look) => (shape && END_SHAPES[shape] ? `url(#${markerId(shape, look)})` : '');

function lookOf(line, selected) {
  if (selected && line.edges.some((edge) => edge.from === selected || edge.to === selected)) return 'hot';
  return line.edges.every((edge) => edge.isFaint) ? 'faint' : 'plain';
}

function lineMarkup(line, selected) {
  const look = lookOf(line, selected);
  const { path, middle, isBeside } = curveFor(line);
  const text = line.isMerged ? `${line.edges.length} line${line.edges.length === 1 ? '' : 's'}` : line.edge.label;
  const ends = line.isMerged ? '' : ` marker-start="${headRef(line.edge.startHead, look)}" marker-end="${headRef(line.edge.endHead, look)}"`;
  const isShown = text && (look === 'hot' || line.hasWords);
  const label = isShown ? `<text class="line-label${isBeside ? ' beside' : ''}" x="${middle.x}" y="${middle.y}">${escapeHtml(text)}</text>` : '';
  const title = `${line.edges.map((edge) => `${edge.from} – ${edge.to}${edge.label ? `: ${edge.label}` : ''}`).join('\n')}`;
  return `<g class="line ${look}${line.edge.isDashed ? ' dashed' : ''}"><path class="hit" d="${path}"><title>${escapeHtml(title)}</title></path><path d="${path}"${ends}/>${label}</g>`;
}

/** The SVG for every visible line; hot ones (the picked table's) go last, on top. */
export function linesMarkup(lines, selected) {
  const ordered = [...lines].sort((first, second) => (lookOf(first, selected) === 'hot' ? 1 : 0) - (lookOf(second, selected) === 'hot' ? 1 : 0));
  return `<defs>${markerDefs()}</defs>${ordered.map((line) => lineMarkup(line, selected)).join('')}`;
}

export function drawLines(svg, lines, selected) {
  svg.innerHTML = linesMarkup(lines, selected);
}
