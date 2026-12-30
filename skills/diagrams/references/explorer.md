# The page: every control

A page to look at a diagram and walk through it. It works for every kind; "table" below is a box, a class or a
participant in the other kinds, and buttons a diagram has no use for are left out. It only shows: to change the
model, change the spec and run `explore.mjs` again.

A small story: Mona wants to know what a comment can be about. She types "subjectId", presses Enter, and the
map moves to Comment. She clicks its `subjectId` field. It can point at two tables, so the panel lists Order
and Product. She picks Order, and the path on top now says Comment, Order. One press on Back and she is at
Comment again.

## The parts of the page

| Part | Where | What it holds |
|---|---|---|
| bar | top | the title and the buttons below |
| trail | under the bar | Back, Forward, and the tables you followed, the current one in pink |
| index | left | search, the counts, every area with its tables |
| map | middle | tables, area frames and lines; "How to read and move" opens in its corner |
| details | right, when a table is picked | what the table holds, where it points, what points at it, and what to do next |

## The bar

| Button | What it does |
|---|---|
| All fields, Keys only, Names only | how much each table shows; "Keys only" keeps the `PK` and `FK` fields |
| Collapse areas | closes every area into one box each and shows them all; lines between two areas join into one with a count |
| Show all | brings back every hidden table and closed area |
| Reset | forgets everything moved, hidden or closed, and goes back to how the page came |
| − and + | zoom in steps of 1.25, from 8% to 200% |
| Fit | shows everything, never bigger than 100% |
| Export | saves the page or a picture of the map (see Export) |
| Index | on narrow screens only: opens and closes the index |

## The index

| Do this | And this happens |
|---|---|
| type in the search box | tables first, then `Table.field`, at most 60; Enter opens the first one, Escape clears it |
| click a table | the map moves to it, picks it and adds it to the trail |
| click an area's name | folds or opens its list here, the map stays the same |
| the box icon on an area | closes or opens that area on the map |
| the eye icon | hides or shows one table, or the whole area |
| Fold or open all | folds every list, or opens them all |

## The map

| Do this | And this happens |
|---|---|
| click a field with a link | goes to the table it points at; with several possible tables, lists them in the details panel |
| hold the mouse on the i beside a field | a small box: what the column means, its possible values or some examples |
| click or tap the i | keeps that box open; the same i, a click elsewhere, moving the map or `Escape` closes it |
| click a table | picks it: its lines turn pink, tables it isn't linked to fade |
| click an area's name, or a closed area | closes it, or opens it |
| click the empty ground | lets go of the picked table |
| drag a table | moves it; its lines follow |
| drag an area's name, or an edge of its box | moves the whole area |
| drag the ground, also inside a box, or the wheel or two fingers | moves the map |
| pinch, or Ctrl or Cmd and the wheel | zooms where the pointer is |
| hold the mouse still on a line | its two tables and its field, as a small tip |

## The details panel

| Button | What it does |
|---|---|
| Only this and its links | the focus view: this table in the middle, what it points at on the right, what points at it on the left; following a link moves the focus |
| Back to the full map | leaves the focus view |
| Show linked tables | brings back the hidden or closed tables that link to it |
| Hide | takes it off the map |
| Close | lets go of it, and leaves the focus view |
| a line in "Points to", "Pointed at by", "Other links" or "Lines" | follows it; in a database the small words say how many rows, and "stored inside" for a dashed line |

## Keys

| Key | What it does |
|---|---|
| `/` | goes to the search box |
| `[` and `]` | back and forward on the trail |
| `0` | fit |
| `+` or `=`, and `-` | zoom in and out |
| `Escape` | closes the Export menu or an open info box; else lets go of the picked table; in the search box, clears it |
| `Tab`, then `Enter` | every button, table, area and linked field works from the keyboard |

## What it remembers

- In this browser only: where tables were moved, what is hidden or closed, how much each table shows, and
  the zoom. It is saved under the diagram's title (`erd-explorer:<title>` in the browser's storage), so two
  diagrams with the same title share it. Give each its own title.
- In the address: the picked table, as `#t-Order`. Send that address and the page opens at Order. The
  browser's Back button steps back on the trail.
- Nothing is sent anywhere, and the page loads nothing from outside: its letters are inside it. They are the
  Latin ones; other alphabets show in the computer's own font.

## Export

The Export button has four choices. Each one saves a file named after the title.

| Choice | What you get |
|---|---|
| Web page | this page as one `.html` file, with the tables where they are now; everything still works in it |
| PDF | one big page |
| Picture (PNG) | twice the size on screen, a little less for a very big map |
| Drawing (SVG) | stays sharp at any size, with its letters inside |

- The PDF, PNG and SVG show what the map shows now: hidden tables stay out, closed areas stay closed, the focus
  view shows only its tables, and the colours are the light or dark ones you see. The picked table isn't marked.
- The web page still holds hidden tables: the reader can show them again. To keep a table from somebody, take
  it out of the spec and build the page again.
- Whoever opens the web page starts with your layout, and Reset goes back to it. A reader who already moved
  tables in a page with the same title keeps their own layout until they press Reset.
- The PDF holds a picture, so its text can't be searched or copied.

## Its file

`<name>.html` holds the diagram, the style and the code, so it opens with a double click and can be sent as it
is. `explore.mjs` joins it from `scripts/explorer/`. `--serve` shows it at an address on this computer only.

## Known limits

- In a database a curve can still pass behind a table. The focus view is the clear one.
- In a flowchart or class diagram a line goes around the boxes as long as its two boxes stand where they were
  placed. After a drag it is a plain curve; Reset brings the way around back.
- A sequence diagram has no "Only this and its links": each message keeps the height of its turn. Dragging a
  participant sideways works; its messages follow.
- It can't save an edited model, and there is no undo for a drag except Reset.
