import { CanvasGestures } from './canvas-gestures.mjs';
import { CanvasView } from './canvas-view.mjs';
import { DetailsView } from './details-view.mjs';
import { ExportMenu } from './export-menu.mjs';
import { ExplorerStore } from './explorer-store.mjs';
import { GraphIndex } from './graph-index.mjs';
import { Navigator } from './navigator.mjs';
import { SidebarView } from './sidebar-view.mjs';
import { TrailView } from './trail-view.mjs';

const HASH_PREFIX = '#t-';
const LINKABLE_ID = /^[A-Za-z0-9-]+$/;
const ZOOM_STEP = 1.25;

const byId = (id) => document.getElementById(id);
const tableInHash = () => (location.hash.startsWith(HASH_PREFIX) ? location.hash.slice(HASH_PREFIX.length) : '');

function wireToolbar(parts) {
  const { navigator, canvas, sidebar } = parts;
  const presses = {
    'zoom-in': () => canvas.zoomBy(ZOOM_STEP),
    'zoom-out': () => canvas.zoomBy(1 / ZOOM_STEP),
    fit: () => canvas.fit(),
    'collapse-all': () => navigator.collapseAll(),
    'show-all': () => navigator.showAll(),
    reset: () => navigator.reset(),
    'fold-all': () => sidebar.toggleFoldAll(),
    'index-toggle': () => document.body.classList.toggle('index-open'),
  };
  for (const [id, press] of Object.entries(presses)) byId(id).addEventListener('click', press);
  byId('detail').addEventListener('click', (event) => {
    const { detail } = event.target.closest('[data-detail]')?.dataset ?? {};
    if (detail) navigator.setDetail(detail);
  });
}

/** Takes away the buttons this diagram has no use for: no areas to close, or no fields to show less of. */
function fitToolbar({ groups, nodes }) {
  byId('detail').hidden = nodes.every((node) => node.rows.length === 0);
  byId('detail').querySelector('[data-detail="keys"]').hidden = !nodes.some((node) => node.rows.some((row) => row.key));
  byId('collapse-all').hidden = groups.length === 0;
  byId('fold-all').hidden = groups.length === 0;
}

function wireKeys({ navigator, canvas, sidebar, exportMenu }) {
  const letGo = () => {
    if (exportMenu.isOpen) exportMenu.close();
    else if (canvas.fieldInfo.pinned) canvas.fieldInfo.close();
    else navigator.clear();
  };
  const presses = {
    '/': () => sidebar.search.focus(),
    Escape: letGo,
    '+': () => canvas.zoomBy(ZOOM_STEP),
    '=': () => canvas.zoomBy(ZOOM_STEP),
    '-': () => canvas.zoomBy(1 / ZOOM_STEP),
    0: () => canvas.fit(),
    '[': () => navigator.jumpTo(navigator.store.trail.at - 1),
    ']': () => navigator.jumpTo(navigator.store.trail.at + 1),
  };
  addEventListener('keydown', (event) => {
    if (event.target.closest('input') || event.ctrlKey || event.metaKey || !presses[event.key]) return;
    event.preventDefault();
    presses[event.key]();
  });
}

function wireHash({ store, navigator }) {
  store.subscribe(() => {
    if (store.selected && LINKABLE_ID.test(store.selected) && tableInHash() !== store.selected) location.hash = HASH_PREFIX + store.selected;
  });
  addEventListener('hashchange', () => navigator.visit(tableInHash()));
}

function start(restored) {
  const diagram = JSON.parse(byId('diagram').textContent);
  const index = new GraphIndex(diagram);
  const store = new ExplorerStore(`erd-explorer:${diagram.title}`, restored ?? {}, diagram.layout);
  const canvas = new CanvasView(byId('map'), store, index);
  const navigator = new Navigator(store, index, canvas);
  const sidebar = new SidebarView(document, store, navigator);
  const views = [canvas, sidebar, new DetailsView(byId('details'), store, navigator), new TrailView(byId('trail'), store, navigator)];
  const parts = { store, navigator, canvas, sidebar, gestures: new CanvasGestures(canvas, store, navigator), exportMenu: new ExportMenu(byId('export'), store, canvas) };
  canvas.onZoom = (zoom) => { byId('zoom-level').textContent = `${Math.round(zoom * 100)}%`; };
  store.subscribe(() => {
    for (const view of views) view.draw();
    for (const button of byId('detail').children) button.setAttribute('aria-pressed', String(button.dataset.detail === store.detail));
  });
  fitToolbar(diagram);
  wireToolbar(parts);
  wireKeys(parts);
  store.update(() => {});
  if (store.view) canvas.setView(store.view);
  else canvas.fit();
  if (tableInHash()) navigator.follow(tableInHash());
  wireHash(parts);
  self.claude?.hot?.snapshot(() => store.snapshot());
}

const hot = self.claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data);
