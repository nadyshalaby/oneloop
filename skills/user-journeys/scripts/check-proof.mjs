// Where a sentence comes from: a picture of the app, a place in the code or in the plan, or a guess
// that is called a guess. A sketch is never taken for the app.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ASSUMED, UNCHECKED } from './journeys.constants.mjs';

const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isReason = (text, start) => text.startsWith(start) && text.slice(start.length).trim() !== '';

export function checkFilePlace(place, root) {
  const [, file, line] = /^(.+):(\d+)$/.exec(place ?? '') ?? [];
  if (!file) return [`"${place}" is not a place in a file, which is written file:line`];
  const full = path.join(root, file);
  if (!existsSync(full)) return [`${file} does not exist`];
  return Number(line) <= readFileSync(full, 'utf8').split('\n').length ? [] : [`${file} has no line ${line}`];
}

function checkSeen(shot, { names, sketched }) {
  if (!names.has(shot)) return [`no picture is called "${shot}"`];
  return sketched.has(shot) ? [`"${shot}" is a sketch, so nobody saw it in the app: the proof is plan:<file>:<line>, code:<file>:<line> or assumed:<why>`] : [];
}

export function checkProof(proof, context) {
  if (!isText(proof)) return ['proof is missing: seen:<picture>, code:<file>:<line>, plan:<file>:<line>, assumed:<why> or unchecked:<why>'];
  if (proof.startsWith('seen:')) return checkSeen(proof.slice('seen:'.length), context);
  if (/^(code|plan):/.test(proof)) return checkFilePlace(proof.slice('code:'.length), context.root);
  return isReason(proof, UNCHECKED) || isReason(proof, ASSUMED) ? [] : [`proof "${proof}" is none of seen:, code:, plan:, assumed: and unchecked:`];
}

/** A sketched step says what it was drawn from; a step of the real app has nothing to say there. */
export function checkBasis(step, context) {
  const isSketch = context.sketched.has(step.shot);
  if (!isSketch) return step.basis === undefined ? [] : ['has a basis, but its picture is not a sketch'];
  if (!isText(step.basis)) return ['is a sketch and does not say where it comes from (basis): plan:<file>:<line>, code:<file>:<line> or assumed:<why>'];
  return /^(code|plan|assumed):/.test(step.basis) ? checkProof(step.basis, context) : [`basis "${step.basis}" is none of plan:, code: and assumed:`];
}

/** A journey that is only drawn is "planned", and one with a drawn step in it doesn't work yet. */
export function checkSketchState(journey, { sketched }) {
  const shown = journey.steps.filter((step) => step.shot);
  const drawn = shown.filter((step) => sketched.has(step.shot));
  if (journey.state === 'planned') {
    if (!drawn.length) return ['state is planned but no step is a sketch'];
    return drawn.length === shown.length ? [] : ['state is planned but some steps were seen in the app: the state is gap'];
  }
  if (!drawn.length) return [];
  if (drawn.length === shown.length) return [`every step is a sketch, so the state is planned, not ${journey.state}`];
  return journey.state === 'ok' ? ['state is ok but a step is only a sketch'] : [];
}
