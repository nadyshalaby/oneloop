#!/usr/bin/env node
/**
 * Turns a diagram spec (erd, class or flow) into an interactive page: index and search, areas to
 * collapse, fields to follow, a trail back and a focus view. Plain files, nothing to build.
 * usage: node explore.mjs <name.diagram.json> [output folder] [--serve [port]]
 */
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DiagramSpecError } from './lib/diagram-spec-error.mjs';
import { explorerDataOf } from './lib/explorer-data.mjs';
import { MissingPackagesError } from './lib/missing-packages-error.mjs';
import { serveFolder } from './lib/static-server.mjs';

const USAGE = 'usage: node explore.mjs <name.diagram.json> [output folder] [--serve [port]]';
const EXPLORER_DIR = join(dirname(fileURLToPath(import.meta.url)), 'explorer');
const DEFAULT_PORT = 5199;
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => ESCAPES[char]);
const jsonForScript = (diagram) => JSON.stringify(diagram).replaceAll('<', '\\u003c');

function readArguments(argv) {
  const serveAt = argv.indexOf('--serve');
  const [specPath, folder] = serveAt < 0 ? argv : argv.slice(0, serveAt);
  const port = serveAt < 0 ? null : Number(argv[serveAt + 1] ?? DEFAULT_PORT);
  return { specPath, folder: folder ?? specPath?.replace(/(\.diagram)?\.json$/, '-explorer'), port };
}

async function pageFor(diagram) {
  const template = await readFile(join(EXPLORER_DIR, 'index.template.html'), 'utf8');
  const summary = `Interactive diagram "${diagram.title}" with ${diagram.nodes.length} boxes and ${diagram.edges.length} lines. Search the index, collapse areas, click a field to follow it to the table it points at, and step back along your path. Works like dbdiagram or Azimutt, drawn as a survey map.`;
  const parts = {
    title: escapeHtml(diagram.title),
    summary: escapeHtml(summary),
    legend: diagram.legend.filter((line) => !/^(Faint|Grey) lines/.test(line)).map((line) => `<li>${escapeHtml(line)}</li>`).join(''),
    diagram: jsonForScript(diagram),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name) => parts[name]);
}

async function writeExplorer(specPath, folder) {
  const diagram = explorerDataOf(JSON.parse(await readFile(specPath, 'utf8')));
  await mkdir(join(folder, 'app'), { recursive: true });
  await writeFile(join(folder, 'index.html'), await pageFor(diagram));
  const files = await readdir(join(EXPLORER_DIR, 'app'));
  await Promise.all(files.map((file) => copyFile(join(EXPLORER_DIR, 'app', file), join(folder, 'app', file))));
  console.log(`wrote ${folder}/index.html: ${diagram.nodes.length} boxes, ${diagram.edges.length} lines, ${diagram.groups.length} areas`);
}

const { specPath, folder, port } = readArguments(process.argv.slice(2));
if (!specPath) {
  console.error(USAGE);
  process.exit(2);
}
try {
  await writeExplorer(resolve(specPath), resolve(folder));
  if (port !== null) console.log(`open ${await serveFolder(resolve(folder), port)} (Ctrl+C stops it)`);
} catch (error) {
  if (!(error instanceof DiagramSpecError || error instanceof MissingPackagesError)) throw error;
  console.error(error.message);
  process.exit(1);
}
