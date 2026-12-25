#!/usr/bin/env node
/**
 * Prints what an Excalidraw file shows as plain text (areas, boxes with their text, lines between
 * them), so a diagram can be read without loading its JSON, which is mostly layout noise.
 * usage: node summarize.mjs <name.excalidraw> [--full]   (--full prints every row of every box)
 */
import { readFile } from 'node:fs/promises';

const SHAPES = new Set(['rectangle', 'ellipse', 'diamond']);
const SHORT_ROWS = 4;

function textsOwnedBy(elements) {
  const byContainer = new Map();
  const byGroup = new Map();
  for (const element of elements.filter((candidate) => candidate.type === 'text')) {
    if (element.containerId) byContainer.set(element.containerId, element.text);
    for (const groupId of element.groupIds) byGroup.set(groupId, [...(byGroup.get(groupId) ?? []), element.text]);
  }
  return { byContainer, byGroup };
}

/** A box's words: its own label, or the texts grouped with it (title first, then rows). */
function boxWords(shape, owned) {
  if (owned.byContainer.has(shape.id)) return owned.byContainer.get(shape.id).split('\n');
  const [groupId] = shape.groupIds;
  return groupId ? (owned.byGroup.get(groupId) ?? []).flatMap((text) => text.split('\n')) : [];
}

function describeBoxes(elements, owned, isFull) {
  const frames = new Map(elements.filter((element) => element.type === 'frame').map((frame) => [frame.id, frame.name]));
  const seenGroups = new Set();
  const titles = new Map();
  const lines = [];
  for (const shape of elements.filter((element) => SHAPES.has(element.type))) {
    const [groupId] = shape.groupIds;
    if (groupId && seenGroups.has(groupId)) continue;
    if (groupId) seenGroups.add(groupId);
    const [title = '(no text)', ...rows] = boxWords(shape, owned);
    titles.set(shape.id, title);
    const area = shape.frameId ? `[${frames.get(shape.frameId)}] ` : '';
    const shown = isFull ? rows : rows.slice(0, SHORT_ROWS);
    const more = rows.length > shown.length ? `; +${rows.length - shown.length} more` : '';
    lines.push(`- ${area}${title}${shown.length > 0 ? `: ${shown.map((row) => row.trim()).join('; ')}${more}` : ''}`);
  }
  return { lines, titles };
}

function describeArrows(elements, owned, titles) {
  return elements
    .filter((element) => element.type === 'arrow')
    .map((arrow) => {
      const from = titles.get(arrow.startBinding?.elementId) ?? '(loose)';
      const to = titles.get(arrow.endBinding?.elementId) ?? '(loose)';
      const label = owned.byContainer.get(arrow.id);
      const ends = `[${arrow.startArrowhead ?? '-'} .. ${arrow.endArrowhead ?? '-'}]`;
      return `- ${from} -> ${to}${label ? ` "${label}"` : ''} ${ends}`;
    });
}

async function summarize(filePath, isFull) {
  const scene = JSON.parse(await readFile(filePath, 'utf8'));
  const elements = (scene.elements ?? []).filter((element) => !element.isDeleted);
  const owned = textsOwnedBy(elements);
  const boxes = describeBoxes(elements, owned, isFull);
  const arrows = describeArrows(elements, owned, boxes.titles);
  const loose = elements.filter((element) => element.type === 'text' && !element.containerId && element.groupIds.length === 0).map((text) => `- ${text.text.replace(/\n/g, ' / ')}`);
  console.log(`${filePath}: ${elements.length} elements, ${boxes.lines.length} boxes, ${arrows.length} arrows`);
  console.log(['Free text:', ...loose, 'Boxes:', ...boxes.lines, 'Lines:', ...arrows].join('\n'));
}

const [filePath, flag] = process.argv.slice(2);
if (!filePath) {
  console.error('usage: node summarize.mjs <name.excalidraw> [--full]');
  process.exit(2);
}
await summarize(filePath, flag === '--full');
