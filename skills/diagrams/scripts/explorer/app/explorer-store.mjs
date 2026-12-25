const SAVED_KEYS = ['positions', 'hidden', 'collapsed', 'detail', 'view'];

function readSaved(storageKey) {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '{}');
  } catch (error) {
    return { readError: String(error) };
  }
}

/**
 * Everything the page can change, in one place: moved tables, hidden tables, collapsed areas, detail
 * level, the view, the picked table and the trail. Layout choices are kept in this browser only.
 */
export class ExplorerStore {
  constructor(storageKey, restored, startLayout = {}) {
    const saved = readSaved(storageKey);
    this.startLayout = startLayout;
    this.storageKey = storageKey;
    this.listeners = [];
    this.arrange({ ...startLayout, ...saved });
    this.view = saved.view ?? null;
    this.selected = restored.selected ?? null;
    this.pickedRow = -1;
    this.focus = null;
    this.trail = restored.trail ?? { ids: [], at: -1 };
    this.query = restored.query ?? '';
  }

  subscribe(listener) {
    this.listeners.push(listener);
  }

  /** Applies a change, saves the layout part and tells every view. */
  update(change) {
    change(this);
    this.save();
    for (const listener of this.listeners) listener(this);
  }

  /** Where tables sit, what is hidden or closed, and how much each table shows. */
  layout() {
    return { positions: this.positions, hidden: [...this.hidden], collapsed: [...this.collapsed], detail: this.detail };
  }

  arrange({ positions = {}, hidden = [], collapsed = [], detail = 'all' }) {
    this.positions = { ...positions };
    this.hidden = new Set(hidden);
    this.collapsed = new Set(collapsed);
    this.detail = detail;
  }

  save() {
    const saved = { ...this.layout(), view: this.view };
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(Object.fromEntries(SAVED_KEYS.map((key) => [key, saved[key]]))));
    } catch (error) {
      this.saveError = String(error);
    }
  }

  snapshot() {
    return { selected: this.selected, trail: this.trail, query: this.query };
  }

  /** Forgets every layout choice and goes back to how the page came. */
  reset() {
    this.update((store) => {
      store.arrange(store.startLayout);
      store.view = null;
      store.focus = null;
    });
  }

  pushTrail(id) {
    const kept = this.trail.ids.slice(0, this.trail.at + 1);
    if (kept.at(-1) === id) return;
    this.trail = { ids: [...kept, id], at: kept.length };
  }
}
