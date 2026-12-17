// Everything that must hold before the page is built: nothing left out, nothing said that was not
// seen, every link leads somewhere. Each check returns lines that say what is wrong and where.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { linksIn, quotesNotSeen, sentenceProblems, sentencesIn, writingProblems } from './check-writing.mjs';
import { FINDING_KINDS, FIRST_DECISIONS, INVENTORY_KINDS, LINK_LABEL_LETTERS, MAP_COLUMNS, SHORT_NAME_LETTERS, SITUATIONS, SIZES, STATES, STORY_SENTENCES, UNCHECKED } from './journeys.constants.mjs';

const ID = /^[a-z][a-z0-9-]*$/;
const isText = (value) => typeof value === 'string' && value.trim() !== '';
const missing = (holder, keys) => keys.filter((key) => !isText(holder?.[key])).map((key) => `${key} is missing`);
const at = (where, lines) => lines.map((line) => `${where}: ${line}`);

const groupedIds = (source) => (source.overview?.groups ?? []).flatMap((group) => group.journeys ?? []);
export const columnsOf = (overview) => overview.map?.columns ?? overview.groups ?? [];
const wordsOf = (source) => source.overview?.words ?? [];

function checkCodePlace(place, root) {
  const [, file, line] = /^(.+):(\d+)$/.exec(place ?? '') ?? [];
  if (!file) return [`"${place}" is not a place in the code, which is written file:line`];
  const full = path.join(root, file);
  if (!existsSync(full)) return [`${file} does not exist`];
  return Number(line) <= readFileSync(full, 'utf8').split('\n').length ? [] : [`${file} has no line ${line}`];
}

function checkProof(proof, { names, root }) {
  if (!isText(proof)) return ['proof is missing: seen:<picture>, code:<file>:<line> or unchecked:<why>'];
  if (proof.startsWith('seen:')) return names.has(proof.slice('seen:'.length)) ? [] : [`no picture is called "${proof.slice('seen:'.length)}"`];
  if (proof.startsWith('code:')) return checkCodePlace(proof.slice('code:'.length), root);
  return proof.startsWith(UNCHECKED) && proof.length > UNCHECKED.length ? [] : [`proof "${proof}" is none of seen:, code: and unchecked:`];
}

const checkShot = (shot, context) => (context.names.has(shot) && context.shots.has(`${context.id}-${shot}.jpg`) ? [] : [`picture "${shot}" was not taken in this journey's walk`]);

// A text of the journey that says what the app does: well written, and its quotes were on screen.
function checkSaid(text, context) {
  const unseen = quotesNotSeen(text, context.screens).map((quote) => `"${quote}" was not on any screen of this journey's walk`);
  return [...sentenceProblems(text), ...writingProblems(text, context.words), ...unseen];
}

function checkStep(step, context) {
  const lacks = missing(step, ['by', 'title', 'text']);
  if (lacks.length) return lacks;
  if (!isText(step.shot) && !isText(step.unseen)) return ['has no picture and no reason (unseen)'];
  return [...checkSaid(step.text, context), ...(step.shot ? checkShot(step.shot, context) : [])];
}

function checkOther(other, context) {
  const lacks = missing(other, ['when', 'then']);
  if (lacks.length) return lacks;
  return [...writingProblems(other.when, context.words), ...quotesNotSeen(other.when, context.screens).map((quote) => `"${quote}" was not on any screen`), ...checkSaid(other.then, context), ...(other.shot ? checkShot(other.shot, context) : []), ...checkProof(other.proof, context)];
}

function checkFinding(finding, context) {
  const lacks = missing(finding, ['title', 'now', 'matters', 'advice']);
  if (lacks.length) return lacks;
  return [
    ...(FINDING_KINDS.includes(finding.kind) ? [] : [`kind "${finding.kind}" is none of ${FINDING_KINDS.join(', ')}`]),
    ...(finding.size === undefined || SIZES.includes(finding.size) ? [] : [`size "${finding.size}" is none of ${SIZES.join(', ')}`]),
    ...(finding.step === undefined || context.steps[finding.step - 1] ? [] : [`there is no step ${finding.step}`]),
    ...checkSaid(finding.now, context),
    ...[finding.title, finding.matters, finding.advice].flatMap((text) => writingProblems(text, context.words)),
    ...[finding.matters, finding.advice].flatMap(sentenceProblems),
    ...checkProof(finding.proof, context),
  ];
}

