---
name: brainstorm
description: "Talk an idea through before building it: Claude asks one or two questions at a time, each with clear choices, until the idea is clear enough to become a task. Then the work starts. Usage: /oneloop:brainstorm <the idea>"
argument-hint: "[the idea]"
disable-model-invocation: true
---

# Brainstorm, by the user's word

The user typed `/oneloop:brainstorm`. That picks the brainstorm (16.1) outright: the
idea is not a task yet.

- **Whole invocation:** `$ARGUMENTS`

1. **Read the idea.** It is the whole invocation. When it is empty, it is what this
   conversation was last discussing; when there is nothing, ask what is on their mind
   through `AskUserQuestion`, one question, and nothing else.
2. **Read 16.1 from disk and run it**: one or two forking questions per turn, every one
   through `AskUserQuestion`, nothing edited, until the user signals intent to build. The
   task then runs the loop (the always-on law): its Scope step opens on the distillation,
   prints the scope line and the note, and proceeds: no yes is waited for.

A command picks the route; it waives no check, and the law binds throughout.
