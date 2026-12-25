import { escapeHtml } from './dom.mjs';

const GAP = 8;

const keyOf = (icon) => `${icon.closest('[data-id]').dataset.id}#${icon.dataset.info}`;

const listOf = (title, values) => (values.length > 0 ? `<h3>${title}</h3><ul>${values.map((value) => `<li>${escapeHtml(value)}</li>`).join('')}</ul>` : '');

/** A type made of quoted values only repeats the list under it, so it isn't shown twice. */
const typeLine = (type) => (type && !/['"]/.test(type) ? `<code>${escapeHtml(type)}</code>` : '');

function infoMarkup(node, row) {
  const { about, values, examples, type } = row.info;
  const valuesTitle = type.replace(/\s*\|\s*null$/, '').endsWith('[]') ? 'A list of these values' : 'Possible values';
  return `<h2>${escapeHtml(node.title)}.${escapeHtml(row.name)}</h2>${typeLine(type)}${about ? `<p>${escapeHtml(about)}</p>` : ''}${listOf(valuesTitle, values)}${listOf('Examples', examples)}`;
}

/** The small box an info icon opens: what the column means, its possible values and some examples. */
export class FieldInfo {
  constructor(viewport, index) {
    this.viewport = viewport;
    this.index = index;
    this.box = viewport.querySelector('.field-info');
    this.pinned = null;
    this.dismissed = null;
    viewport.addEventListener('pointerover', (event) => this.hover(event, true));
    viewport.addEventListener('pointerout', (event) => this.hover(event, false));
  }

  /** With a mouse the box follows the icon under it, until a click keeps one open. */
  hover(event, isOver) {
    const icon = event.target.closest('[data-info]');
    if (!icon || this.pinned || event.pointerType !== 'mouse') return;
    if (!isOver) {
      this.dismissed = null;
      this.close();
    } else if (this.dismissed !== keyOf(icon)) this.show(icon);
  }

  /** A click, a tap or Enter keeps the box open; the same icon again closes it until the mouse leaves. */
  toggle(icon) {
    const key = keyOf(icon);
    const isSame = this.pinned === key;
    this.close();
    this.dismissed = isSame ? key : null;
    if (isSame) return;
    this.show(icon);
    this.pinned = key;
  }

  show(icon) {
    const node = this.index.nodes.get(icon.closest('[data-id]').dataset.id);
    this.box.innerHTML = infoMarkup(node, node.rows[Number(icon.dataset.info)]);
    this.box.hidden = false;
    this.place(icon.getBoundingClientRect());
  }

  /** Right of the icon, or left when there is no room, and always inside the map. */
  place(icon) {
    const map = this.viewport.getBoundingClientRect();
    const { width, height } = this.box.getBoundingClientRect();
    const right = icon.right - map.left + GAP;
    const left = right + width > map.width ? icon.left - map.left - GAP - width : right;
    const top = icon.top - map.top - GAP;
    this.box.style.left = `${Math.max(GAP, Math.min(left, map.width - width - GAP))}px`;
    this.box.style.top = `${Math.max(GAP, Math.min(top, map.height - height - GAP))}px`;
  }

  close() {
    this.box.hidden = true;
    this.pinned = null;
  }
}
