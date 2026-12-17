// The writing rules a machine can judge: full sentences, plain words, nothing to hunt for, and
// every quote really on the screen. references/writing.md has the rest, which needs a reader.
import { FEWEST_WORDS, HUNTING, SALES_WORDS, TECHNICAL_WORDS } from './journeys.constants.mjs';

const QUOTE = /"([^"]+)"|“([^”]+)”|«([^»]+)»/g;
const LINK = /\[([^\]]+)\]\(#([a-z0-9-]+)\)/g;
const SENTENCE_END = /[.!?؟。](?:["”»)\]]|\*\*)*$/;
const LATIN_LETTER = /[a-z]/i;

const plain = (text) => text.replace(LINK, '$1').replaceAll('**', '');
const comparable = (text) => text.toLowerCase().replace(/[’‘]/g, "'").replace(/[\s|]+/g, ' ').replace(/[.,:;!?…]+$/, '').trim();

export const quotesIn = (text) => [...plain(text).matchAll(QUOTE)].map((match) => match[1] ?? match[2] ?? match[3]);
export const linksIn = (text) => [...text.matchAll(LINK)].map((match) => match[2]);
export const sentencesIn = (text) => plain(text).split(/[.!?؟。](?:["”»)]*)(?:\s|$)/).filter((part) => part.trim()).length;

/** Every quote of the text that none of the screens held. */
export function quotesNotSeen(text, screens) {
  const seen = screens.map(comparable);
  return quotesIn(text).filter((quote) => !seen.some((screen) => screen.includes(comparable(quote))));
}

const asWord = (word) => new RegExp(`(?<![\\w-])${word.replace(/[-/]/g, '\\$&')}(?![\\w-])`, 'i');
const TECHNICAL = TECHNICAL_WORDS.map((word) => ({ word, shape: asWord(word) }));
const SALES = SALES_WORDS.map((word) => ({ word, shape: asWord(word) }));

/** What is wrong with the way a text is written; `explained` is the page's own list of words. */
export function writingProblems(text, explained) {
  const spoken = plain(text).replace(QUOTE, ' ');
  const known = new Set(explained.map((entry) => entry.word.toLowerCase()));
  const technical = TECHNICAL.filter(({ word, shape }) => shape.test(spoken) && !known.has(word)).map(({ word }) => `"${word}" is a technical word: say it plainly, or explain it under words`);
  const sales = SALES.filter(({ shape }) => shape.test(spoken)).map(({ word }) => `"${word}" sells instead of telling: leave it out`);
  const hunting = HUNTING.exec(spoken);
  return [...technical, ...sales, ...(hunting ? [`"${hunting[0]}" sends the reader hunting: name the thing and link to it`] : [])];
}

/** What keeps a text from being a full sentence. */
export function sentenceProblems(text) {
  const words = plain(text).trim().split(/\s+/);
  const tooShort = LATIN_LETTER.test(text) && words.length < FEWEST_WORDS;
  return [
    ...(tooShort ? [`"${text}" is a label, not a sentence: say who, what and why`] : []),
    ...(SENTENCE_END.test(text.trim()) ? [] : [`"…${text.slice(-30)}" does not end as a sentence`]),
  ];
}
