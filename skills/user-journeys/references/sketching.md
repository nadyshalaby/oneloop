# Sketching screens that don't exist yet

A sketch is a real little page with a proper look, linked to the next one and pressed in the browser
like the app. It is there so the reader can picture the flow and correct it while that is cheap. It is
never passed off as the app: the walk stamps every picture of one, and the page says what it is.

## When

- **Nothing is built**: every screen of every journey is sketched, and each journey's `state` is
  `planned`.
- **Some screens are missing**: walk the real ones and sketch only the missing ones, in the same
  walk. The journey's `state` is `gap`, and a finding says which screens are missing.
- **The screen exists but can't be reached** (no sign-in, the app doesn't start): don't sketch it. A
  drawing of a screen that exists shows something untrue. Use `unseen`.

## What it is drawn from

Look for the plan first: a spec, a brief, tickets, the README, a data model, texts that are already
written. Nothing but the user's own words? Write those down, as they said them, in
`source/brief.md`, and use that as the plan. When the plan leaves open something that changes the
flow (who pays, who approves, what it costs), ask, together with the questions of step 1.

Then every sketched step says where it comes from, in `basis`:

| `basis` | When |
|---|---|
| `plan:docs/spec.md:41` | the plan says this step happens. The line must really say it |
| `code:src/orders/order.ts:12` | no screen yet, but the code already works this way |
| `assumed:<why>` | you chose it. Say what you chose and why, in a full sentence the reader can say yes or no to |

Draw what the plan asks for and what it can't work without (a way back, an error, an empty list).
An extra feature you would like is a `suggestion`, not a screen. Most steps should come from the
plan; when most are `assumed`, the plan is too thin, so stop and ask.

## How it should look

Good enough that nobody is distracted by it. Take the look from the first of these that exists:

1. the project's own screens, its component library, or its `DESIGN.md`: same colours, type, corners
   and buttons, so a sketch beside a real screen doesn't stand out
2. the brand: logo, website, colours the user gives
3. nothing: pick what suits the business. A clinic, a bakery and a bank should not look the same. Set
   the values below, not just the accent

`assets/sketch.css` is a set of parts and `assets/sketch.js` makes them work. The walk copies both to
`source/sketch/kit/`. A page:

```html
<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Today's orders</title>
<link rel="stylesheet" href="kit/sketch.css"><link rel="stylesheet" href="look.css">
</head>
<body>
<div class="app">
  <nav class="side" aria-label="Main">
    <div class="brand"><span class="mark">M</span>Mill Street Bakery</div>
    <a href="orders.html" aria-current="page"><i data-icon="box"></i>Orders</a>
    <a href="customers.html"><i data-icon="users"></i>Customers</a>
  </nav>
  <div>
    <header class="top"><span class="end face">LH</span></header>
    <main class="page">
      <div class="row"><h1>Today's orders</h1><a class="btn main end" href="new-order.html"><i data-icon="plus"></i>New order</a></div>
      <ul class="list card">
        <li><span class="face">RA</span><div><a href="order.html">Rana Adel</a><p class="soft">2 sourdough loaves, collected at 5 pm</p></div><span class="tag good end">Paid</span></li>
      </ul>
    </main>
  </div>
</div>
<nav class="bottom" aria-label="Main"><a href="orders.html" aria-current="page"><i data-icon="box"></i>Orders</a><a href="customers.html"><i data-icon="users"></i>Customers</a></nav>
<script src="kit/sketch.js"></script>
</body>
</html>
```

`look.css` is yours and shared by every page: the values from `:root` of `sketch.css` (`--accent`,
`--on-accent`, `--wash`, `--ground`, `--paper`, `--ink`, `--soft`, `--line`, `--edge`, `--round`,
`--font`, `--heading`), and any part this product needs that the set lacks.

| For | Use |
|---|---|
| the frame | `.app` with `.side`, `.top`, `.page` and `.bottom`; `.alone` for sign-in, paying and invitations; `.hero` and `.band` for a public page |
| laying out | `.row`, `.stack`, `.grid`, `.split`, `.end` pushes to the far side |
| parts | `.card`, `.btn` (`main`, `quiet`, `danger`), `.field`, `.pick`, `.list`, `table`, `.tag` and `.note` (`good`, `warn`, `bad`), `.empty`, `.steps`, `.bar`, `.photo`, `.face`, `.wait`, `<dialog>` |
| working | a link or a form's `action` goes to the next page; `data-wrong` is a field's error; `data-open`, `data-close`, `data-say`, `data-show`, `data-hide`: the list is at the top of `sketch.js` |
| icons | `<i data-icon="...">`; a name that isn't there stops with the list of names |

For a public page, look at a few real ones of the same trade first when the session has a design
reference tool, and take the composition, not the content.

## What makes it believable

- **Real content.** Named people, real amounts, dates that fit each other, the words this trade uses.
  Never "Lorem ipsum", "Item 1" or "User name". The same order has the same number on every screen.
- **One thing per screen stands out**: the press that moves the person on is the only `main` button.
- **The same part looks the same everywhere.** Same bar, same names, same place for the same button.
- **Everything that is pressed in the walk works**, and nothing else pretends to: leave out a button
  that leads nowhere.
- **The other ways are drawn too**: the wrong entry, the empty list, the refusal, the failed payment.
  They are cheap here and they are what gets forgotten when it is built.
- **A phone version of the main path**, with `size(390, 844)`. The set folds by itself; look at it.
- **Pictures of things are drawn, or the project's own.** A `.photo` holds an image the project has,
  or a simple inline SVG of the thing itself (a loaf, a room, a car). The same icon three times in a
  row says nothing.
- **No decoration that carries no meaning**: no gradients, no three equal boxes with an icon each, no
  invented praise from customers, no logos of real companies.

## Walking it

The same walk as for the real app, with `sketch(file)` in place of `go(address)`. Leave `site` out
when nothing is built.

```js
const place = { id: 'order', folder: '/full/path/docs/user-journeys' };

export default (browser) => walkJourney(browser, place, async ({ page, sketch, snap, size }) => {
  await sketch('shop.html');
  const order = page.getByRole('link', { name: 'Order bread' });
  await snap('1', { press: order });
  await order.click();
  await snap('2');
});
```

Start with `sketch` once, then press from page to page: a press that leads to a page you haven't
drawn stops the walk. What no button leads to (the bank refuses, the list is empty) is a part of the
page with `hidden` on it, opened with `sketch('pay.html?show=refused')`. Never put a button on the
screen that is only there for the walk. For a page in another language give `place.stamp` the words "Sketch, not built
yet" in that language.

Look at every picture as a designer would before writing about it, and fix the page, not the picture:
texts that touch, a lone button floating, uneven gaps, something cut off, grey text too light to read.

## When the real screen arrives

Change `sketch(...)` to `go(...)` in the walk, run it again, take `basis` out of the step, and set the
state from what you see now. What the real screen does differently from the sketch is worth a finding.
