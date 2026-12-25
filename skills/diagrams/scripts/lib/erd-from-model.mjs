import { basename } from 'node:path';

import { makeNoteReader, noteGaps } from './column-notes.mjs';

const FOREIGN_KEY = /^(.+?)(Ids?|IDs?)$/;
const MAX_TYPE_LENGTH = 38;
const EMBEDDED_LEGEND = 'Dashed box = no id of its own, stored inside the box its dashed line comes from';
const NO_KEY = { isForeignKey: false, isPolymorphic: false, targets: [] };

const groupIdOf = (file) => basename(file).replace(/(\.types)?\.tsx?$/, '');
const labelOf = (groupId) => groupId.replace(/[-_.]+/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase());
const shorten = (text) => (text.length > MAX_TYPE_LENGTH ? `${text.slice(0, MAX_TYPE_LENGTH - 1)}…` : text);
const isMaybeEmpty = (member) => member.isNullable || member.isOptional;

/** Finds the table a foreign-key stem like "order" or "source" points at: alias, exact, then a unique prefix or suffix. */
function makeTableFinder(tables, aliases) {
  const names = tables.map((table) => table.name);
  return (stem) => {
    const key = stem.toLowerCase();
    const alias = aliases[stem] ?? aliases[key];
    if (alias && names.includes(alias)) return alias;
    const exact = names.find((name) => name.toLowerCase() === key);
    if (exact) return exact;
    const prefixed = names.filter((name) => name.toLowerCase().startsWith(key));
    if (prefixed.length === 1) return prefixed[0];
    const suffixed = names.filter((name) => name.toLowerCase().endsWith(key));
    return suffixed.length === 1 ? suffixed[0] : null;
  };
}

/**
 * The tables one property points at. A polymorphic hint ("Comment.subjectId": { "Order": "Order", ... })
 * gives one target per kind; otherwise an `xxxId` / `xxxIds` name points at the table it names.
 */
function makeKeyReader(findTable, polymorphic) {
  return (type, member) => {
    const kinds = polymorphic[`${type.name}.${member.name}`];
    if (kinds) {
      const targets = Object.entries(kinds).map(([kind, table]) => ({ table: findTable(table), label: `${member.name} (${kind})`, wanted: table }));
      return { isForeignKey: true, isPolymorphic: true, targets };
    }
    const match = FOREIGN_KEY.exec(member.name);
    if (!match || member.name === 'id') return NO_KEY;
    const idType = member.typeNames.find((name) => FOREIGN_KEY.test(name));
    const table = (idType ? findTable(FOREIGN_KEY.exec(idType)[1]) : null) ?? findTable(match[1]);
    return { isForeignKey: true, isPolymorphic: false, targets: [{ table, label: member.name, wanted: match[1] }] };
  };
}

/** Types without an id that a table (or another such type) holds: they become dashed "stored inside" boxes. */
function embeddedTypes(tables, byName, excluded) {
  const tableNames = new Set(tables.map((table) => table.name));
  const found = new Map();
  const queue = [...tables];
  while (queue.length > 0) {
    const owner = queue.shift();
    const held = owner.members.flatMap((member) => member.typeNames).map((name) => byName.get(name));
    for (const type of held) {
      if (!type || tableNames.has(type.name) || found.has(type.name) || excluded.has(type.name)) continue;
      found.set(type.name, type);
      queue.push(type);
    }
  }
  return [...found.values()];
}

/** How many of the other side one property can hold: many, maybe one, or exactly one. */
function countEnd(member) {
  if (member.isArray) return 'zero_or_many';
  return isMaybeEmpty(member) ? 'zero_or_one' : 'exactly_one';
}

function memberLinks(type, member, context) {
  const key = context.keyOf(type, member);
  if (key.isForeignKey) {
    return key.targets
      .filter(({ table }) => table)
      .map(({ table, label }) => ({
        from: table,
        to: type.name,
        fromEnd: key.isPolymorphic ? 'zero_or_one' : countEnd(member),
        toEnd: 'zero_or_many',
        label,
        ...(context.hubs.has(table) ? { faint: true } : {}),
      }));
  }
  return member.typeNames
    .filter((name) => context.nodeNames.has(name))
    .map((name) => ({ from: type.name, to: name, fromEnd: 'exactly_one', toEnd: countEnd(member), label: member.name, dashed: true }));
}

