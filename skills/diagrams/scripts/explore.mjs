#!/usr/bin/env node
/**
 * Turns a diagram spec (erd, class or flow) into an interactive page: index and search, areas to
 * collapse, fields to follow, a trail back and a focus view. One HTML file that opens with a double
 * click and holds its own code; the page's Export button saves it again as HTML, PDF, PNG or SVG.
 * usage: node explore.mjs <name.diagram.json> [output.html] [--serve [port]]
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { jsonForScript } from './explorer/app/dom.mjs';
import { DiagramSpecError } from './lib/diagram-spec-error.mjs';
import { explorerDataOf } from './lib/explorer-data.mjs';
import { MissingPackagesError } from './lib/missing-packages-error.mjs';
import { bundleModules } from './lib/module-bundle.mjs';
import { PageBundleError } from './lib/page-bundle-error.mjs';
import { pageLetters } from './lib/page-letters.mjs';
import { servePage } from './lib/static-server.mjs';

const USAGE = 'usage: node explore.mjs <name.diagram.json> [output.html] [--serve [port]]';
const EXPLORER_DIR = join(dirname(fileURLToPath(import.meta.url)), 'explorer');
const DEFAULT_PORT = 5199;
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => ESCAPES[char]);

function readArguments(argv) {
  const serveAt = argv.indexOf('--serve');
  const [specPath, pagePath] = serveAt < 0 ? argv : argv.slice(0, serveAt);
  const port = serveAt < 0 ? null : Number(argv[serveAt + 1] ?? DEFAULT_PORT);
  return { specPath, pagePath: pagePath ?? specPath?.replace(/(\.diagram)?\.json$/, '.html'), port };
}

async function pageFor(diagram) {
  const template = await readFile(join(EXPLORER_DIR, 'index.template.html'), 'utf8');
  const summary = `Interactive diagram "${diagram.title}" with ${diagram.nodes.length} boxes and ${diagram.edges.length} lines. Search the index, collapse areas, click a field to follow it to the table it points at, and step back along your path. Works like dbdiagram or Azimutt, drawn as a survey map.`;
  const { css: letters, problem } = await pageLetters();
  if (problem) console.log(`the page uses standard letters, since its own could not be downloaded: ${problem}`);
  const parts = {
    letters,
    title: escapeHtml(diagram.title),
    summary: escapeHtml(summary),
    legend: diagram.legend.filter((line) => !/^(Faint|Grey) lines/.test(line)).map((line) => `<li>${escapeHtml(line)}</li>`).join(''),
    diagram: jsonForScript(diagram),
    style: await readFile(join(EXPLORER_DIR, 'app', 'style.css'), 'utf8'),
    script: await bundleModules(join(EXPLORER_DIR, 'app'), 'main.mjs'),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name) => parts[name]);
}

async function writeExplorer(specPath, pagePath) {
  const diagram = explorerDataOf(JSON.parse(await readFile(specPath, 'utf8')));
  await writeFile(pagePath, await pageFor(diagram));
  console.log(`wrote ${pagePath}: ${diagram.nodes.length} boxes, ${diagram.edges.length} lines, ${diagram.groups.length} areas`);
}

const { specPath, pagePath, port } = readArguments(process.argv.slice(2));
if (!specPath) {
  console.error(USAGE);
  process.exit(2);
}
try {
  await writeExplorer(resolve(specPath), resolve(pagePath));
  if (port !== null) console.log(`open ${await servePage(resolve(pagePath), port)} (Ctrl+C stops it)`);
} catch (error) {
  if (!(error instanceof DiagramSpecError || error instanceof MissingPackagesError || error instanceof PageBundleError)) throw error;
  console.error(error.message);
  process.exit(1);
}
