---
name: triage
description: "Sort a batch of code review comments: for each one, decide to fix it, disagree with a reason, leave it for later, or ask the reviewer to say it more clearly, all in one table. Usage: /oneloop:triage <the pasted comments>"
argument-hint: "[the pasted comments]"
disable-model-invocation: true
---

# Review triage, by the user's word

The user typed `/oneloop:triage`. That picks review triage (16.2) outright: a
batch of review findings becomes one decision per finding.

- **Whole invocation:** `$ARGUMENTS`

1. **Read the findings.** They are the whole invocation or, when it is empty, the batch
   pasted most recently in this conversation; when there is neither, ask for them through
   `AskUserQuestion`, one question, and nothing else.
2. **Read 16.2 from disk and run it.** A finding accepted for a fix runs as a task of the
   loop (the always-on law) when the user says go.

A command picks the route; it waives no check, and the law binds throughout.
