import { examplesFrom } from './sample-values.mjs';

const noteFrom = (hint) => (typeof hint === 'string' ? { about: hint } : (hint ?? {}));
const isFilled = (value) => (Array.isArray(value) ? value.length > 0 : Boolean(value));
const onlyFilled = (note) => Object.fromEntries(Object.entries(note).filter(([, value]) => isFilled(value)));

/**
 * Reads what is known about each column: { about, values, examples }. A hint wins over the code's own
 * comment; examples come from the hint, then `@example` tags, then the sample rows.
 * hints.columns = { "Order.status": "text" or { about, values, examples }, "*.shopId": ... } ("*" = any table).
 */
export function makeNoteReader(types, hints, samples) {
  const columns = hints.columns ?? {};
  const sampled = examplesFrom(types, samples);
  return (type, member) => {
    const column = `${type.name}.${member.name}`;
    const hint = { ...noteFrom(columns[`*.${member.name}`]), ...onlyFilled({ about: member.about }), ...noteFrom(columns[column]) };
    const values = hint.values ?? member.values;
    const examples = [hint.examples, member.examples, sampled.get(column)].find(isFilled) ?? [];
    return onlyFilled({ about: hint.about, values, examples: isFilled(values) ? [] : examples });
  };
}

/** Columns nobody described, and hints that name a table or column that isn't drawn (a typo or an old name). */
export function noteGaps(drawn, hints, notesOf) {
  const all = drawn.flatMap((type) => type.members.map((member) => ({ column: `${type.name}.${member.name}`, anyTable: `*.${member.name}`, note: notesOf(type, member) })));
  const known = new Set(all.flatMap(({ column, anyTable }) => [column, anyTable]));
  const tables = new Set(drawn.map((type) => type.name));
  return {
    undescribed: all.filter(({ note }) => !note.about).map(({ column }) => column),
    unknownHints: [...Object.keys(hints.columns ?? {}).filter((column) => !known.has(column)), ...Object.keys(hints.tables ?? {}).filter((table) => !tables.has(table))],
  };
}
