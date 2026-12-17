// Reads every source file of one journeys page into memory, and says which are missing or broken.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

async function readJson(file, problems) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    problems.push(`${file}: ${error.code === 'ENOENT' ? 'is missing' : error.message}`);
    return undefined;
  }
}

async function namesIn(folder, ending) {
  try {
    const files = await readdir(folder);
    return files.filter((file) => file.endsWith(ending)).sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function readAll(folder, problems) {
  const files = await namesIn(folder, '.json');
  const entries = await Promise.all(files.map(async (file) => [file.slice(0, -'.json'.length), await readJson(path.join(folder, file), problems)]));
  return new Map(entries.filter(([, content]) => content));
}

/** The folder's sources: { overview, inventory, journeys, evidence, shots, problems }. */
export async function readSource(folder) {
  const problems = [];
  const source = path.join(folder, 'source');
  const [overview, inventory, journeys, evidence, shots] = await Promise.all([
    readJson(path.join(source, 'overview.json'), problems),
    readJson(path.join(source, 'inventory.json'), problems),
    readAll(path.join(source, 'journeys'), problems),
    readAll(path.join(source, 'evidence'), problems),
    namesIn(path.join(folder, 'shots'), '.jpg'),
  ]);
  return { overview, inventory, journeys, evidence, shots: new Set(shots), problems };
}
