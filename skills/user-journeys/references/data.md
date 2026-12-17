# The source files

All text fields are plain text. Two marks work in them: `**bold**` and `[words](#journey-id)`, a link
to a journey on the page. Anything else is shown as typed. Steps are counted from 1.

## `source/journeys/<id>.json`

The id is short, in lower case with hyphens, and never changes: it names the pictures, the link and
the reader's saved notes.

```json
{
  "id": "join",
  "name": "Someone's first day",
  "short": "First day",
  "state": "gap",
  "who": "Karim, who was hired last week and got an invitation by email.",
  "want": "To know within a minute what this app is for and what he can do in it.",
  "end": "He asks his first question and gets an answer he can check.",
  "story": "Karim opens his email on his first morning and finds an invitation from his manager. ...",
  "steps": [
    {
      "by": "Karim",
      "title": "Opens the invitation",
      "text": "The page tells him who invited him, which company it is, and what he will be allowed to do. He types his name and presses \"Accept and open the app\".",
      "shot": "1"
    },
    {
      "by": "The app",
      "app": true,
      "title": "Sends his manager a message",
      "text": "His manager is told by email that he joined, so nobody has to ask.",
      "unseen": "The test copy does not send real emails."
    }
  ],
  "other": [
    {
      "when": "Karim opens the same link again in the evening",
      "then": "He sees a page that says the link was already used, with a button to sign in.",
      "shot": "used-link",
      "proof": "seen:used-link"
    }
  ],
  "situations": {
    "mistake": 2,
    "nothing": "There is always something on the first screen, because the suggestions come with the app.",
    "stop": 1,
    "refused": "Anybody with the link is allowed in, so nobody is refused here.",
    "fails": "unchecked: the test copy has no way to make the sign-in service fail.",
    "limit": 3,
    "again": 1,
    "phone": 4
  },
  "findings": [
    {
      "kind": "risk",
      "title": "A forwarded invitation lets the wrong person in",
      "now": "Whoever opens the link first becomes Karim, without being asked for his email address.",
      "matters": "Someone outside the company could read its documents, and the log would show Karim's name.",
      "advice": "Ask for the invited email address before letting anybody in. It adds one step to the first day.",
      "size": "small",
      "first": 2,
      "step": 1,
      "proof": "code:src/join/accept.ts:41"
    }
  ],
  "questions": [
    {
      "ask": "Should Karim see a short tour on his first visit?",
      "why": "Today he lands directly on the question box. A tour explains more, but it stands between him and his first answer."
    }
  ]
}
```

| Field | Notes |
|---|---|
| `short` | the name on the map, 21 letters at most |
| `state` | `ok` works from start to finish; `gap` works, with something missing; `bad` says something that does not happen, or is broken; `planned` is not built, every picture is a sketch; `unseen` could not be walked |
| `by`, `app` | who does this step; `app: true` fills the box, for what happens by itself |
| `shot` | the name given to `snap`; a step has a `shot` or an `unseen` reason, never neither |
| `basis` | only on a step whose picture is a sketch, and always there: `plan:<path from the project root>:<line>`, `code:<path>:<line>`, or `assumed:<what you chose and why>` |
| `proof` | `seen:<shot>` (never a sketch), `code:<path from the project root>:<line>`, `plan:<path>:<line>`, `assumed:<why>`, or `unchecked:<why>` |
| `situations` | all eight keys; a number is the entry in `other`, counted from 1; text is why it cannot happen; `unchecked:` goes on the page |
| `kind` | `problem`, `risk` or `suggestion` |
| `first` | optional place in "What to decide first", 1 is the first one |
| `size` | optional: `small`, `medium` or `large` |

`bad` needs at least one `problem`; `ok` has none; `gap` has at least one finding. A journey with
real and sketched steps is `gap` or `bad`. Every `assumed:` goes on the page, in the list of what was
made up.

## `source/inventory.json`

```json
{
  "root": "../..",
  "counts": [{ "kind": "screen", "how": "find app -name page.tsx | wc -l", "found": 2 }],
  "items": [
    { "kind": "screen", "name": "The invitation", "address": "/join", "who": "Anybody with the link", "source": "app/join/page.tsx:1", "journeys": ["join"] },
    { "kind": "screen", "name": "Component samples", "address": "/dev", "who": "Our developers", "source": "app/dev/page.tsx:1", "leftOut": "Only the people who build the app open it." }
  ]
}
```

`root` is the project's root, seen from the `docs/user-journeys` folder. `kind` is one of `screen`,
`person`, `way in`, `action`, `message`, `timer`, `state`. At least `screen` has a count. When nothing
is built, `source` is the line of the plan that asks for it, and `how` says how you counted them.

## `source/overview.json`

```json
{
  "lang": "en",
  "dir": "ltr",
  "title": "How people use Waha",
  "search": "Walkthrough of every user journey in an app that answers questions from company documents, with screenshots and a map.",
  "interview": { "readers": "the owner and an investor", "order": "sales first" },
  "product": {
    "what": "Waha reads a company's documents and answers questions about them. ...",
    "scope": "This page covers the whole product. The public website is not part of it.",
    "checked": "17 December 2026",
    "where": "on a test copy with invented companies and people"
  },
  "story": [
    { "title": "A busy company hears about it", "text": "Salma runs purchasing at a food company. ...", "journey": "sales", "step": 2 }
  ],
  "people": [
    { "name": "The person with a question", "text": "Anybody in the company. They ask, read the answer and check where it comes from. They cannot change documents.", "journeys": ["ask", "join"] }
  ],
  "funnels": [
    {
      "name": "From a first visit to a paying company",
      "text": "A small company finds the app, tries it for 14 days and decides to pay.",
      "screens": [
        { "name": "Create the account", "journey": "sign-up", "step": 1 },
        { "name": "Connect the files", "journey": "sign-up", "step": 3, "leave": "Somebody who is not allowed to connect the company's files stops here. They can skip it and upload one file instead." }
      ]
    }
  ],
  "map": {
    "links": [
      { "from": "sign-up", "to": "ask", "label": "first question" },
      { "from": "ask", "to": "expert", "label": "no answer", "broken": true }
    ]
  },
  "groups": [
    { "id": "getting-in", "name": "Getting in", "text": "How a company starts, and how each person gets their first look.", "journeys": ["sales", "sign-up", "join"] }
  ],
  "words": [{ "word": "Workspace", "means": "One team's own area in the app, with its own documents and people." }]
}
```

- `groups` sets the order of the journeys, and the columns of the map from left to right. Six groups
  at most; `map.columns` (`[{ "name", "journeys" }]`) sets other columns when they differ.
- A map link's label has 16 letters at most. `broken` draws the dashed red line, for a link the app
  promises and does not make.
- `labels` changes the page's own words. For a page not in English every label in
  `assets/labels.json` must be given, and the build lists the missing ones.

## `source/evidence/<id>.json`

Written by the walk, never by hand (unless the product has no browser): for each picture its name,
address, the name of what was pressed, the size, and all the words on the screen, secrets masked.
`sketch: true` is on the pictures of a drawn screen.
