import { createRequire } from 'node:module';
import { join } from 'node:path';

import { MissingPackagesError } from './missing-packages-error.mjs';
import { RUNTIME_FOLDER } from './runtime.constants.mjs';

/** A package from the runtime folder, or a MissingPackagesError that says how to install it. */
export function loadPackage(name) {
  try {
    return createRequire(join(RUNTIME_FOLDER, 'package.json'))(name);
  } catch (cause) {
    if (cause.code !== 'MODULE_NOT_FOUND') throw cause;
    throw new MissingPackagesError(name, RUNTIME_FOLDER, { cause });
  }
}
