import { escapeHtml } from './dom.mjs';

const END_WORDS = {
  cardinality_one: 'one',
  cardinality_exactly_one: 'exactly one',
  cardinality_zero_or_one: 'zero or one',
  cardinality_many: 'many',
  cardinality_one_or_many: 'one or many',
  cardinality_zero_or_many: 'zero or many',
};

/** How many of the other table one row can have, read from the line end at that table. */
function countWords(edge, other) {
  const head = edge.to === other && edge.from !== other ? edge.endHead : edge.startHead;
  return END_WORDS[head] ?? '';
}

function linkMarkup(link, text, isPicked) {
  const isInside = link.edge.isDashed && !link.edge.endHead?.startsWith('arrow');
  const kind = [isInside ? 'stored inside' : '',countWords(link.edge, link.other)].filter(Boolean).join(', ');
  return `<li><button type="button" class="link${isPicked ? ' picked' : ''}" data-follow="${escapeHtml(link.other)}"><span>${text}</span><small>${escapeHtml(kind)}</small></button></li>`;
}

const section = (title, items) => (items.length > 0 ? `<h3>${title} <small>${items.length}</small></h3><ul>${items.join('')}</ul>` : '');

/** The panel on the right: the picked table, where it points, what points at it, and what to do next. */
export class DetailsView {
  constructor(root, store, navigator) {
    this.root = root;
    this.store = store;
    this.navigator = navigator;
    root.addEventListener('click', (event) => this.click(event));
  }

  draw() {
    const node = this.navigator.index.nodes.get(this.store.selected);
    this.root.hidden = !node;
    if (!node) return;
    const { index } = this.navigator;
    const links = index.linksOf(node.id);
    const pickedEdges = new Set(this.store.pickedRow < 0 ? [] : index.edgesFromRow(node.id, this.store.pickedRow));
    const titleOf = (id) => escapeHtml(index.nodes.get(id).title);
    const pointsTo = links.pointsTo.map((link) => linkMarkup(link, `${escapeHtml(link.edge.label)} → <b>${titleOf(link.other)}</b>`, pickedEdges.has(link.edge)));
    const pointedAtBy = links.pointedAtBy.map((link) => linkMarkup(link, `<b>${titleOf(link.other)}</b>.${escapeHtml(link.edge.label)}`, false));
    const other = links.other.map((link) => linkMarkup(link, `${link.edge.from === node.id ? 'to' : 'from'} <b>${titleOf(link.other)}</b>${link.edge.label ? `: ${escapeHtml(link.edge.label)}` : ''}`, false));
    const { groups, kind, noun } = index.diagram;
    const area = groups.find((group) => group.id === node.group);
    const isFocused = Boolean(this.store.focus);
    const facts = [area?.label ?? '', node.rows.length > 0 ? `${node.rows.length} ${kind === 'erd' ? 'field' : 'line'}${node.rows.length === 1 ? '' : 's'}` : '', node.isDashed && kind === 'erd' ? 'stored inside another table' : ''].filter(Boolean);
    // A message keeps its turn, so a sequence diagram has no view of one participant alone
    const focus = kind === 'sequence' ? '' : `<button type="button" class="${isFocused ? '' : 'main'}" data-do="focus">${isFocused ? 'Back to the full map' : 'Only this and its links'}</button>`;
    this.root.innerHTML = `
      <header><div><h2>${escapeHtml(node.title)}</h2><p>${escapeHtml(facts.join(', '))}</p></div><button type="button" data-do="close" aria-label="Close">Close</button></header>
      ${node.about ? `<p class="about">${escapeHtml(node.about)}</p>` : ''}
      <div class="actions">${focus}${isFocused ? '' : `<button type="button" data-do="neighbours">Show linked ${noun.many}</button><button type="button" data-do="hide">Hide</button>`}</div>
      ${pickedEdges.size > 1 ? `<p class="hint">This field can point at ${pickedEdges.size} tables. Pick one below.</p>` : ''}
      ${section('Points to', pointsTo)}${section('Pointed at by', pointedAtBy)}${section(kind === 'erd' ? 'Other links' : 'Lines', other)}
      ${pointsTo.length + pointedAtBy.length + other.length === 0 ? `<p class="hint">No lines to or from this ${noun.one}.</p>` : ''}`;
  }

  click(event) {
    const target = event.target.closest('[data-follow]')?.dataset.follow;
    const id = this.store.selected;
    if (target) {
      this.navigator.follow(target, id);
      return;
    }
    const moves = {
      close: () => this.close(id),
      focus: () => this.navigator.toggleFocus(id),
      neighbours: () => this.navigator.showNeighbours(id),
      hide: () => this.navigator.toggleTable(id),
    };
    moves[event.target.closest('[data-do]')?.dataset.do]?.();
  }

  close(id) {
    if (this.store.focus) this.navigator.toggleFocus(id);
    this.navigator.clear();
  }
}
