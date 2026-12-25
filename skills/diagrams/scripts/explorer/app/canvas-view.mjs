import { drawLines } from './edge-layer.mjs';
import { FieldInfo } from './field-info.mjs';
import { buildScene, sceneBounds, visibleLines } from './scene.mjs';
import { cardsMarkup, framesMarkup } from './table-cards.mjs';

const MIN_ZOOM = 0.08;
const MAX_ZOOM = 2;
const FIT_MARGIN = 40;
const READABLE_ZOOM = 0.8;

const clampZoom = (zoom) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** The map in the middle: cards, area frames and lines inside one element that is moved and scaled. */
export class CanvasView {
  constructor(viewport, store, index) {
    this.viewport = viewport;
    this.store = store;
    this.index = index;
    this.world = viewport.querySelector('.world');
    this.frames = viewport.querySelector('.frames');
    this.lines = viewport.querySelector('.lines');
    this.cards = viewport.querySelector('.cards');
    this.view = store.view ?? { x: 0, y: 0, k: 1 };
    this.scene = buildScene(store, index);
    this.fieldInfo = new FieldInfo(viewport, index);
  }

  draw() {
    this.scene = buildScene(this.store, this.index);
    const focusedId = document.activeElement?.closest?.('.card')?.dataset.id;
    this.frames.innerHTML = framesMarkup(this.scene);
    this.cards.innerHTML = cardsMarkup(this.scene);
    drawLines(this.lines, visibleLines(this.scene), this.store.selected);
    if (focusedId) this.cards.querySelector(`[data-id="${CSS.escape(focusedId)}"] [data-pick]`)?.focus({ preventScroll: true });
    this.placeWorld();
  }

  /** Moves and scales the map; an open info box would no longer sit at its icon, so it closes. */
  placeWorld() {
    this.fieldInfo.close();
    const { x, y, k } = this.view;
    this.world.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    this.viewport.style.setProperty('--zoom', k);
  }

  setView(view) {
    this.view = view;
    this.store.view = view;
    this.placeWorld();
    this.onZoom?.(view.k);
  }

  panBy(dx, dy) {
    this.setView({ ...this.view, x: this.view.x + dx, y: this.view.y + dy });
  }

  /** Zooms while keeping the given screen point (default: the middle) where it is. */
  zoomBy(factor, point) {
    const { width, height } = this.viewport.getBoundingClientRect();
    const at = point ?? { x: width / 2, y: height / 2 };
    const k = clampZoom(this.view.k * factor);
    const ratio = k / this.view.k;
    this.setView({ k, x: at.x - (at.x - this.view.x) * ratio, y: at.y - (at.y - this.view.y) * ratio });
  }

  fit() {
    const { width, height } = this.viewport.getBoundingClientRect();
    const bounds = sceneBounds(this.scene);
    const k = clampZoom(Math.min(1, (width - 2 * FIT_MARGIN) / bounds.width, (height - 2 * FIT_MARGIN) / bounds.height));
    this.setView({ k, x: width / 2 - (bounds.x + bounds.width / 2) * k, y: height / 2 - (bounds.y + bounds.height / 2) * k });
    this.store.save();
  }

  /** Brings a table to the middle at a size you can read. */
  centreOn(id) {
    const box = this.scene.cards.get(id);
    if (!box) return;
    const { width, height } = this.viewport.getBoundingClientRect();
    const k = Math.max(this.view.k, READABLE_ZOOM);
    this.setView({ k, x: width / 2 - (box.x + box.width / 2) * k, y: height / 2 - (box.y + box.height / 2) * k });
    this.store.save();
  }
}
