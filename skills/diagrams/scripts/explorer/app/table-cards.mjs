import { visibleRows } from './card-metrics.mjs';
import { escapeHtml } from './dom.mjs';
import { ICONS } from './icons.constants.mjs';

function rowMarkup(row, node, scene) {
  const isLinked = scene.index.edgesFromRow(node.id, row.index).length > 0;
  const isPicked = scene.store.selected === node.id && scene.store.pickedRow === row.index;
  const name = escapeHtml(row.name);
  const field = isLinked ? `<button type="button" class="field" title="Follow ${name}">${name}</button>` : `<span class="field">${name}</span>`;
  const infoButton = row.info ? `<button type="button" class="info" data-info="${row.index}" aria-label="About ${name}">${ICONS.INFO}</button>` : '';
  const classes = `${row.key === 'PK' ? ' key' : ''}${isLinked ? ' linked' : ''}${isPicked ? ' picked' : ''}`;
  return `<div class="row${classes}"${isLinked ? ` data-row="${row.index}"` : ''}><i>${escapeHtml(row.key)}</i>${field}${infoButton}<em>${escapeHtml(row.type)}</em></div>`;
}

function stateClass(id, scene, near) {
  if (!scene.store.selected) return '';
  if (id === scene.store.selected) return ' picked';
  return near.has(id) ? ' near' : ' dim';
}

function cardMarkup(box, scene, near) {
  const { node } = box;
  const rows = visibleRows(node, scene.store.detail).map((row) => rowMarkup(row, node, scene)).join('');
  const place = `left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px;--head:${node.color}`;
  return `<article class="card${node.isDashed ? ' dashed' : ''}${stateClass(node.id, scene, near)}" data-id="${escapeHtml(node.id)}" style="${place}"><button type="button" class="card-title" data-pick>${escapeHtml(node.title)}</button>${rows ? `<div class="rows">${rows}</div>` : ''}</article>`;
}

const placeOf = (box) => `left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px;--head:${box.group.color}`;

export function framesMarkup(scene) {
  return [...scene.frames.values()]
    .map((frame) => `<section class="frame" style="${placeOf(frame)}"><div class="frame-edge" data-frame="${escapeHtml(frame.group.id)}"></div><button type="button" class="frame-title" data-area="${escapeHtml(frame.group.id)}" title="Collapse ${escapeHtml(frame.group.label)}">${escapeHtml(frame.group.label)} <small>${frame.count}</small></button></section>`)
    .join('');
}

export function cardsMarkup(scene) {
  const near = scene.store.selected ? scene.index.neighboursOf(scene.store.selected) : new Set();
  const chips = [...scene.chips.values()].map(
    (chip) => `<button type="button" class="chip" data-area="${escapeHtml(chip.group.id)}" style="${placeOf(chip)}" title="Expand ${escapeHtml(chip.group.label)}">${escapeHtml(chip.group.label)}<small>${chip.count} table${chip.count === 1 ? '' : 's'}, click to open</small></button>`,
  );
  return [...chips, ...[...scene.cards.values()].map((box) => cardMarkup(box, scene, near))].join('');
}
