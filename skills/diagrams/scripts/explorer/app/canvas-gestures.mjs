import { positionOf } from './scene.mjs';

const DRAG_THRESHOLD = 4;
const WHEEL_ZOOM_SPEED = 0.01;
/** Boxes that lie on the map but aren't part of it: they keep their own clicks and scrolling. */
const OWN_BOXES = '.legend, .field-info';

const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);
const middle = (first, second) => ({ x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 });

/** Mouse, touch and wheel on the map: drag the ground to pan, a card or area to move it, tap to open. */
export class CanvasGestures {
  constructor(canvas, store, navigator) {
    this.canvas = canvas;
    this.store = store;
    this.navigator = navigator;
    this.pointers = new Map();
    this.grab = null;
    const { viewport } = canvas;
    viewport.addEventListener('pointerdown', (event) => this.press(event));
    viewport.addEventListener('pointermove', (event) => this.move(event));
    viewport.addEventListener('pointerup', (event) => this.release(event));
    viewport.addEventListener('pointercancel', (event) => this.cancel(event));
    viewport.addEventListener('wheel', (event) => this.wheel(event), { passive: false });
    viewport.addEventListener('click', (event) => event.detail === 0 && !event.target.closest(OWN_BOXES) && this.tap(event.target));
  }

  pointOf(event) {
    const corner = this.canvas.viewport.getBoundingClientRect();
    return { x: event.clientX - corner.x, y: event.clientY - corner.y };
  }

  /** The tables a grab moves: one card, or every table of an area. */
  movedIds(target) {
    const card = target.closest('[data-id]');
    if (card) return [card.dataset.id];
    const areaId = target.closest('[data-area]')?.dataset.area ?? target.closest('[data-frame]')?.dataset.frame;
    return this.navigator.index.members.get(areaId) ?? [];
  }

  press(event) {
    if (event.button !== 0 || event.target.closest(OWN_BOXES)) return;
    const point = this.pointOf(event);
    this.pointers.set(event.pointerId, point);
    this.canvas.viewport.setPointerCapture(event.pointerId);
    const ids = this.movedIds(event.target);
    const starts = new Map(ids.map((id) => [id, positionOf(this.store, this.navigator.index.nodes.get(id))]));
    this.grab = { target: event.target, start: point, last: point, starts, isDragging: false };
  }

  move(event) {
    if (!this.pointers.has(event.pointerId) || !this.grab) return;
    const point = this.pointOf(event);
    if (this.pointers.size === 2) {
      this.pinch(event.pointerId, point);
      return;
    }
    this.pointers.set(event.pointerId, point);
    if (!this.grab.isDragging && distance(point, this.grab.start) < DRAG_THRESHOLD) return;
    this.grab.isDragging = true;
    this.canvas.viewport.classList.add('dragging');
    if (this.grab.starts.size > 0) this.dragTables(point);
    else this.canvas.panBy(point.x - this.grab.last.x, point.y - this.grab.last.y);
    this.grab.last = point;
  }

  dragTables(point) {
    const scale = this.canvas.view.k * this.canvas.scene.spread;
    const dx = (point.x - this.grab.start.x) / scale;
    const dy = (point.y - this.grab.start.y) / scale;
    const moved = Object.fromEntries([...this.grab.starts].map(([id, start]) => [id, { x: start.x + dx, y: start.y + dy }]));
    if (this.store.focus) this.store.focus.positions = { ...this.store.focus.positions, ...moved };
    else this.store.positions = { ...this.store.positions, ...moved };
    this.scheduleDraw();
  }

  /** At most one redraw per screen frame while dragging. */
  scheduleDraw() {
    if (this.pendingDraw) return;
    this.pendingDraw = requestAnimationFrame(() => {
      this.pendingDraw = 0;
      this.canvas.draw();
    });
  }

  pinch(pointerId, point) {
    const other = [...this.pointers].find(([id]) => id !== pointerId)[1];
    const before = this.pointers.get(pointerId);
    this.pointers.set(pointerId, point);
    this.grab.isDragging = true;
    const centre = middle(point, other);
    const previous = middle(before, other);
    this.canvas.panBy(centre.x - previous.x, centre.y - previous.y);
    this.canvas.zoomBy(distance(point, other) / Math.max(1, distance(before, other)), centre);
  }

  release(event) {
    const { grab } = this;
    this.cancel(event);
    if (!grab) return;
    if (grab.isDragging) this.store.save();
    else this.tap(grab.target);
  }

  cancel(event) {
    this.pointers.delete(event.pointerId);
    this.canvas.viewport.classList.remove('dragging');
    if (this.pointers.size === 0) this.grab = null;
  }

  tap(target) {
    const infoButton = target.closest('[data-info]');
    if (infoButton) {
      this.canvas.fieldInfo.toggle(infoButton);
      return;
    }
    this.canvas.fieldInfo.close();
    const card = target.closest('[data-id]');
    const row = target.closest('[data-row]');
    const area = target.closest('[data-area]');
    if (row) this.navigator.openRow(card.dataset.id, Number(row.dataset.row));
    else if (card) this.navigator.pick(card.dataset.id);
    else if (area) this.navigator.toggleCollapse(area.dataset.area);
    else this.navigator.clear();
  }

  /** Two fingers or the wheel pan; pinch, Ctrl or Cmd + wheel zoom at the pointer. */
  wheel(event) {
    if (event.target.closest('.field-info') && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) this.canvas.zoomBy(Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED), this.pointOf(event));
    else this.canvas.panBy(-event.deltaX, -event.deltaY);
    this.store.save();
  }
}
