# The look: colours, fonts, sizes and theme options

Every diagram is a web page drawn like a sea map. The scripts apply everything on this page by themselves. Read
it to pick the options, to check a result, or to match the look in something the scripts don't make. The code is
the truth: when a value here differs from the file named beside it, the file wins and this page is wrong.

## What you may change

| Option | Where | Choices | Default |
|---|---|---|---|
| area colour | spec, `groups[].color` | one of the ten names below, or a hex code | the ten names in order, then again from the first |
| box colour | spec, `nodes[].color` | the same | its area's colour; `gray` with no area |
| participant colour | spec, `participants[].color` | the same | `blue` |
| shape | spec, `nodes[].shape` | `rectangle`, `ellipse`, `diamond` | `rectangle` |
| direction | spec, `direction` | `TB`, `LR`, `BT`, `RL` | `LR` for flow, else `TB` |
| layout | spec, `layout` | `layered`, `areas` | `layered`; `ts-erd.mjs` picks `areas` above 15 tables |
| quiet lines | spec, `edges[].faint` | `true` | off |
| dashed line or box | spec, `edges[].dashed`, `messages[].dashed`, `nodes[].dashed` | `true` | off |
| how to read it | spec, `legend` | your own lines | one or two lines per kind |
| light or dark | the page | follows the reader's system; `<html data-theme="light">` or `"dark"` fixes it | the system's |
| brand colours | the `:root` block of the style at the top of `<name>.html` | any CSS colour in `light-dark(light, dark)` | the sea map below |

Keep the default look unless the user asks for another. `explore.mjs` writes the page again on every run, so a
theme changed by hand has to be put back after each run.

## The ten colours

Light colours, in `scripts/lib/diagram.constants.mjs`. They fill the header of a table or a whole box, the same
in light and in dark.

| Order | Name | Value | Order | Name | Value |
|---|---|---|---|---|---|
| 1 | `blue` | `#a5d8ff` | 6 | `cyan` | `#99e9f2` |
| 2 | `green` | `#b2f2bb` | 7 | `orange` | `#ffd8a8` |
| 3 | `yellow` | `#ffec99` | 8 | `pink` | `#eebefa` |
| 4 | `red` | `#ffc9c9` | 9 | `teal` | `#96f2d7` |
| 5 | `violet` | `#d0bfff` | 10 | `gray` | `#e9ecef` |

How to use them well:

- In a database one colour is one area. Give two areas side by side different colours, and don't give a colour
  a second meaning, such as "red is an error".
- In a flowchart one colour is one sort of box: steps `blue`, questions `orange`, a good end `green`, a bad end
  `red`.
- A hex code of your own must be light: the text on it is always dark (`#13242e`).
- Example: in a shop, "People" is `orange` and "Sales" is `blue`. Every Sales table has a blue header, so
  the reader finds the area before reading a word.

## Line ends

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

## The page

The idea is a map: sea around the edges, land in the middle, and one bright pink route for the path you
follow. Pink means "where you are and what it touches". That is what makes the relations easy to see, so keep it
even with other brand colours, and don't give a box the colour `pink` in a diagram people will click through.

The colours are the `:root` block of the one CSS file in `scripts/explorer/app/`:

| Name | Light | Dark | Used for |
|---|---|---|---|
| `--sea` | `#bfe3ee` | `#12303b` | the page, the side panels, the legend |
| `--sea-deep` | `#a3d3e2` | `#1a404d` | button groups, Back and Forward, hover in the index |
| `--land` | `#fbfbf2` | `#0d1c24` | the map, the search box, trail steps |
| `--card` | `#ffffff` | `#162a34` | the body of a table |
| `--ink` | `#13242e` | `#e8f1f2` | text, outlines, lines and their words, the pressed button |
| `--soft` | `#4a6270` | `#a3b9c2` | types, counts, hints, the lines under participants |
| `--contour` | `#a8551b` | `#d99a6a` | area frames and names, `PK` and `FK` |
| `--route` | `#d6127e` | `#ff6bb5` | the picked box, its lines, the field under the mouse, the current step, keyboard focus |
| `--on-route` | `#ffffff` | `#1a0610` | text on `--route` |
| `--hair` | `#13242e2e` | `#e8f1f233` | thin lines between index areas, links and the parts of a box |

Text on a header, a shape or a closed area is always `#13242e`, because those ten colours are light in both
themes. When you change a colour, change its light and its dark value, and check that text is still easy to
read on it (contrast 4.5 to 1 or more).

| Part | Look |
|---|---|
| fonts | `--sans`: `Overpass` 400, 600 and 800 for words; `--mono`: `Overpass Mono` 400 and 600 for fields and the words on lines; from Google Fonts, put inside the page when it is built. With no internet at the very first build it uses Helvetica Neue or Arial, and the system's monospace |
| text sizes | page title 22, name in the side panel 26, body 16, box titles 16, buttons 14, words on lines 14, fields 13 |
| table or class | 200 to 460 px wide, header 40 px, each row 24 px, 6 px above and below, corners 8 px, a 1 px `--ink` outline; a thin line between fields and methods |
| box with only a title | filled with its colour, the title in the middle, at least 130 px wide; rectangle 52 px tall, ellipse 60, diamond 92 |
| participant | a filled box 40 px tall, with a dashed 2 px `--soft` line going down from it |
| i beside a field | a 15 px circle with an i in `--soft`, pink under the mouse; only on fields that have something to tell |
| the box it opens | `--card` with a 2 px `--ink` outline, corners 10 px, at most 340 px wide: the column's name, its type, one sentence, then the values or examples as small `--sea` labels |
| type column | the possible values when there is a closed list, `Main \| Appendix \| Support`, else the type |
| dashed box | a dashed 1.5 px `--soft` outline; in a database, something stored inside another table |
| area | a dashed 2 px `--contour` frame, corners 18 px, filled with 12% of its colour, 26 px around its boxes; its name stays readable when you zoom out, and is cut with dots when the area is narrow |
| closed area | a 230 x 58 px box in its colour with its name and how many boxes it holds |
| line | 1.6 px `--ink` at 55%; faint 22%; dashed 7 on, 6 off |
| line of the picked box | 3 px `--route`, with its label |
| other boxes while one is picked | 30% opacity, unless a line joins them to it |
| side panels | index 290 px on the left, details 330 px on the right |
| icons | 18 px line icons drawn in `icons.constants.mjs`, 1.7 px thick |
| narrow screens, 1000 px or less | the index opens with a button, the details come up from the bottom |
| touch screens | buttons at least 44 px tall |

The box sizes are also in `scripts/explorer/app/card.constants.mjs`, because the layout needs them before
the page exists. Change a size in both files or the lines miss their fields.

## Is it right? Check before you show it

- The title says which question the diagram answers.
- No box covers another, no line runs through a box's text, and no title is cut off.
- Each colour has one meaning. Only the picked box and its lines are pink.
- A database: every foreign key has a line, the crow's foot is at the "many" side, a column with a closed list
  shows its values, and every i opens a sentence that is true.
- A flowchart: every line out of a diamond says its answer, and every way comes to an end.
- A sequence: read it aloud from top to bottom; it must sound like what happens.
- It reads well in light and in dark.
