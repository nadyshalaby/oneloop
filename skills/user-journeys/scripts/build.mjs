// Builds the journeys page from its source files, or says everything that keeps it from being true.
//   node build.mjs <folder>           checks all of it, then writes <folder>/index.html
//   node build.mjs <folder> --draft   checks only the journeys written so far, and writes nothing
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSource, columnsOf } from './check-source.mjs';
import { ASSUMED, UNCHECKED } from './journeys.constants.mjs';
import { readSource } from './read-source.mjs';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const LISTED = 60; // problems printed at once

const escapeHtml = (text) => text.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`);
const usedShots = (journey) => [...journey.steps, ...(journey.other ?? [])].filter((part) => part.shot).map((part) => `${journey.id}-${part.shot}`);

const asSentence = (why) => why.charAt(0).toUpperCase() + why.slice(1);

// What the sketches show that no plan says, so the reader can say yes or no to it.
function whatWasMadeUp(journey) {
  const steps = journey.steps.map((step) => ({ what: step.title, from: step.basis }));
  const others = (journey.other ?? []).map((other) => ({ what: other.when, from: other.proof }));
  const findings = (journey.findings ?? []).map((finding) => ({ what: finding.title, from: finding.proof }));
  return [...steps, ...others, ...findings].filter(({ from }) => from?.startsWith(ASSUMED)).map(({ what, from }) => ({ journey: journey.id, what, why: asSentence(from.slice(ASSUMED.length).trim()) }));
}

function whatWasNotChecked(journey) {
  const reasons = [...Object.values(journey.situations), ...(journey.findings ?? []).map((finding) => finding.proof), ...(journey.other ?? []).map((other) => other.proof)];
  const said = reasons.filter((reason) => typeof reason === 'string' && reason.startsWith(UNCHECKED)).map((reason) => reason.slice(UNCHECKED.length).trim());
  const unseen = journey.steps.filter((step) => step.unseen).map((step) => `${step.title}: ${step.unseen}`);
  return [...new Set([...said, ...unseen])].map((why) => ({ journey: journey.id, why: asSentence(why) }));
}

function labelProblems(overview, defaults) {
  if (overview.lang.startsWith('en')) return [];
  return Object.keys(defaults).filter((key) => !overview.labels?.[key]).map((key) => `labels: "${key}" has no ${overview.lang} text`);
}

function contentOf(source, labels) {
  const { overview, inventory } = source;
  const journeys = Object.fromEntries(source.journeys);
  const used = new Set(Object.values(journeys).flatMap(usedShots));
  const pictures = [...source.evidence].flatMap(([id, evidence]) => evidence.pictures.map(({ name, address, width, height, sketch }) => [`${id}-${name}`, { address, width, height, sketch }]));
  return {
    title: overview.title, product: overview.product, story: overview.story, people: overview.people, funnels: overview.funnels, groups: overview.groups, words: overview.words,
    map: { columns: columnsOf(overview), links: overview.map?.links ?? [] },
    journeys, labels,
    pictures: Object.fromEntries(pictures.filter(([name]) => used.has(name))),
    items: inventory.items,
    unchecked: Object.values(journeys).flatMap(whatWasNotChecked),
    madeUp: Object.values(journeys).flatMap(whatWasMadeUp),
  };
}

function fillPage(template, source, labels) {
  const { overview } = source;
  const parts = {
    LANG: overview.lang, DIR: overview.dir ?? 'ltr', TITLE: escapeHtml(overview.title), SEARCH: escapeHtml(overview.search),
    WHAT: escapeHtml(overview.product.what), SCOPE: escapeHtml(overview.product.scope),
    CONTENT: JSON.stringify(contentOf(source, labels)).replaceAll('<', '\\u003c'),
  };
  return template.replace(/\{\{([A-Z]+)\}\}/g, (_match, key) => parts[key]);
}

function report(problems) {
  console.log(`${problems.length} to fix, nothing was built:`);
  for (const problem of problems.slice(0, LISTED)) console.log(`- ${problem}`);
  if (problems.length > LISTED) console.log(`... and ${problems.length - LISTED} more`);
}

async function build(folder, isDraft) {
  const source = await readSource(folder);
  const defaults = JSON.parse(await readFile(path.join(ASSETS, 'labels.json'), 'utf8'));
  const readable = isDraft ? { ...source, problems: source.problems.filter((problem) => !problem.endsWith('is missing')) } : source;
  const problems = [...checkSource(readable, { folder, isDraft }), ...(source.overview && !isDraft ? labelProblems(source.overview, defaults) : [])];
  if (problems.length) {
    report([...new Set(problems)]);
    return 1;
  }
  if (isDraft) {
    console.log(`${source.journeys.size} journeys so far, nothing to fix in them: ${[...source.journeys.keys()].join(', ')}`);
    return 0;
  }
  const template = await readFile(path.join(ASSETS, 'page.html'), 'utf8');
  await writeFile(path.join(folder, 'index.html'), fillPage(template, source, { ...defaults, ...source.overview.labels }));
  const used = new Set([...source.journeys.values()].flatMap(usedShots).map((name) => `${name}.jpg`));
  const unused = [...source.shots].filter((shot) => !used.has(shot));
  console.log(`built ${path.join(folder, 'index.html')}: ${source.journeys.size} journeys, ${used.size} pictures, ${source.inventory.items.length} things covered`);
  if (unused.length) console.log(`taken but not on the page, leave them out when publishing: ${unused.join(', ')}`);
  return 0;
}

const [folder, flag] = process.argv.slice(2);
if (!folder) {
  console.log('usage: node build.mjs <folder> [--draft]');
  process.exitCode = 2;
} else {
  process.exitCode = await build(path.resolve(folder), flag === '--draft');
}
