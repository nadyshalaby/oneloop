import { escapeHtml } from './dom.mjs';

const SHOWN_STEPS = 12;

/** The path you followed: every step is a button, and back / forward walk along it. */
export class TrailView {
  constructor(root, store, navigator) {
    this.root = root;
    this.store = store;
    this.navigator = navigator;
    root.addEventListener('click', (event) => {
      const step = event.target.closest('[data-step]')?.dataset.step;
      if (step !== undefined) navigator.jumpTo(Number(step));
    });
  }

  draw() {
    const { ids, at } = this.store.trail;
    const first = Math.max(0, Math.min(at - SHOWN_STEPS + 3, ids.length - SHOWN_STEPS));
    const steps = ids.slice(first, first + SHOWN_STEPS).map((id, offset) => {
      const position = first + offset;
      const title = this.navigator.index.nodes.get(id)?.title ?? id;
      return `<li><button type="button" class="step" data-step="${position}"${position === at ? ' aria-current="step"' : ''}>${escapeHtml(title)}</button></li>`;
    });
    const walk = (position, label) => `<button type="button" class="walk" data-step="${position}"${ids[position] ? '' : ' disabled'}>${label}</button>`;
    const { kind, noun } = this.navigator.index.diagram;
    const hint = `Pick a ${noun.one}${kind === 'erd' ? ', then click a field to follow it' : ' to see its lines'}. Your path shows here.`;
    const path = steps.length > 0 ? `<ol>${steps.join('')}</ol>` : `<p>${hint}</p>`;
    this.root.innerHTML = `${walk(at - 1, 'Back')}${walk(at + 1, 'Forward')}${path}`;
    this.root.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
