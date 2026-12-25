import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { PageBundleError } from './page-bundle-error.mjs';

const IMPORT_LINE = /^import \{ ([\w, ]+) \} from '\.\/([\w.-]+)';$/gm;
const EXPORT_WORD = /^export (?=(?:async function|function|class|const) (\w+))/gm;
const LEFTOVER = /^(?:import|export)\b.*$/m;

const scopeNameOf = (fileName) => `module_${fileName.replace(/\W/g, '_')}`;

function wrapModule(fileName, source) {
  const exported = [...source.matchAll(EXPORT_WORD)].map((match) => match[1]);
  const body = source
    .replace(IMPORT_LINE, (_line, names, target) => `const { ${names} } = ${scopeNameOf(target)};`)
    .replace(EXPORT_WORD, '');
  const [leftover] = body.match(LEFTOVER) ?? [];
  if (leftover) throw new PageBundleError(fileName, leftover);
  return `const ${scopeNameOf(fileName)} = (() => {\n${body.trim()}\nreturn { ${exported.join(', ')} };\n})();`;
}

/**
 * Joins a page's modules into one script, each in its own function, so names never clash. Browsers
 * refuse module files on a page opened by a double click; one inline script works everywhere.
 */
export async function bundleModules(folder, entry) {
  const wrapped = new Map();
  const visit = async (fileName) => {
    if (wrapped.has(fileName)) return;
    const source = await readFile(join(folder, fileName), 'utf8');
    for (const [, , target] of source.matchAll(IMPORT_LINE)) await visit(target);
    wrapped.set(fileName, wrapModule(fileName, source));
  };
  await visit(entry);
  return [...wrapped.values()].join('\n\n').replaceAll('</script', '<\\/script');
}
