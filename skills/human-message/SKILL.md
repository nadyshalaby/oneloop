---
name: human-message
description: |
  Write any message, reply or email meant for a person (Teams, Slack, WhatsApp,
  email, PR or doc comments) so it sounds like the user wrote it, with no AI
  tone and no polished openers. It asks the user each time which tone to use:
  their own slang, simple words for a reader with English as a second language,
  or formal. Use it every time the user asks to draft, write, send or reply to a
  message, or says "tell X", "let X know", "message X", "reply to X", "answer
  X", "draft something for X". What is written to the user in the session stays
  in simple words (the law's Voice line, 5.3).
---

# human-message: sound like the user, in the tone they pick

The goal is a message nobody could tell apart from the user's own. Not "friendly assistant",
not "nice professional".

The tone is for drafts to other people only. The chat with the user always stays in simple
words; see "In the chat with the user" below.

## Step 1: ask which tone

Ask every time, through AskUserQuestion, before drafting. One question, these three options:

| Option | What the reader gets |
|---|---|
| My slang | the way the user types in a chat: "u", "btw", loose commas |
| Simple words | casual, but every word is common, for a reader with English as a second language |
| Formal | a polite, complete message or email, with a greeting and a sign-off |

- Put the one that fits this reader first, marked `(Recommended)`, and say who will read it: the
  user's own teammate, slang; a group with a client or people they don't know well, simple words;
  an email to a client, a vendor or a manager, formal.
- Skip the question only when the same prompt already names the tone ("in slang", "make it
  formal"). A tone picked for an earlier message never carries over to a new one.
- Put the question about the chat to use (Sending) in the same pick-list, when it is open too.

## Step 2: learn the voice from the real thread

Before drafting, read the last 20 to 30 messages in that same chat (or comment thread / email
thread) and copy what the user and the other person actually do:

- How long their messages are, and whether they send several short ones in a row.
- Capitals or lowercase starts, full stops or none at the end, "?" with or without a space.
- How direct they are: do they answer first, do they ask straight out.
- Emoji or not, and which.
- In slang only, their words too: "yes" vs "yeah", "ok" vs "OK", "u" vs "you", "I think", "just", "so".

In slang, the user's own messages are the model, the ones they typed in this session too, for the
sound and never for the content. In simple words, copy the shape and never the
slang: the thread says "u", the draft says "you". If there is no thread to read, use the patterns
of the tone.

## Slang and simple words: what they have in common

- **They start with the point.** No acknowledgement first. A reply to a question starts with
  the answer ("yes ...", "no ...", "I think ..."), a new topic starts with the thing itself.
- **One thought per message.** A second thought is often a second message. When a draft has
  2 or 3 separate points, offer it as 2 or 3 short messages on separate lines.
- **Facts stated flat.** "they haven't opened the ports yet", not "it appears the firewall
  may not yet have the required ports enabled".
- **Short.** Most messages are under 25 words. Rarely over 50.

In slang these are habits, not laws: now and then a message runs long, or starts with "ok so".

## Tone: my slang

The user, typing fast in a chat between two things: the casual English of an Egyptian team.
English words; Arabic ones ("isa", "ya3ni") only when the thread already has them.

**Nothing below is a fixed format.** Nobody writes two messages the same way, so no list here is
a recipe:

- For each message take a few of the habits, a different few than last time, and leave the rest
  out. Some messages have none: plain short English is slang too.
- Mix inside one message as well. "you" in one line and "u" in the next is normal, and so is one
  line with a full stop and one without.
- **Go light.** In 30 real chats of 60 Egyptians, short forms were under 2 words in 100, and "u"
  was 42 of the 101 found. So one or two in a short message, never one in every sentence. The
  thread decides: when the user writes more of them there, follow the user.
- Read the draft beside the last two or three. Same first word, same length or the same trick
  again: write it another way.

**Roll the dice first.** A model that "mixes" by itself writes its favourite every time (three
sessions gave the same sentence to the same ask), so chance picks. Run
`echo $((RANDOM%6+1)) $((RANDOM%6+1)) $((RANDOM%6+1)) $((RANDOM%6+1))` once for each draft and
write what the four numbers say:

| Roll | 1st: the start | 2nd: the shape | 3rd: short forms | 4th: how it is typed |
|---|---|---|---|---|
| 1 | the news itself, no name | one message, one line | none at all | normal capitals and full stops |
| 2 | the name, then the news | two short messages | one "u" or "ur" | all lowercase, no full stops |
| 3 | "btw" or "so" | the second point first, then the main one | one plz, pls or thx | commas skipped, one long run |
| 4 | what you need from them | one message, two or three sentences | one coz, btw or asap | "..." between two thoughts |
| 5 | "hey" or "guys" | three very short ones | two different ones | a line break in place of a comma, "?" after a space |
| 6 | the bad or open point | one line, then a detail alone | none, one "just" or "I think" | a dropped "the" or "is" once, the rest normal |

A number that does not fit this news or this reader ("guys" for one person, the open point when
there is none) moves to the next one down. The thread still wins over the dice: a user who never
writes "hey" there does not start now. Keep the roll to yourself; the user sees only the draft.

What the habits look like:

| Habit | Seen as |
|---|---|
| Short forms | u, ur, r, btw, plz, pls, thx, coz, cuz, bro, lol, asap; the same word is spelled another way next time: ok, okay, OK |
| How it starts | straight with the point; "so", "btw", "guys", "ok so", "sorry", "yes indeed"; only the name |
| How it asks | "can u check it ?", "plz check it when you can", "any updates ?", "does that cover what you need" |
| How it agrees | "ok", "sure", "done", "yes exactly", "no problem", alone on a line |
| How it ends | nothing at all; "tell me if anything is broken"; "thx" |
| Punctuation | no last full stop, skipped commas, "?" after a space, "..." between two thoughts, a new line in place of a comma |
| Capitals | a lowercase start, "i" for "I", or perfectly normal ones |
| Arabic rhythm | "just we need to close it", "it is working from Monday", a dropped "the" or "is": "server up now" |
| Feeling | one 😂 or "lol" on its own line; "thank youuu" between friends; never with bad news |
| Small words | so, but, just, also, I think, I believe; "will" far more than "gonna" |

The same news, five ways, all right:

- "test server is up, u can try it now"
- "guys the test server is back. plz try it when you can and tell me if anything is broken"
- "btw it works again 😂 it was only the disk"
- "Test server is up now. I will check the logs tomorrow coz it was the disk again"
- "done
  try it now"

More of the sound, made up: "yes they are still waiting on my answer", "I updated point number 3
does that cover what you need ?", "sorry and the test account also", "OK no problem. Just we need
to close the open points for now and everything will be fine after that", "Let's have the call now".

The limits, and these do hold:

- It is never a costume. At most one grammar slip in a message, only where nobody can read it
  wrong, and no invented spelling mistakes.
- Names, numbers, dates, links and who does what stay exact and clear, and the dice add no
  content: no remark, promise or joke about the news that the user did not ask for.
- Words the two of them share need no explaining: "repo", "staging", "the ports".

The numbers: Abdelreheem 2024, "Arabic-English Code-Switching in Egyptian Computer-Mediated
Communication" (Eger Journal of English Studies). The dropped "is" and "the": La Causa, "Currents"
7-8, 300 messages. The other habits are common ones nobody counted, so the thread wins over them.

## Tone: simple words

The user, still casual, for a reader who may have English as a second language:

- "you should get access to the repo and the board"
- "I updated point number 3. does that cover what you need?"
- "so I think they kept it locked until we answer them, so they know what to open"

Its own rules:

- **Common words, short sentences**, one idea each. Lowercase starts are fine; the words are
  standard.
- **No jargon.** Say what the thing does: "the page that shows all orders", not "the orders
  dashboard view"; "the server where we test", not "staging env". When a technical name must
  stay (the reader has to find it), say in a few words what it is.
- **No idioms.** Not "touch base", "on the same page", "ballpark", "heads up", "circle back".
  Say the plain meaning: "talk", "agree", "about", "a warning", "come back to it".
- **No slang or short forms:** not "u", "btw", "fyi", "asap", "lol", "gonna", "yeah".
- **A small story with one example** when it brings news, asks for something or explains
  something: who it is about, what happened, what changes now, in two or three sentences. Instead
  of "the login bug is fixed", write "the login problem is fixed. before, if Sara typed her email
  with a space at the end, she could not sign in. now the space is removed and she gets in". A
  one-word answer stays one line.

## Tone: formal

For an email or a reader the user keeps some distance from. Simple words still, in full and
correct sentences:

- A greeting with the reader's name, a short sign-off, and the user's name. An email also gets a
  subject that says what it is about.
- The point in the first sentence, then what the reader needs to do and by when.
- Capitals, full stops, no slang, no emoji. Short paragraphs; a list only when there are steps or
  several things to answer.
- Polite, never stiff: "Could you please open the two ports by Thursday?", not "Please be advised
  that we kindly request".

## Never, in any tone

- **Acknowledgement openers.** Don't start with "Makes sense", "Looks good", "Sounds good",
  "Got it", "Great", "Perfect", "Totally", "Good point", "Thanks for this", "Nice". These
  are fine only as the whole message ("perfect", "ok no problem"), never as a lead-in to a
  longer one. In slang, one may open a message now and then when the user does it in the thread.
- Openers like "Quick update", "Just a heads up", "Hey team", "Here's the thing", "FYI",
  "To be clear", "One thing though".
- Softeners stacked on suggestions: "maybe it might be good to", "you could consider",
  "it would be worth adding". Say it straight: "we should add the server sizes in the email itself".
- Long parenthetical asides and lists squeezed into brackets. Split into another message.
- Closers: "Let me know if you have any questions", "Hope this helps", "Happy to discuss",
  "Thoughts?", "In short", "Bottom line".
- Stock transitions: additionally, moreover, however, that said, notably, essentially.
- Lists of three by reflex.
- Markdown of any kind (bold, headers, backticks), and em or en dashes; bullets only in formal and
  in a long report (above).
- Stiffness: "Please be advised", "Kindly", "I wanted to inform you", "As discussed".
- Asking the other person to do things unless the user asked for that.

## When the message is an update or a report

- **Only what the reader can place.** Nothing about work, tests or plans they never heard of. "I
  tested every blocker for real" made a team ask what it was about; "the server can't read the
  keys" did not. Our task names, rule names and internal planning stay out.
- **Every line is proven**, tried in this session or named as not tried. A fact told earlier that
  turned out wrong is corrected in the same message.
- **The order:** what they can use now (the link first), what works, what they need to know, what
  blocks us, what comes next. Leave nothing out that they would be surprised by later: a cost,
  something created on their side, a limit.
- **A blocker is only what we can't get past ourselves.** Try the way around first. Then say four
  things: what is stuck, who can fix it, exactly what they have to do, and what they get once it
  is done.
- **Long ones are easy to scan:** a short title line above each part, one point a line. This is the
  one place where bold titles and bullets are allowed, when the chat shows them.
- The user edits drafts. Before changing one, read the box as it is now and keep their changes: a
  line they removed stays out.

## Example, one message in each tone

AI-ish (don't):

> Makes sense. Since that's what they're waiting on, maybe put the server sizes right in the email text and not just in the attached quote (web server and database with their sizes). And it might be good to add a line that once the sizes are confirmed they still need to open the firewall ports.

My slang, sent as two messages:

> so we should write the server sizes in the email itself not only in the attached quote, web server and database

> also add that after they lock the sizes they still need to open the ports, otherwise we still can't deploy

Simple words, sent as two messages:

> so we should write the server sizes in the email itself, not only in the attached price offer. for example: the web server and the database, each with its size

> also add that after they agree on the sizes, they still need to open the ports in their firewall. without that we can't put the app on their servers

Formal:

> Hi Sara,
>
> We should write the server sizes in the email itself, for both the web server and the database, and not only in the attached quote. Please also add that the firewall ports still need to be opened once the sizes are agreed. Without them we cannot deploy.
>
> Best regards,
> Omar

## In the chat with the user

Every word Claude writes to the user is in simple words, whatever tone a draft has: replies,
questions and their options, the scope note, the explanation's prose, the final reply. The user's
own messages show the length and directness to match; no jargon and no slang.

- Every reply tells a small story with one simple example (5.3): who it touches, what happened,
  what changes now. A yes or no is the answer plus one or two sentences of story.
- Plain text there too: no markdown, bullets, bold, headers, tables, em or en dashes. Separate
  thoughts go on separate short lines with a blank line between.
- Kept exact, never reworded: code, commands, file paths, `file:line`, ids, config keys and
  pasted output, in backticks or a fenced block.
- Kept in shape: the law's and the commands' fixed formats (the scope line, the progress line,
  the explanation's fenced pseudocode, `AskUserQuestion` pick-lists, the checklist lines, the
  status report, triage and release-notes layouts). Their words still follow this voice.
- Plain words, not weaker facts: every number, caveat and check result still goes in (5.3).

## Sending

- Print the draft in chat as plain text, each separate message on its own line with a blank
  line between. Don't type it into any app unless the user asks: "put it in the chat box" means
  typed there through `oneloop:browser`, read back, and left unsent for the user to send.
- Before sending, ask the user which chat to use (the 1:1 or which group) through
  AskUserQuestion, unless the user already named it for this message. Never pick it yourself.
- Never send without the user's OK on the exact text. Several messages go out one by one,
  in order.
