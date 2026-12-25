#!/usr/bin/env node
/**
 * Reads TypeScript model types and writes an ERD diagram spec for render.mjs.
 * usage: node ts-erd.mjs <folder or .ts files...> [--hints hints.json] [--out name.diagram.json]
 * A folder means every .ts file in it (not .d.ts, tests or specs). Hints:
 * { "title", "direction", "exclude": [types], "include": [types without an id that are tables],
 *   "embed": [types with an id that live inside another], "hubs": [tables almost everything points
 *   at; their lines are drawn faint], "aliases": { "source": "SourceFile" }, "polymorphic":
 *   { "Comment.subjectId": { "Order": "Order", "Product": "Product" } } (one id, several possible
 *   tables), "relations": [extra spec edges], "layout": "areas" | "layered" }
 */
import { readdirSync, statSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { modelToErd } from './lib/erd-from-model.mjs';
import { MissingPackagesError } from './lib/missing-packages-error.mjs';
import { loadTypescript, readModelTypes } from './lib/ts-model-reader.mjs';

const USAGE = 'usage: node ts-erd.mjs <folder or .ts files...> [--hints hints.json] [--out name.diagram.json]';
const MODEL_FILE = /\.tsx?$/;
const SKIPPED_FILE = /\.(d|test|spec)\.tsx?$/;

function parseArguments(args) {
  const options = { inputs: [], hintsPath: null, outPath: null };
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--hints') options.hintsPath = args[(index += 1)];
    else if (args[index] === '--out') options.outPath = args[(index += 1)];
    else options.inputs.push(resolve(args[index]));
  }
  return options;
}

function modelFiles(inputs) {
  return inputs.flatMap((input) => {
    if (!statSync(input).isDirectory()) return [input];
    return readdirSync(input)
      .filter((name) => MODEL_FILE.test(name) && !SKIPPED_FILE.test(name))
      .sort()
      .map((name) => join(input, name));
  });
}

async function main(options) {
  const files = modelFiles(options.inputs);
  const hints = options.hintsPath ? JSON.parse(await readFile(options.hintsPath, 'utf8')) : {};
  const ts = loadTypescript(dirname(files[0]));
  const { spec, unresolved } = modelToErd(readModelTypes(ts, files), hints);
  const text = `${JSON.stringify(spec, null, 2)}\n`;
  if (options.outPath) await writeFile(options.outPath, text);
  else process.stdout.write(text);
  const where = options.outPath ? `wrote ${options.outPath}: ` : '';
  console.error(`${where}${spec.nodes.length} tables from ${files.length} files (TypeScript ${ts.version}), ${spec.edges.length} lines`);
  if (unresolved.length > 0) console.error(`no table found for ${unresolved.length} id field(s), add "aliases", "polymorphic" or "relations" hints: ${unresolved.join(', ')}`);
}

const options = parseArguments(process.argv.slice(2));
if (options.inputs.length === 0) {
  console.error(USAGE);
  process.exit(2);
}
try {
  await main(options);
} catch (error) {
  if (!(error instanceof MissingPackagesError)) throw error;
  console.error(error.message);
  process.exit(1);
}
