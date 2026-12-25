const MAX_VALUES_LENGTH = 30;
const SEPARATOR = ' | ';

/** The values that fit, then how many more there are: "Draft | In review +2". */
function shortList(values) {
  const joined = values.join(SEPARATOR);
  if (joined.length <= MAX_VALUES_LENGTH) return joined;
  let count = 1;
  while (values.slice(0, count + 1).join(SEPARATOR).length <= MAX_VALUES_LENGTH) count += 1;
  return `${values.slice(0, count).join(SEPARATOR)} +${values.length - count}`;
}

/** What a field's type column shows: its possible values when it has a closed list, else its type. */
export function typeCell(field) {
  const type = field.type ?? '';
  if (!field.values?.length || type.startsWith('→')) return type;
  const list = shortList(field.values);
  const inner = type.replace(/\s*\|\s*null$/, '');
  const shown = inner.endsWith('[]') ? `(${list})[]` : list;
  return inner === type ? shown : `${shown} | null`;
}
