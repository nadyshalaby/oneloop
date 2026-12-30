# Diagram spec format

One JSON file per diagram, named `<name>.diagram.json`. `explore.mjs` turns it into `<name>.html`.
The spec is the source of truth: change the spec and make the page again, never edit the page by hand.
Working examples for every kind are in `../examples/`.

## Top level

| Key | Value | Default |
|---|---|---|
| `kind` | `erd`, `class`, `flow` or `sequence` (required) | |
| `title` | the page's title, and the name of every file it saves; give each diagram its own | `Diagram` |
| `direction` | `TB`, `LR`, `BT`, `RL` | `LR` for flow, else `TB` |
| `layout` | `layered` (one dagre layout) or `areas` (each group laid out alone, groups tiled, lines between areas routed around every box with corners only; use for 15+ boxes) | `layered` |
| `legend` | lines of text under "How to read and move" | one or two lines per kind |
| `groups` | `[{ "id", "label", "color" }]` areas drawn as named frames | from the nodes' `group` |
| `nodes` | boxes (erd, class, flow) | |
| `edges` | lines between boxes | |
| `participants`, `messages` | sequence diagrams only | |

Colours: `blue`, `green`, `yellow`, `red`, `violet`, `cyan`, `orange`, `pink`, `teal`, `gray`, or a hex code.
Their exact values and every other theme option are in `look.md`.

## Nodes (erd, class, flow)

| Key | Value |
|---|---|
| `id` | unique, used by edges (required) |
| `title` | shown in the header; defaults to the id |
| `group` | the area it sits in |
| `color` | header colour; defaults to its group's colour |
| `dashed` | `true` for a dashed outline (e.g. a value stored inside its parent) |
| `shape` | flow, for a box with only a title: `rectangle`, `ellipse`, `diamond` |
| `fields` | erd: `[{ "name", "type", "key": "PK" or "FK" or "", "about", "values", "examples" }]`, see "What a column means" |
| `attributes`, `methods` | class: lists of text lines, drawn as two compartments |
| `rows` | any kind: plain text lines under the title |
| `note` | one extra line at the bottom |
| `about` | one or two plain sentences on what it is; the page shows them when the box is picked |

A flow or class node with no `attributes`, `methods`, `rows` or `note` is drawn as a shape with its title in the
middle. Anything else is a header with rows under it (an ERD table or UML class).

## What a column means

Three optional parts of a field. On the page they open from the small i beside the name:

| Key | Value |
|---|---|
| `about` | one short, plain sentence: what the column means, and what an empty value means |
| `values` | every value it may hold, in order, when that is a closed list: an enum, options, yes or no |
| `examples` | up to three real-looking values, for a column that has no closed list |

```json
{ "name": "status", "type": "order_status", "about": "How far the order is.", "values": ["new", "paid", "sent"] }
{ "name": "email", "type": "text", "about": "Where the receipt goes.", "examples": ["mona@example.com"] }
```

A field with `values` shows them in its type column: `new | paid | sent`, or `Set up | Load files +3` when they
don't all fit. A foreign key keeps its arrow (`→ Order`). A PDF, PNG or SVG has no boxes that open, so `about`
and `examples` show only on the page.

Take `values` from the code or the database (an enum, a check, a lookup table), never from memory. `examples`
must be made up or safe to show: no real customer, person, price or key.

## Edges

| Key | Value |
|---|---|
| `from`, `to` | node ids (required) |
| `label` | text on the line; when it is exactly the name of a row in one of the two boxes, the line starts at that row |
| `fromEnd`, `toEnd` | what each end looks like (below); `toEnd` defaults to `arrow` when neither is set |
| `dashed` | `true` for a dashed line |
| `faint` | `true` for a very light line, for lines to a table almost everything points at |

A line from a box to itself is a small loop on its right side. Lines into a `diamond` or `ellipse` end on its
real outline.

Ends for ERDs (crow's foot): `one`, `exactly_one`, `zero_or_one`, `many`, `one_or_many`, `zero_or_many`.
Ends for UML and flow: `arrow`, `bar`, `circle`, `circle_outline`, `triangle`, `triangle_outline` (extends),
`diamond` (composition), `diamond_outline` (aggregation), `none`.

ERD habit: a foreign key `child.parentId` is `{ "from": "Parent", "to": "Child", "fromEnd": "exactly_one", "toEnd": "zero_or_many", "label": "parentId" }`
(`zero_or_one` on the parent side when the key can be null).

## Sequence diagrams

```json
{
  "kind": "sequence",
  "participants": [{ "id": "web", "title": "Web app" }, { "id": "api", "title": "API" }],
  "messages": [
    { "from": "web", "to": "api", "label": "POST /orders" },
    { "from": "api", "to": "api", "label": "validate" },
    { "from": "api", "to": "web", "label": "201 Created", "dashed": true }
  ]
}
```

A participant has an `id`, a `title`, and optionally a `color` and an `about`. They stand from left to right in the
order you give them, and messages go down in the order you give them. A message to itself draws a small loop.
`dashed` shows an answer.

## ERDs from TypeScript types

`ts-erd.mjs` writes the spec for you from a folder of model types: each type with an `id` is a table,
`xxxId` / `xxxIds` fields become foreign keys to the table they name, and id-less types a table holds become
dashed boxes joined by dashed lines. It prints any `...Id` field it could not match. Fix those with a hints file:

```json
{
  "title": "Data model",
  "exclude": ["ViewOnlyType"],
  "include": ["TableWithoutId"],
  "embed": ["ValueThatHasAnId"],
  "hubs": ["Shop"],
  "aliases": { "author": "Customer" },
  "polymorphic": { "Comment.subjectId": { "Order": "Order", "Product": "Product" } },
  "relations": [{ "from": "Category", "to": "Category", "fromEnd": "zero_or_one", "toEnd": "zero_or_many", "label": "parent" }],
  "direction": "LR",
  "layout": "areas",
  "tables": { "Order": "One purchase by one customer." },
  "columns": {
    "*.shopId": "The shop it belongs to.",
    "Order.status": "How far the order is.",
    "Order.note": { "about": "What the customer asked for.", "examples": ["Leave it at the door"] }
  }
}
```

`hubs` draws the lines to a table almost everything points at as faint grey lines, so they don't drown the rest.
`polymorphic` is for one id that points at a different table depending on another field (a `subject` or `kind`):
it draws one line per possible table, labelled `subjectId (Order)`, and the row reads `→ 1 of N tables (see lines)`.

What a column means comes from four places:

- **values**: found by itself when the type is a closed list, also when the list is written in another file.
- **about**: the comment above the property (`/** ... */`), or `columns` in the hints. A hint for one column wins
  over the comment, and `"*.shopId"` counts for every table that has no comment or hint of its own.
- **examples**: `examples` in a hint, then `@example` tags, then `--samples rows.json`: sample rows by type name,
  `{ "Order": [{ "id": "O-1" }] }`. Rows inside a row are read too, so one root object, such as the test data
  of the whole app, can fill every table.
- **about a table**: `tables` in the hints, or the comment above the type.

It ends with how many columns have a description, names the missing ones once 40 or fewer are left, and names
each hint that fits no column. To list them all:
`jq -r '.nodes[] | .id as $t | .fields[] | select(.about | not) | "\($t).\(.name)"' <name>.diagram.json`.

For SQL, Prisma, Drizzle or any other source, write the spec by hand or with a short script.
