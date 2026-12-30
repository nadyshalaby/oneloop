# How it draws: from the spec to the page

Read this to understand a result, to fix a drawing that is wrong for every diagram, or to add something the
page can't do yet. For one diagram, change its spec, never the code. The code is the truth: when this page
differs from a file it names, the file wins.

## The way through

```text
<name>.diagram.json
  -> check the spec, fill in the defaults         lib/diagram-spec.mjs
  -> give every box its rows and its size         lib/explorer-data.mjs
  -> place the boxes, lead the lines              lib/graph-layout.mjs, lib/area-layout.mjs
     (a sequence diagram has its own places)      lib/sequence-data.mjs
  -> put data, style, code and letters in a page  explore.mjs, explorer/index.template.html
<name>.html
  -> draw boxes and lines, answer every click     explorer/app/
```

## 1. Check

`normalizeSpec` lists every mistake at once: an unknown kind, an id used twice, a line to a box that isn't
there, an unknown line end. Only a spec with no mistakes goes on.

## 2. Size

Sizes are worked out before a browser exists, by counting letters: a letter in a title is 9.6 px wide, in a row
7.9 px, on a line 8.6 px (`explorer/app/card.constants.mjs`).

- **A table or class:** a 40 px header, then 24 px a row. As wide as its longest row, from 200 to 460 px.
- **A box with only a title:** its shape, with the title in the middle. An ellipse is 1.25 and a diamond 1.5
  times wider than a rectangle with the same words, since their corners hold no text (`SHAPE_ROOM`).

## 3. Place

- **`layered`**, one layout for the whole diagram. dagre puts each box one step after the boxes that point at
  it, orders each step so few lines cross, and leaves room on a line for its words. The gap between steps is
  120 px for tables, 90 for classes and 60 for flowcharts.
- **`areas`**, for many boxes. Each group is laid out alone. Then the groups are packed like boxes on a shelf,
  the tallest first, 150 px apart, to about 1.6 times wider than tall. Lines from one group to another are led
  around every box by our own router, on a grid (`lib/orthogonal-router.mjs`).
- **`sequence`**, no layout package. The participants stand in one row. Two neighbours are as far apart as the
  longest words between them need. Each message goes 52 px lower than the one before it, and a message to
  itself takes 24 px more.

## 4. Lines

`curveFor` in `explorer/app/edge-geometry.mjs` picks one of these:

| The line | How it is drawn |
|---|---|
| its label is the name of a row | a curve from row to row, leaving each table sideways |
| between two whole boxes that stand where they were placed | the route from step 3, with round corners, ending on the shape's real outline |
| between two whole boxes, after one was dragged | a curve from box to box: sideways, or up and down when one is above the other |
| a message in a sequence diagram | level, at the height of its turn; to itself a small loop |

Line ends are small drawings in `explorer/app/edge-layer.mjs` (`END_SHAPES`). Words always show on the lines of
flowcharts, classes and sequences; on a database only on the lines of the picked table, since 60 at once can't
be read.

## 5. The page and the exports

`explore.mjs` joins the modules of `explorer/app/` into one script and puts it into the page with the data, the
style and the letters, so the file needs nothing else. The page draws boxes as HTML and lines as SVG. The
exports draw the same scene again as one SVG (`explorer/app/picture.mjs`); the PNG and PDF are made from it.

## Adding something

| To add | Change |
|---|---|
| a colour, a kind, a line end, a shape's name | `lib/diagram.constants.mjs` |
| a shape | its outline in `explorer/app/shape-path.mjs`, its room in `SHAPE_ROOM`, and where a line meets it in `lib/shape-outline.mjs` |
| a line end | its drawing in `END_SHAPES` |
| a part of a box | `explorer/app/table-cards.mjs` for the page **and** `explorer/app/picture.mjs` for the exports |

- What shows on the page must show in the exports: every change to one is a change to both.
- The page's modules may only use `import { a, b } from './<file>.mjs'` on one line and `export` before a
  function, class or const, because `lib/module-bundle.mjs` joins them by those lines.
- After a change make all of `examples/` again, look at each page in light and dark, and save one as SVG.
