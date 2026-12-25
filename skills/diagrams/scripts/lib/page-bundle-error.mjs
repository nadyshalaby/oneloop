/** A page module uses an import or export the one-file builder can't join. */
export class PageBundleError extends Error {
  constructor(fileName, line) {
    super(`${fileName}: the one-file page can't join this line: ${line}`);
    this.name = 'PageBundleError';
  }
}
