import { pageCopy } from './page-copy.mjs';
import { pdfOf } from './pdf-file.mjs';
import { readLook } from './picture-look.mjs';
import { pictureOf } from './picture.mjs';
import { rasterOf } from './raster.mjs';

const LINK_LIFE_MS = 60_000;

/** Each format turns a picture into a file; the web page is made apart, since it isn't a picture. */
const PICTURE_FORMATS = {
  svg: async (picture) => new Blob([picture.markup], { type: 'image/svg+xml' }),
  png: async (picture) => (await rasterOf(picture, 'image/png')).blob,
  pdf: async (picture) => pdfOf(await rasterOf(picture, 'image/jpeg'), picture),
};

const fileNameOf = (title) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'diagram';

function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), LINK_LIFE_MS);
}

/** The Export button: the page itself as one file, or what the map shows now as a picture. */
export class ExportMenu {
  constructor(root, store, canvas) {
    this.root = root;
    this.store = store;
    this.canvas = canvas;
    this.state = root.querySelector('output');
    root.addEventListener('click', (event) => {
      const { format } = event.target.closest('[data-format]')?.dataset ?? {};
      if (format) this.save(format);
    });
    root.addEventListener('toggle', () => { this.state.textContent = ''; });
    addEventListener('pointerdown', (event) => {
      if (!root.contains(event.target)) this.close();
    });
  }

  get isOpen() {
    return this.root.open;
  }

  close() {
    this.root.open = false;
  }

  async save(format) {
    const { diagram } = this.canvas.index;
    const name = `${fileNameOf(diagram.title)}.${format}`;
    this.state.textContent = 'Making the file...';
    try {
      const { blob, note } = await this.fileFor(format, diagram);
      download(blob, name);
      this.state.textContent = `Saved ${name}. ${note}`;
    } catch (error) {
      this.state.textContent = `Could not make ${name}: ${error.message}`;
    }
  }

  async fileFor(format, diagram) {
    if (format === 'html') {
      return { blob: new Blob([pageCopy(diagram, this.store.layout())], { type: 'text/html' }), note: 'Hidden tables are still inside it.' };
    }
    const look = await readLook();
    const blob = await PICTURE_FORMATS[format](pictureOf(this.canvas.scene, look));
    return { blob, note: look.hasFonts ? '' : 'Its letters could not be loaded, so it uses standard ones.' };
  }
}
