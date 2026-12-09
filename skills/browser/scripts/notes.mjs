// What the browser learned about each site, kept for the next job: one owner-only file per site
// beside the profile, one dated line per note, never a secret.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { browserPaths } from './browser-paths.mjs';
import { siteOf } from './pacing.mjs';
import { redact } from './redact.mjs';

const NOTE_MAX_CHARS = 300;
const NOTES_KEPT = 60; // the newest; an older note is dropped first
const SITE_NAME = /^(?:[a-z0-9-]+\.)+[a-z0-9-]+$|^localhost$/; // labels joined by dots: no slash, no empty label
const OWNER_ONLY_FILE = 0o600;
const OWNER_ONLY_FOLDER = 0o700;

const fileOf = (site) => path.join(browserPaths().notes, `${site}.md`);

// A site from a URL or a bare host ("www." dropped); anything else is refused.
export function siteNamed(ref) {
  const site = ref.includes('://') ? siteOf(ref) : ref.toLowerCase().replace(/^www\./, '');
  if (!site || !SITE_NAME.test(site)) throw new Error(`"${ref}" is not a site: give its host (example.com) or a URL`);
  return site;
}

// The site's notes, oldest first; none when it has no file yet.
export async function readNotes(site) {
  const text = await readFile(fileOf(site), 'utf8').catch((err) => {
    if (err.code === 'ENOENT') return '';
    throw err;
  });
  return text.split('\n').filter((line) => line.startsWith('- '));
}

// Adds one finding as a dated line; a note shaped like a secret is refused, never stored masked.
export async function addNote(site, text) {
  const note = text.replace(/\s+/g, ' ').trim();
  if (!note) throw new Error('the note is empty');
  if (note.length > NOTE_MAX_CHARS) throw new Error(`a note is ${NOTE_MAX_CHARS} characters at most: keep it to one finding`);
  if (redact(note) !== note) throw new Error('the note looks like it holds a secret (a key, a password, a card number): notes never keep one');
  const notes = await readNotes(site);
  if (notes.some((line) => line.endsWith(`: ${note}`))) return `already noted for ${site}`;
  const kept = [...notes, `- ${new Date().toISOString().slice(0, 10)}: ${note}`].slice(-NOTES_KEPT);
  await mkdir(browserPaths().notes, { recursive: true, mode: OWNER_ONLY_FOLDER });
  await writeFile(fileOf(site), `${kept.join('\n')}\n`, { mode: OWNER_ONLY_FILE });
  return `noted for ${site} (${kept.length} note(s))`;
}

// Every site with notes, and how many each has.
export async function notedSites() {
  const files = await readdir(browserPaths().notes).catch((err) => {
    if (err.code === 'ENOENT') return [];
    throw err;
  });
  const sites = files.filter((file) => file.endsWith('.md')).map((file) => file.slice(0, -'.md'.length));
  return Promise.all(sites.map(async (site) => ({ site, count: (await readNotes(site)).length })));
}
