import { escapeHtml } from './dom.mjs';
import { ICONS } from './icons.constants.mjs';

const MAX_HITS = 60;

function iconButton(action, picture, label) {
  return `<button type="button" class="tool" data-action="${action}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${picture}</button>`;
}

function tableMarkup(node, store) {
  const isHidden = store.hidden.has(node.id);
  const classes = `${isHidden ? ' off' : ''}${store.selected === node.id ? ' current' : ''}`;
  return `<li class="table${classes}" data-table="${escapeHtml(node.id)}"><button type="button" class="name" data-action="follow">${escapeHtml(node.title)}</button>${iconButton('toggle-table', isHidden ? ICONS.EYE_OFF : ICONS.EYE, `${isHidden ? 'Show' : 'Hide'} ${node.title}`)}</li>`;
}

/** The index on the left: every area and table, or the search hits while something is typed. */
export class SidebarView {
  constructor(root, store, navigator) {
    this.store = store;
    this.navigator = navigator;
    this.folded = new Set();
    this.search = root.querySelector('#search');
    this.list = root.querySelector('#index-list');
    this.count = root.querySelector('#index-count');
    this.search.value = store.query;
    this.search.addEventListener('input', () => store.update((state) => { state.query = this.search.value; }));
    this.search.addEventListener('keydown', (event) => this.searchKey(event));
    this.list.addEventListener('click', (event) => this.click(event));
  }

  searchKey(event) {
    if (event.key === 'Enter') this.list.querySelector('[data-hit]')?.click();
    if (event.key === 'Escape') this.clearSearch();
  }

  clearSearch() {
    this.search.value = '';
    this.store.update((state) => { state.query = ''; });
  }

  areaMarkup(group) {
    const { index } = this.navigator;
    const members = index.members.get(group.id);
    const isFolded = this.folded.has(group.id);
    const isCollapsed = this.store.collapsed.has(group.id);
    const isHidden = members.every((id) => this.store.hidden.has(id));
    const tables = isFolded ? '' : `<ul>${members.map((id) => tableMarkup(index.nodes.get(id), this.store)).join('')}</ul>`;
    const tools = `${iconButton('collapse', isCollapsed ? ICONS.EXPAND : ICONS.COLLAPSE, `${isCollapsed ? 'Expand' : 'Collapse'} ${group.label} on the map`)}${iconButton('toggle-area', isHidden ? ICONS.EYE_OFF : ICONS.EYE, `${isHidden ? 'Show' : 'Hide'} ${group.label}`)}`;
    return `<li class="area${isHidden ? ' off' : ''}" data-group="${escapeHtml(group.id)}"><div class="area-row"><button type="button" class="name" data-action="fold" aria-expanded="${!isFolded}">${isFolded ? ICONS.FOLDED : ICONS.UNFOLDED}<span class="swatch" style="background:${group.color}"></span>${escapeHtml(group.label)} <small>${members.length}</small></button>${tools}</div>${tables}</li>`;
  }

  hitsMarkup() {
    const hits = this.navigator.index.search(this.store.query, MAX_HITS);
    this.count.textContent = hits.length === MAX_HITS ? `First ${MAX_HITS} matches` : `${hits.length} match${hits.length === 1 ? '' : 'es'}`;
    if (hits.length === 0) return '<li class="empty">Nothing here has that name.</li>';
    return hits.map((hit) => `<li><button type="button" class="name" data-hit data-action="follow" data-table="${escapeHtml(hit.id)}">${escapeHtml(hit.text)}</button></li>`).join('');
  }

  draw() {
    const { diagram } = this.navigator.index;
    if (this.store.query.trim()) {
      this.list.innerHTML = this.hitsMarkup();
      return;
    }
    const loose = diagram.nodes.filter((node) => !node.group);
    const hiddenCount = this.store.hidden.size;
    this.count.textContent = `${this.navigator.index.countOf(diagram.nodes.length)},${diagram.edges.length} lines${hiddenCount > 0 ? `, ${hiddenCount} hidden` : ''}`;
    this.list.innerHTML = diagram.groups.map((group) => this.areaMarkup(group)).join('') + loose.map((node) => tableMarkup(node, this.store)).join('');
  }

  click(event) {
    const action = event.target.closest('[data-action]')?.dataset.action;
    const table = event.target.closest('[data-table]')?.dataset.table;
    const group = event.target.closest('[data-group]')?.dataset.group;
    const moves = {
      follow: () => this.navigator.follow(table),
      'toggle-table': () => this.navigator.toggleTable(table),
      'toggle-area': () => this.navigator.toggleArea(group),
      collapse: () => this.navigator.toggleCollapse(group),
      fold: () => this.toggleFold(group),
    };
    moves[action]?.();
  }

  toggleFold(group) {
    if (!this.folded.delete(group)) this.folded.add(group);
    this.draw();
  }

  /** Folds every area so the index is one short list, or opens them all again. */
  toggleFoldAll() {
    const { groups } = this.navigator.index.diagram;
    this.folded = this.folded.size === groups.length ? new Set() : new Set(groups.map((group) => group.id));
    this.draw();
  }
}
