# How to write the page

You have just spent hours in the app, so everything feels obvious. The reader has none of that.
They run the business, they may be reading on a phone, English may be their second language, and
nobody is there to explain. Write as if you were walking beside them, pointing at the screen and
telling them what they see.

So every sentence uses simple, common words and stays short, with one idea in it. No slang and no
idioms: not "out of the box", "a no-brainer", "drop the ball", "under the hood". A reader who
learned English at school reads them word by word and gets the wrong picture. Say the plain
meaning: "works without setup", "clearly the right choice", "forgets to do it", "inside".

## The test for every sentence

Read it alone, as if it were the only one on the page. If the reader would ask "who?", "what
list?", "which one?" or "so what?", the answer belongs in the sentence.

| Before | After | Why |
|---|---|---|
| "This is wrong" goes nowhere | When Huda sees a wrong answer, she can press "This is wrong". The app tells her an expert will look at it, but no expert ever hears about it. Huda believes it is being fixed, and the next person gets the same wrong answer. | Names the person, the button, the promise and the damage |
| No cards asked for | She does not have to give a bank card to start. She can use everything for 14 days before paying. | The short form hides who, when and for how long |
| The 80% warning is only on this page | When the company has used 80% of its AI allowance for the month, a warning shows on the billing page. The admin only sees it if they happen to open that page, so the allowance can run out in the middle of a working day. | Says what the 80% is of, and what it leads to |
| Empty state missing | On the first day there are no reports yet, and the screen is simply blank. A new client cannot tell if it is broken or if they should do something. | Describes what the eye sees |
| Should the red box come first? | When two documents disagree, the answer shows a red box with both prices. Should it stand above the answer, where nobody can miss it, or below, where it does not get in the way? | A question needs its picture and its two sides |

## Tell it as a story

- **Give the people names** and keep them through the page. Use the sample people in the app when
  it has them, so the names match the pictures. Say once that they are examples.
- **Say where they are and what they want** before what they press. "It is Mona's first morning.
  She needs last year's price for a client who is waiting on the phone."
- **One step is one screen**: what she sees, what she does, what changes because of it. The picture
  shows where; the words say why.
- **Carry the reader over**: "While it reads the files, she can already invite her team."
- **End it**: what she has now that she did not have before, and what she is likely to do next.
- **Tell the bad ways the same way**: "If her link is older than seven days, she sees a page saying
  it no longer works, with a button to ask for a new one."

A journey's story is a short paragraph, at least three full sentences. A step is one to three full
sentences. Nothing is only a label.

## Say only what is known

- Put the exact words from the screen in quotation marks, and nothing else. The build looks for
  every quote in what was on screen during that journey's walk, so a quote from memory stops it.
- "Today" and "now" are for what the app does. What the plan or the spec wants is "the plan says".
- A step on a sketched screen is told like any other ("Rana chooses a time"), because the stamp and
  the line under the picture say it isn't built. Never write that it works, or that you saw it.
- An `assumed:` reason is the choice and its why, whole: "The plan does not say how people pay. I
  drew paying by card when ordering, because a loaf that is paid for is nearly always collected."
- If you did not see it, say so: "I could not check this, because there is no test payment".
- No number you did not count. No "most clients", "usually" or "users love", unless it was measured,
  and then say where the number comes from.
- A guess about why something happens is a guess. Leave it out, or call it one.

## Plain words

Use the word the business uses. The build refuses common technical words outside quotes, unless
they are explained under `words`. A few that come up:

| Not | But |
|---|---|
| modal, dialog, drawer | a small window opens |
| toast, snackbar | a short message appears in the corner |
| onboarding | the first steps, setting up |
| CTA | the main button |
| dashboard | the overview screen, if the app does not call it that |
| permissions, RBAC | who can see and do what |
| edge case | a rarer way it can go |
| backend, API, integration | the part that does the work, the connection to X |
| deprecated, legacy | the old way, which still exists |

Never point at something the reader has to hunt for: no "see above", "as mentioned", "the second
issue". Name it again and link to it, as `[Pay an invoice](#pay)`.

Do not soften and do not sell. No "seamless", "simply", "just", "robust", "powerful".

## Findings the reader can decide on

A good one reads like advice from somebody on their side:

> **An invited person can lose their way in without knowing.**
> *Now:* the link in the invitation works once. If Karim opens it, closes the window and comes back
> in the evening, he sees "This link was already used" and nothing to press.
> *Why it matters:* he has no account yet, so he cannot sign in either. He has to ask his manager,
> and the company pays for a seat nobody uses.
> *What I recommend:* let the link work until he finishes setting up, and show a button that sends a
> new one. The price is that a forwarded invitation stays usable for longer.

Weigh it by what it does to a person or to money, not by how hard it is to build. If the size of the
change matters, give `size`, and the page says it is an estimate.

## Other languages

Write the page in the language the reader asked for. Keep quotes in the language of the screen, and
give the meaning in brackets after them. Names of people stay as the app writes them.
