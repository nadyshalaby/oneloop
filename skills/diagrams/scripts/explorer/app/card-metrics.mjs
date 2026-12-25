import { CARD } from './card.constants.mjs';

/** The rows a card shows at a detail level, each with its index in the full list. */
export function visibleRows(node, detail) {
  const indexed = node.rows.map((row, index) => ({ ...row, index }));
  if (detail === 'names') return [];
  if (detail === 'keys') return indexed.filter((row) => row.key === 'PK' || row.key === 'FK');
  return indexed;
}

export function cardHeight(node, detail) {
  const count = visibleRows(node, detail).length;
  return CARD.HEADER + (count > 0 ? count * CARD.ROW + 2 * CARD.PAD : 0);
}