function fieldOf(type, member, context) {
  const name = `${member.name}${member.isOptional ? '?' : ''}`;
  const key = context.keyOf(type, member);
  const found = key.targets.filter(({ table }) => table).map(({ table }) => table);
  if (key.isPolymorphic) return { name, type: `→ 1 of ${found.length} tables (see lines)`, key: 'FK' };
  if (member.name === 'id') return { name, type: shorten(member.typeText), key: 'PK' };
  if (found.length === 0) return { name, type: shorten(member.typeText), key: '' };
  const count = member.isArray ? `${found[0]}[]` : found[0];
  return { name, type: `→ ${count}${member.isNullable ? ' | null' : ''}`, key: 'FK' };
}

function nodeOf(type, context) {
  const fields = type.members.map((member) => ({ ...fieldOf(type, member, context), ...context.notesOf(type, member) }));
  const about = context.tableNotes[type.name] ?? type.about;
  return { id: type.name, title: type.name, group: groupIdOf(type.file), dashed: context.embeddedNames.has(type.name), ...(about ? { about } : {}), fields };
}

function unresolvedKeys(drawn, context) {
  return drawn.flatMap((type) =>
    type.members.flatMap((member) =>
      context
        .keyOf(type, member)
        .targets.filter(({ table }) => !table)
        .map(({ wanted }) => `${type.name}.${member.name} (${wanted})`),
    ),
  );
}

function legendOf(spec, embedded, hubs) {
  return [
    'PK = the row id   FK = points to another table (→ shows which)',
    "Line ends: | one   o| zero or one   crow's foot = many",
    ...(embedded.length > 0 ? [EMBEDDED_LEGEND] : []),
    ...[...hubs].map((hub) => `Faint lines go to ${hub}: almost every table has a "→ ${hub}" row`),
    ...(spec.layout === 'areas' ? ['Grey lines run between areas, black lines stay inside one'] : []),
  ];
}

/**
 * Turns TypeScript model types into an ERD spec: a type with an `id` is a table, `xxxId` / `xxxIds`
 * point at the table they name, and id-less types a table holds become dashed boxes inside it.
 * hints = { exclude, include, embed, hubs, aliases, polymorphic, relations, title, direction, layout, tables, columns }.
 * samples = { "Order": [rows] } gives the example values. Returns { spec, unresolved, undescribed, unknownHints }.
 */
export function modelToErd(types, hints, samples = {}) {
  const excluded = new Set(hints.exclude ?? []);
  const included = new Set(hints.include ?? []);
  const neverTables = new Set([...excluded, ...(hints.embed ?? [])]);
  const byName = new Map(types.map((type) => [type.name, type]));
  const tables = types.filter((type) => !neverTables.has(type.name) && (included.has(type.name) || type.members.some((member) => member.name === 'id')));
  const embedded = embeddedTypes(tables, byName, excluded);
  const context = {
    keyOf: makeKeyReader(makeTableFinder(tables, hints.aliases ?? {}), hints.polymorphic ?? {}),
    nodeNames: new Set([...tables, ...embedded].map((type) => type.name)),
    embeddedNames: new Set(embedded.map((type) => type.name)),
    hubs: new Set(hints.hubs ?? []),
    notesOf: makeNoteReader(types, hints, samples),
    tableNotes: hints.tables ?? {},
  };
  const drawn = types.filter((type) => context.nodeNames.has(type.name));
  const extendsLinks = drawn.flatMap((type) => type.parents.filter((parent) => context.nodeNames.has(parent)).map((parent) => ({ from: type.name, to: parent, toEnd: 'triangle_outline', label: 'extends' })));
  const layout = { layout: hints.layout ?? (drawn.length > 15 ? 'areas' : 'layered') };
  const spec = {
    title: hints.title ?? 'Data model',
    kind: 'erd',
    direction: hints.direction ?? 'LR',
    ...layout,
    legend: legendOf(layout, embedded, context.hubs),
    groups: [...new Set(drawn.map((type) => groupIdOf(type.file)))].map((id) => ({ id, label: labelOf(id) })),
    nodes: drawn.map((type) => nodeOf(type, context)),
    edges: [...drawn.flatMap((type) => type.members.flatMap((member) => memberLinks(type, member, context))), ...extendsLinks, ...(hints.relations ?? [])],
  };
  return { spec, unresolved: unresolvedKeys(drawn, context), ...noteGaps(drawn, hints, context.notesOf) };
}