function checkSituations(journey) {
  return SITUATIONS.flatMap((key) => {
    const answer = journey.situations?.[key];
    if (typeof answer === 'number') return journey.other?.[answer - 1] ? [] : [`situation "${key}" points at way ${answer}, which is not there`];
    return isText(answer) ? at(`situation "${key}"`, sentenceProblems(answer)) : [`situation "${key}" is not answered`];
  });
}

function checkState(journey) {
  const findings = journey.findings ?? [];
  const problemCount = findings.filter((finding) => finding.kind === 'problem').length;
  if (!STATES.includes(journey.state)) return [`state "${journey.state}" is none of ${STATES.join(', ')}`];
  if (journey.state === 'bad' && !problemCount) return ['state is bad but no finding is a problem'];
  if (journey.state === 'ok' && problemCount) return ['state is ok but a finding is a problem'];
  return journey.state === 'gap' && !findings.length ? ['state is gap but nothing says what is missing'] : [];
}

function checkJourney(id, source, root) {
  const journey = source.journeys.get(id);
  if (!journey) return [];
  const pictures = source.evidence.get(id)?.pictures ?? [];
  const context = { id, root, steps: journey.steps ?? [], shots: source.shots, words: wordsOf(source), names: new Set(pictures.map((picture) => picture.name)), screens: pictures.map((picture) => picture.text) };
  const lacks = missing(journey, ['name', 'short', 'who', 'want', 'end', 'story']);
  if (lacks.length) return lacks;
  return [
    ...(journey.id === id && ID.test(id) ? [] : [`id "${journey.id}" must be the file's name, in lower case with hyphens`]),
    ...(journey.short.length <= SHORT_NAME_LETTERS ? [] : [`short name "${journey.short}" is longer than ${SHORT_NAME_LETTERS} letters`]),
    ...(sentencesIn(journey.story) >= STORY_SENTENCES ? [] : [`the story needs ${STORY_SENTENCES} full sentences at least`]),
    ...(context.steps.length ? [] : ['has no steps']),
    ...[journey.story, journey.who, journey.want, journey.end].flatMap((text) => checkSaid(text, context)),
    ...context.steps.flatMap((step, i) => at(`step ${i + 1}`, checkStep(step, context))),
    ...(journey.other ?? []).flatMap((other, i) => at(`other way ${i + 1}`, checkOther(other, context))),
    ...(journey.findings ?? []).flatMap((finding, i) => at(`finding ${i + 1}`, checkFinding(finding, context))),
    ...(journey.questions ?? []).flatMap((question, i) => at(`question ${i + 1}`, [...missing(question, ['ask', 'why']), ...writingProblems(`${question.ask} ${question.why}`, context.words)])),
    ...checkSituations(journey),
    ...checkState(journey),
  ];
}

function checkInventory(source, root) {
  const { counts = [], items = [] } = source.inventory ?? {};
  const countLines = counts.flatMap((count) => {
    const listed = items.filter((item) => item.kind === count.kind).length;
    return listed === count.found ? [] : [`${count.found} of kind "${count.kind}" were counted (${count.how}), ${listed} are listed`];
  });
  const itemLines = items.flatMap((item) => {
    const isPlaced = item.journeys?.length || isText(item.leftOut);
    const strangers = (item.journeys ?? []).filter((id) => !source.journeys.has(id)).map((id) => `journey "${id}" is not there`);
    return at(`"${item.name}"`, [...(INVENTORY_KINDS.includes(item.kind) ? [] : [`kind "${item.kind}" is none of ${INVENTORY_KINDS.join(', ')}`]), ...(isPlaced ? [] : ['is in no journey and has no reason (leftOut)']), ...strangers, ...checkCodePlace(item.source, root)]);
  });
  return [...(counts.some((count) => count.kind === 'screen') ? [] : ['the screens were not counted (counts)']), ...countLines, ...itemLines];
}

