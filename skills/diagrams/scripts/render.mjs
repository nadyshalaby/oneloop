#!/usr/bin/env node
/**
 * Draws a diagram spec (JSON) as a laid-out Excalidraw file.
 * usage: node render.mjs <name.diagram.json> [out.excalidraw]
 * The spec format is in ../references/spec-format.md.
 */
import { readFile, writeFile } from 'node:fs/promises';

import { DiagramSpecError } from './lib/diagram-spec-error.mjs';
import { normalizeSpec } from './lib/diagram-spec.mjs';
import { buildGraphScene } from './lib/graph-diagram.mjs';
import { MissingPackagesError } from './lib/missing-packages-error.mjs';
import { boundsOfElements } from './lib/scene-captions.mjs';
import { buildSequenceScene } from './lib/sequence-diagram.mjs';

const USAGE = 'usage: node render.mjs <name.diagram.json> [out.excalidraw]';

function outputPathFor(specPath) {
  return `${specPath.replace(/(\.diagram)?\.json$/, '')}.excalidraw`;
}

function describe(diagram, elements) {
  const bounds = boundsOfElements(elements);
  const boxes = diagram.kind === 'sequence' ? diagram.participants.length : diagram.nodes.length;
  const lines = diagram.kind === 'sequence' ? diagram.messages.length : diagram.edges.length;
  return `${boxes} boxes, ${lines} lines, ${Math.round(bounds.maxX - bounds.minX)} x ${Math.round(bounds.maxY - bounds.minY)} px`;
}

async function render(specPath, outPath) {
  const diagram = normalizeSpec(JSON.parse(await readFile(specPath, 'utf8')));
  const elements = diagram.kind === 'sequence' ? buildSequenceScene(diagram) : buildGraphScene(diagram);
  const scene = {
    type: 'excalidraw',
    version: 2,
    source: 'https://excalidraw.com',
    elements,
    appState: { viewBackgroundColor: '#ffffff', gridSize: 20 },
    files: {},
  };
  await writeFile(outPath, `${JSON.stringify(scene, null, 2)}\n`);
  console.log(`wrote ${outPath}: ${describe(diagram, elements)}`);
}

const [specPath, outArg] = process.argv.slice(2);
if (!specPath) {
  console.error(USAGE);
  process.exit(2);
}
try {
  await render(specPath, outArg ?? outputPathFor(specPath));
} catch (error) {
  if (!(error instanceof DiagramSpecError || error instanceof MissingPackagesError)) throw error;
  console.error(error.message);
  process.exit(1);
}
