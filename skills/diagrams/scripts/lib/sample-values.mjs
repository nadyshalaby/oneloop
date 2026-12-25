const MAX_EXAMPLES = 3;
const MAX_EXAMPLE_LENGTH = 70;

const shorten = (text) => (text.length > MAX_EXAMPLE_LENGTH ? `${text.slice(0, MAX_EXAMPLE_LENGTH - 1)}…` : text);
const isObject = (value) => typeof value === 'object' && value !== null;

/**
 * Example values per column from sample rows. samples = { "Order": [row, row] }: rows by type name.
 * A value that is itself a row of a known type is walked too, so one root object can fill many tables.
 * Returns Map("Type.column" -> up to 3 different values as text).
 */
export function examplesFrom(types, samples) {
  const byName = new Map(types.map((type) => [type.name, type]));
  const examples = new Map();
  const keep = (column, value) => {
    const text = shorten(String(value).replace(/\s+/g, ' ').trim());
    const known = examples.get(column) ?? [];
    if (text && known.length < MAX_EXAMPLES && !known.includes(text)) examples.set(column, [...known, text]);
  };
  const readValue = (column, member, value) => {
    if (Array.isArray(value)) value.forEach((entry) => readValue(column, member, entry));
    else if (!isObject(value)) keep(column, value ?? '');
    else if (member.typeText.startsWith('Record<')) Object.values(value).forEach((entry) => readValue(column, { ...member, typeText: '' }, entry));
    else member.typeNames.forEach((name) => readRow(name, value));
  };
  const readRow = (typeName, row) => {
    const type = byName.get(typeName);
    if (!type || !isObject(row)) return;
    type.parents.forEach((parent) => readRow(parent, row));
    type.members.forEach((member) => readValue(`${typeName}.${member.name}`, member, row[member.name]));
  };
  for (const [typeName, rows] of Object.entries(samples)) [rows].flat().forEach((row) => readRow(typeName, row));
  return examples;
}
