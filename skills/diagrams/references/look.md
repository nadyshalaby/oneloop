# The look: colours, fonts, sizes and theme options

There are two looks, and one spec makes both. The **drawing** (`render.mjs`) is a clean Excalidraw poster
on white paper. The **explorer** (`explore.mjs`) is a web page drawn like a sea map. The scripts apply
everything on this page by themselves. Read it to pick the options, to check a result, or to match the look
in something the scripts don't make. The code is the truth: when a value here differs from the file named
beside it, the file wins and this page is wrong.

## What you may change

| Option | Where | Choices | Default |
|---|---|---|---|
| area colour | spec, `groups[].color` | one of the ten names below, or a hex code | the ten names in order, then again from the first |
| box colour | spec, `nodes[].color` | the same | its area's colour; `gray` with no area |
| lettering | spec, `font` | `hand` for a hand-drawn feel; leave it out for clean | clean |
| direction | spec, `direction` | `TB`, `LR`, `BT`, `RL` | `LR` for flow, else `TB` |
| layout | spec, `layout` | `layered`, `areas` | `layered`; `ts-erd.mjs` picks `areas` above 15 tables |
| quiet lines | spec, `edges[].faint` | `true` | off |
| dashed line or box | spec, `edges[].dashed`, `nodes[].dashed` | `true` | off |
| the text under the drawing | spec, `legend` | your own lines | one per kind, for `erd` and `class` |
| light or dark | explorer only | follows the reader's system; `<html data-theme="light">` or `"dark"` fixes it | the system's |
| brand colours of the explorer | the `:root` block of the style at the top of `<name>.html` | any CSS colour in `light-dark(light, dark)` | the sea map below |

Keep the default look unless the user asks for another. `explore.mjs` writes the explorer's files again on
every run, so a theme changed by hand has to be put back after each run. The drawing has no dark version
of its own: Excalidraw's own menu switches it for the reader.

## The ten colours

Excalidraw's own light colours, in `scripts/lib/excalidraw.constants.mjs`. They fill the header strip of a
box, and the explorer uses the same ones, in light and in dark.

| Order | Name | Value | Order | Name | Value |
|---|---|---|---|---|---|
| 1 | `blue` | `#a5d8ff` | 6 | `cyan` | `#99e9f2` |
| 2 | `green` | `#b2f2bb` | 7 | `orange` | `#ffd8a8` |
| 3 | `yellow` | `#ffec99` | 8 | `pink` | `#eebefa` |
| 4 | `red` | `#ffc9c9` | 9 | `teal` | `#96f2d7` |
| 5 | `violet` | `#d0bfff` | 10 | `gray` | `#e9ecef` |

How to use them well:

- One colour is one area. Give two areas side by side different colours, and don't give a colour a second
  meaning, such as "red is an error" in an ERD.
- A hex code of your own must be light: the text on it is always dark (`#1e1e1e` in the drawing, `#13242e`
  in the explorer).
- Example: in a shop, "People" is `orange` and "Sales" is `blue`. Every Sales table has a blue header, so
  the reader finds the area before reading a word.

## The drawing

| Part | Look |
|---|---|
| paper | `#ffffff`, grid 20 |
| box | white inside, outline `#1e1e1e` 1 px, square corners, no hand-drawn wobble (`roughness` 0) |
| header strip | the area's colour, title 20 px, text 14 px from the edge |
| rows | 15 px monospace, `PK`, `FK` or two spaces, then `name: type`, or the possible values in place of the type; a 1 px line between compartments |
| flow box | filled with its colour, title in the middle; a rectangle has rounded corners; an ellipse is 1.35 and a diamond 1.75 times bigger, so the text fits |
| smallest box | 170 px wide |
| dashed box | the same with a dashed outline: something stored inside another table |
| area | a named Excalidraw frame, `#adb5bd`, 20 px around its boxes |
| line inside an area | `#1e1e1e`, 1 px, curved when it bends |
| line between areas | `#868e96`, corners only, goes around every box on a 20 px grid |
| faint line | `#868e96` at 35% opacity |
| line from a box to itself | a square hook on a corner; the next one takes the next corner |
| line label | 14 px, the colour of its line |
| title | at least 30 px, grows with the width (1/45 of it, at most 4 times 30), above the drawing |
| legend | at least 14 px, `#868e96`, grows the same way (1/110), below the drawing |

Fonts are Excalidraw's own numbers: clean is 2 (Helvetica), rows are always 3 (Cascadia), `hand` is 5
(Excalifont) for everything but the rows. Excalidraw has no bold, so a title stands out by its size and its
coloured strip.

Space between boxes: 60 px beside and 120 px between ranks in `layered`; 50 and 90 inside an area in
`areas`, with 150 px between the areas, packed to about 1.6 times wider than tall.