function checkMap(source) {
  const columns = columnsOf(source.overview);
  const placed = columns.flatMap((column) => column.journeys);
  const links = (source.overview.map?.links ?? []).flatMap((link) => [
    ...[link.from, link.to].filter((id) => !placed.includes(id)).map((id) => `a link names "${id}", which is not on the map`),
    ...((link.label ?? '').length <= LINK_LABEL_LETTERS ? [] : [`link label "${link.label}" is longer than ${LINK_LABEL_LETTERS} letters`]),
  ]);
  const unplaced = [...source.journeys.keys()].filter((id) => placed.filter((other) => other === id).length !== 1).map((id) => `"${id}" must be on the map once`);
  return [...(columns.length <= MAP_COLUMNS ? [] : [`has ${columns.length} columns, ${MAP_COLUMNS} at most`]), ...unplaced, ...links];
}

function checkStepLinks(entries, source) {
  return entries.filter((entry) => !source.journeys.get(entry.journey)?.steps?.[entry.step - 1]).map((entry) => `"${entry.title ?? entry.name}" points at step ${entry.step} of "${entry.journey}", which is not there`);
}

function checkOverview(source) {
  const { overview } = source;
  const screens = (overview.funnels ?? []).flatMap((funnel) => funnel.screens ?? []);
  const told = [overview.product?.what, overview.product?.scope, ...(overview.story ?? []).map((chapter) => chapter.text), ...(overview.people ?? []).map((person) => person.text), ...(overview.funnels ?? []).map((funnel) => funnel.text), ...screens.map((screen) => screen.leave), ...(overview.groups ?? []).map((group) => group.text), ...wordsOf(source).map((word) => word.means)].filter(isText);
  const screensSeen = [...source.evidence.values()].flatMap((evidence) => evidence.pictures.map((picture) => picture.text));
  const strangers = (overview.people ?? []).flatMap((person) => person.journeys ?? []).filter((id) => !source.journeys.has(id));
  return [
    ...missing(overview, ['lang', 'title', 'search']),
    ...at('product', missing(overview.product, ['what', 'scope', 'checked', 'where'])),
    ...['story', 'people', 'funnels', 'groups'].filter((key) => !overview[key]?.length).map((key) => `${key} is empty`),
    ...told.flatMap((text) => [...sentenceProblems(text), ...writingProblems(text, wordsOf(source)), ...quotesNotSeen(text, screensSeen).map((quote) => `"${quote}" was not on any screen`)]),
    ...strangers.map((id) => `people names journey "${id}", which is not there`),
    ...checkStepLinks([...(overview.story ?? []), ...screens], source),
    ...at('map', checkMap(source)),
  ];
}

function checkWhole(source) {
  const grouped = groupedIds(source);
  const firsts = [...source.journeys.values()].flatMap((journey) => journey.findings ?? []).filter((finding) => finding.first);
  const texts = JSON.stringify([source.overview, [...source.journeys.values()]]);
  return [
    ...grouped.filter((id) => !source.journeys.has(id)).map((id) => `group journey "${id}" has no file`),
    ...[...source.journeys.keys()].filter((id) => grouped.filter((other) => other === id).length !== 1).map((id) => `journey "${id}" must be in one group`),
    ...[...source.evidence.keys()].filter((id) => !source.journeys.has(id)).map((id) => `journey "${id}" was walked but not written`),
    ...linksIn(texts).filter((id) => !source.journeys.has(id)).map((id) => `a link goes to "#${id}", which is not a journey`),
    ...(firsts.length <= FIRST_DECISIONS ? [] : [`${firsts.length} findings are marked first, ${FIRST_DECISIONS} at most`]),
    ...(new Set(firsts.map((finding) => finding.first)).size === firsts.length ? [] : ['two findings share the same place in first']),
  ];
}

/** Every problem of the sources; a draft checks only the journeys written so far. */
export function checkSource(source, { folder, isDraft }) {
  const root = path.resolve(folder, source.inventory?.root ?? '../..');
  const journeyLines = [...source.journeys.keys()].flatMap((id) => at(`journey ${id}`, checkJourney(id, source, root)));
  if (isDraft || !source.overview || !source.inventory) return [...source.problems, ...journeyLines];
  return [...source.problems, ...journeyLines, ...at('inventory', checkInventory(source, root)), ...at('overview', checkOverview(source)), ...checkWhole(source)];
}
