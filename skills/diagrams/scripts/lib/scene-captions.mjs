import { FONT_FAMILY, FONT_SIZE, MUTED_INK } from './excalidraw.constants.mjs';
import { textElement } from './scene-elements.mjs';
import { measureLines } from './text-measure.mjs';

const DEFAULT_LEGENDS = {
  erd: ['PK = the row id   FK = points to another table', "Line ends: | one   o| zero or one   crow's foot = many"],
  class: ['Hollow triangle = extends   filled diamond = owns (composition)   hollow diamond = has (aggregation)'],
};

/** Lines and arrows keep their points relative to x, y and may run up or left of it. */
function cornersOf(element) {
  if (Array.isArray(element.points)) return element.points.map(([dx, dy]) => ({ x: element.x + dx, y: element.y + dy }));
  return [{ x: element.x, y: element.y }, { x: element.x + element.width, y: element.y + element.height }];
}

/** The smallest box around every element. */
export function boundsOfElements(elements) {
  const corners = elements.flatMap(cornersOf);
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

/** Captions grow with the drawing so the title still reads when the whole thing is zoomed to fit. */
function captionSize(bounds, base, share) {
  return Math.round(Math.min(base * 4, Math.max(base, (bounds.maxX - bounds.minX) * share)));
}

/** The diagram title above the drawing and the legend under it. */
export function captionElements(diagram, bounds) {
  const family = diagram.isHandDrawn ? FONT_FAMILY.HAND : FONT_FAMILY.SANS;
  const captions = [];
  if (diagram.title) {
    const font = { family, size: captionSize(bounds, FONT_SIZE.TITLE, 1 / 45) };
    const size = measureLines([diagram.title], font);
    const gap = Math.max(70, font.size * 2.5);
    captions.push(textElement({ id: 'diagram-title', x: bounds.minX, y: bounds.minY - size.height - gap, ...size, text: diagram.title, font }));
  }
  const legend = diagram.legend.length > 0 ? diagram.legend : (DEFAULT_LEGENDS[diagram.kind] ?? []);
  if (legend.length > 0) {
    const font = { family, size: captionSize(bounds, FONT_SIZE.LEGEND, 1 / 110) };
    const size = measureLines(legend, font);
    captions.push(textElement({ id: 'diagram-legend', x: bounds.minX, y: bounds.maxY + 40, ...size, text: legend.join('\n'), font, color: MUTED_INK }));
  }
  return captions;
}
