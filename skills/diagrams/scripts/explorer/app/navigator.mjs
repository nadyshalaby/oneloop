import { focusPositions } from './focus-layout.mjs';

function toggled(set, key) {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

const without = (set, keys) => new Set([...set].filter((key) => !keys.has(key)));

/** Every move a person can make: pick, follow, go back, focus, hide, collapse. */
export class Navigator {
  constructor(store, index, canvas) {
    this.store = store;
    this.index = index;
    this.canvas = canvas;
  }

  /** Makes tables visible again: not hidden, and their areas opened. */
  reveal(ids) {
    const groups = new Set([...ids].map((id) => this.index.nodes.get(id)?.group));
    this.store.hidden = without(this.store.hidden, new Set(ids));
    this.store.collapsed = without(this.store.collapsed, groups);
  }

  select(id) {
    this.store.selected = id;
    this.store.pickedRow = -1;
    if (this.store.focus) this.store.focus = { id, positions: focusPositions(this.index, id, this.store.detail) };
    else this.reveal([id]);
  }

  showSelected() {
    if (this.store.focus) this.canvas.fit();
    else this.canvas.centreOn(this.store.selected);
  }

  /** Opens a table without moving the view (a click on a card that is already in sight). */
  pick(id) {
    this.store.update((store) => {
      store.pushTrail(id);
      if (store.focus && store.focus.id !== id) this.select(id);
      store.selected = id;
      store.pickedRow = -1;
    });
    if (this.store.focus) this.canvas.fit();
  }

  /** Goes to a table and adds it to the trail; `from` is the table the relation was followed from. */
  follow(id, from) {
    if (!this.index.nodes.has(id)) return;
    this.store.update((store) => {
      if (from) store.pushTrail(from);
      store.pushTrail(id);
      this.select(id);
    });
    this.showSelected();
  }

  /** A click on a field: one target is followed, several are listed in the side panel to choose from. */
  openRow(id, rowIndex) {
    const edges = this.index.edgesFromRow(id, rowIndex);
    if (edges.length === 1) {
      this.follow(this.index.otherEnd(edges[0], id), id);
      return;
    }
    this.pick(id);
    this.store.update((store) => {
      store.pickedRow = rowIndex;
    });
  }

  jumpTo(position) {
    const id = this.store.trail.ids[position];
    if (!id) return;
    this.store.update((store) => {
      store.trail = { ids: store.trail.ids, at: position };
      this.select(id);
    });
    this.showSelected();
  }

  /** For the browser's own back button: a step back on the trail when it matches, else a normal follow. */
  visit(id) {
    if (id === this.store.selected) return;
    const { ids, at } = this.store.trail;
    if (ids[at - 1] === id) this.jumpTo(at - 1);
    else this.follow(id);
  }

  clear() {
    if (!this.store.selected || this.store.focus) return;
    this.store.update((store) => {
      store.selected = null;
      store.pickedRow = -1;
    });
  }

  toggleFocus(id) {
    this.store.update((store) => {
      store.focus = store.focus ? null : { id, positions: focusPositions(this.index, id, store.detail) };
      if (!store.focus) this.reveal([id]);
    });
    this.showSelected();
  }

  showNeighbours(id) {
    this.store.update(() => this.reveal([id, ...this.index.neighboursOf(id)]));
  }

  toggleTable(id) {
    this.store.update((store) => {
      store.hidden = toggled(store.hidden, id);
      if (store.hidden.has(id) && store.selected === id) store.selected = null;
    });
  }

  toggleArea(groupId) {
    const members = this.index.members.get(groupId);
    this.store.update((store) => {
      const isAllHidden = members.every((id) => store.hidden.has(id));
      store.hidden = isAllHidden ? without(store.hidden, new Set(members)) : new Set([...store.hidden, ...members]);
    });
  }

  toggleCollapse(groupId) {
    this.store.update((store) => {
      store.collapsed = toggled(store.collapsed, groupId);
    });
  }

  collapseAll() {
    this.store.update((store) => {
      store.focus = null;
      store.selected = null;
      store.collapsed = new Set(this.index.diagram.groups.map((group) => group.id));
    });
    this.canvas.fit();
  }

  showAll() {
    this.store.update((store) => {
      store.focus = null;
      store.hidden = new Set();
      store.collapsed = new Set();
    });
    this.canvas.fit();
  }

  setDetail(detail) {
    this.store.update((store) => {
      store.detail = detail;
      if (store.focus) store.focus = { id: store.focus.id, positions: focusPositions(this.index, store.focus.id, detail) };
    });
    if (this.store.focus) this.canvas.fit();
  }

  reset() {
    this.store.reset();
    this.canvas.fit();
  }
}
