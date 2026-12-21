---
name: explain
description: >-
  Explains logic short and in simple words, as a small story with a simple example: the
  problem, pseudocode as a fenced block, the effect, the risks. Use it whenever
  the user asks how code, a flow or a feature works, or asks you to explain a change before it is
  built, and at the loop's Scope step on every change, after the scope line and the note (the law).
---

# explain

A short, plain explanation of logic the user can take in at a glance: plain words and
pseudocode, never a report.

## Read first, run nothing, change nothing

Read just enough to get the logic right: files, searches and `git` history. Nothing is run to try
an idea (no scratch code, no experiments, no test runs), and nothing is edited or created here.
Inside the loop this comes right after the scope line and the note (the law's Scope step), and
the loop then goes on to Edit; no yes is waited for. Asked on its own, it ends the turn.

## Explaining a change before it is built

Write, in this order and short:

- **The problem.** A small story in two or three plain sentences: who meets the problem, what
  happens to them today, and why it is wrong or missing, with one simple example ("a customer
  types a coupon that ended last week, and it still takes 10% off").
- **Pseudocode.** The core logic only, in a fenced block: what goes in, the decisions in order,
  what comes out, written in `IF`, `FOR`, `RETURN`, `←`; comments mark what is unchanged, what
  is new and any switch that guards it. A numbered list of steps in prose is not pseudocode,
  however plain its words.
- **Effect.** What changes for the user and in the code, in a line or two, told as the end of
  the story: what the same person sees now.
- **Risks.** What could go wrong for the user or in the code, or is given up, one line each.

The explanation is the text of your reply, sent before the next tool call; a plan inside your
thinking is not an explanation, the user never sees it.

Inside the loop, Edit follows at once. Asked on its own, stop here: the build, when the user
wants it, runs the loop (the always-on law), whose Scope step prints the scope line and the
note; an explanation already given for the same change stands and is not repeated.

## Explaining existing code

When the user asks how something works, write short: what it does in plain words, told as a
small story of one person going through it with one simple example, how it works as pseudocode
of the real flow in order, in a fenced block, what it touches, and the traps to watch for.
Nothing changes, and no question follows.

## Keep it plain

- A screen, not a page; more depth only when the user asks for it.
- Simple words a reader with English as a second language follows (5.3): short sentences,
  the user's own words and the business's own terms; no jargon (say what the thing does), no
  slang or idioms, and no file paths or line numbers unless asked.
- A small story with one simple example: a named person, what they do, what happens. A real
  example from the user's project beats a comparison from daily life.
- Never about tests, reviews, specs or process, not even as a risk (a missing test setup
  included); the rules already cover those.
- Pseudocode reads like the logic: real names for the domain things, `IF`, `FOR`, `RETURN`, `←`
  for a value taken, `--` for a comment. Its block is the one place code-shaped text belongs: a
  plain-language rule keeps the words around it plain and never removes the block.

## Example

The problem. Sara types the coupon `SUMMER10` at checkout on 2 September. The coupon ended on
31 August, but she still gets 10% off, because checkout only checks that the code exists.

```
FUNCTION applyCoupon(order, code)
  coupon ← the coupon with this code                   -- unchanged
  IF no coupon THEN RETURN order, "unknown code"       -- unchanged
  IF today is after coupon.endsOn THEN                 -- new
    RETURN order, "coupon expired"
  RETURN order with coupon.discount taken off          -- unchanged
END FUNCTION
```

Effect: now Sara sees "coupon expired" and pays the full price. Coupons that are still valid
work as before.
Risk: the end date is saved without a time zone, so a coupon could end a few hours early or late
for a customer in another country.
