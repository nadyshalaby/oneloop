/** Where the line from a shape's centre toward a point leaves the shape's real outline. */
export function outlinePoint(shape, toward) {
  const centre = { x: shape.x + shape.width / 2, y: shape.y + shape.height / 2 };
  const dx = toward.x - centre.x;
  const dy = toward.y - centre.y;
  if (dx === 0 && dy === 0) return centre;
  const halfWidth = shape.width / 2;
  const halfHeight = shape.height / 2;
  const reach = {
    diamond: () => 1 / (Math.abs(dx) / halfWidth + Math.abs(dy) / halfHeight),
    ellipse: () => 1 / Math.hypot(dx / halfWidth, dy / halfHeight),
    rectangle: () => Math.min(halfWidth / Math.abs(dx || Number.EPSILON), halfHeight / Math.abs(dy || Number.EPSILON)),
  };
  const scale = (reach[shape.type] ?? reach.rectangle)();
  return { x: centre.x + dx * scale, y: centre.y + dy * scale };
}