A sequence diagram has its people or systems in one row on top, dashed `#868e96` lines going down, and
messages every 34 px plus the label. A dashed message is an answer.

### Line ends

| Meaning | Name | Picture |
|---|---|---|
| exactly one | `exactly_one` | two short bars |
| one | `one` | one short bar |
| zero or one | `zero_or_one` | a small circle and a bar |
| many | `many` | crow's foot, three toes |
| one or many | `one_or_many` | crow's foot and a bar |
| zero or many | `zero_or_many` | crow's foot and a small circle |
| is a kind of | `triangle_outline` | empty triangle at the parent |
| owns | `diamond` | filled diamond at the owner |
| has | `diamond_outline` | empty diamond at the owner |
| goes to | `arrow` | plain arrow |

## The explorer

The idea is a map: sea around the edges, land in the middle, and one bright pink route for the path you
follow. Pink means "where you are and what it touches", and nothing else on the page is pink. That is what
makes the relations easy to see, so keep it even with other brand colours.

The colours are the `:root` block of the one CSS file in `scripts/explorer/app/`:

| Name | Light | Dark | Used for |
|---|---|---|---|
| `--sea` | `#bfe3ee` | `#12303b` | the page, the side panels, the legend |
| `--sea-deep` | `#a3d3e2` | `#1a404d` | button groups, Back and Forward, hover in the index |
| `--land` | `#fbfbf2` | `#0d1c24` | the map, the search box, trail steps |
| `--card` | `#ffffff` | `#162a34` | the body of a table |
| `--ink` | `#13242e` | `#e8f1f2` | text, outlines, lines, the pressed button |
| `--soft` | `#4a6270` | `#a3b9c2` | types, counts, hints |
| `--contour` | `#a8551b` | `#d99a6a` | area frames and names, `PK` and `FK` |
| `--route` | `#d6127e` | `#ff6bb5` | the picked table, its lines, the field under the mouse, the current step, keyboard focus |
| `--on-route` | `#ffffff` | `#1a0610` | text on `--route` |
| `--hair` | `#13242e2e` | `#e8f1f233` | thin lines between index areas and links |

Text on a table's header or a closed area is always `#13242e`, because those ten colours are light in both
themes. When you change a colour, change its light and its dark value, and check that text is still easy to
read on it (contrast 4.5 to 1 or more).

| Part | Look |
|---|---|
| fonts | `--sans`: `Overpass` 400, 600 and 800 for words; `--mono`: `Overpass Mono` 400 and 600 for fields; from Google Fonts, put inside the page when it is built. With no internet at the very first build it uses Helvetica Neue or Arial, and the system's monospace |
| text sizes | page title 22, table name in the side panel 26, body 16, buttons 14, fields 13 |
| table | 200 to 460 px wide, header 40 px, each field 24 px, 6 px above and below, corners 8 px, a 1 px `--ink` outline |
| i beside a field | a 15 px circle with an i in `--soft`, pink under the mouse; only on fields that have something to tell |
| the box it opens | `--card` with a 2 px `--ink` outline, corners 10 px, at most 340 px wide: the column's name, its type, one sentence, then the values or examples as small `--sea` labels |
| type column | the possible values when there is a closed list, `Main \| Appendix \| Support`, else the type |
| stored inside another table | a dashed 1.5 px `--soft` outline |
| area | a dashed 2 px `--contour` frame, corners 18 px, filled with 12% of its colour, 26 px around its tables; its name stays readable when you zoom out |
| closed area | a 230 x 58 px box in its colour with its name and how many tables it holds |
| line | a smooth curve from field to field, 1.6 px `--ink` at 55%; faint 22%; dashed 7 on, 6 off |
| line of the picked table | 3 px `--route`, with its label |
| other tables while one is picked | 30% opacity, unless a line joins them to it |
| side panels | index 290 px on the left, details 330 px on the right |
| icons | 18 px line icons drawn in `icons.constants.mjs`, 1.7 px thick |
| narrow screens, 1000 px or less | the index opens with a button, the details come up from the bottom |
| touch screens | buttons at least 44 px tall |

The table sizes are also in `scripts/explorer/app/card.constants.mjs`, because the layout needs them before
the page exists. Change a size in both files or the lines miss their fields.

## Is it right? Check before you show it

- The title and the legend are there, and can be read with the whole drawing on the screen.
- No box covers another, and no line runs through a box's text.
- Each area has one colour. Only the picked table and its lines are pink.
- Every foreign key has a line, and the crow's foot is at the "many" side.
- A column with a closed list shows its values, and every i opens a sentence that is true.
- The explorer reads well in light and in dark.
