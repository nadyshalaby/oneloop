/** The outline of a diamond or an ellipse that fills a box, or '' for a shape that is a plain card. */
export function shapePath(shape, box) {
  const { x, y, width, height } = box;
  const middleX = x + width / 2;
  const middleY = y + height / 2;
  if (shape === 'diamond') return `M ${middleX} ${y} L ${x + width} ${middleY} L ${middleX} ${y + height} L ${x} ${middleY} Z`;
  if (shape === 'ellipse') return `M ${x} ${middleY} a ${width / 2} ${height / 2} 0 1 0 ${width} 0 a ${width / 2} ${height / 2} 0 1 0 ${-width} 0 Z`;
  return '';
}
