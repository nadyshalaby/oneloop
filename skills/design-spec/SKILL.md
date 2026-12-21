---
name: design-spec
description: "Write the project's design rulebook (colours, fonts, spacing, how each part looks): a new one, one copied from the screens that already exist, or an update. Usage: /oneloop:design-spec [author|extract|refresh] [a style]"
argument-hint: "[author|extract|refresh] [a style]"
disable-model-invocation: true
---

# Design spec, by the user's word

The user typed `/oneloop:design-spec`. That picks the design-spec route (15.19)
outright: author, extract or refresh the project's design spec.

- **Whole invocation:** `$ARGUMENTS`

1. **Read the request**: the mode 15.19 names (author, extract or refresh) and a direction
   from the library (15.4) when the user named one. It is the whole invocation. Empty means
   15.19 detects the mode from the repository; nothing is asked before it has looked.
2. **Read 15.19 from disk and run it**, with 15.1 to 15.6 as it names them, as a task of the
   loop (the always-on law): writing or changing the spec is an edit, so it gets the scope
   line and the note before anything is written.

A command picks the route; it waives no check, and the law binds throughout.
