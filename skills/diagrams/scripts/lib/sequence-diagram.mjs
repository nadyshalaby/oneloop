import { FONT_FAMILY, FONT_SIZE, MIN_BOX_WIDTH, MUTED_INK, NAMED_COLORS, PADDING } from './excalidraw.constants.mjs';
import { boundsOfElements, captionElements } from './scene-captions.mjs';
import { arrowElement, lineElement, linkBoundElements, shapeElement, textElement } from './scene-elements.mjs';
import { measureLines } from './text-measure.mjs';

const SELF_LOOP_WIDTH = 50;
const SELF_LOOP_HEIGHT = 28;
const MESSAGE_GAP = 34;

function fontsOf(diagram) {
  const family = diagram.isHandDrawn ? FONT_FAMILY.HAND : FONT_FAMILY.SANS;
  return { head: { family, size: FONT_SIZE.HEADER }, label: { family, size: FONT_SIZE.LABEL } };
}

/** Participant boxes in one row, centred on evenly spaced columns wide enough for every label. */
function participantColumns(diagram, fonts) {
  const boxes = diagram.participants.map((participant) => measureLines([participant.title ?? participant.id], fonts.head));
  const labels = diagram.messages.map((message) => measureLines([message.label ?? ''], fonts.label).width);
  const boxWidth = Math.max(MIN_BOX_WIDTH, ...boxes.map((box) => box.width + 2 * PADDING));
  const spacing = Math.max(boxWidth + 60, ...labels.map((width) => width + 60));
  const boxHeight = Math.max(...boxes.map((box) => box.height)) + 2 * PADDING;
  return diagram.participants.map((participant, index) => ({ participant, centre: index * spacing + boxWidth / 2, boxWidth, boxHeight }));
}

function participantElements(column, fonts) {
  const { participant, centre, boxWidth, boxHeight } = column;
  const title = participant.title ?? participant.id;
  const size = measureLines([title], fonts.head);
  const box = shapeElement('rectangle', { id: participant.id, x: centre - boxWidth / 2, y: 0, width: boxWidth, height: boxHeight, fill: NAMED_COLORS.blue, roundness: { type: 3 } });
  const text = textElement({ id: `${participant.id}-label`, x: centre - size.width / 2, y: (boxHeight - size.height) / 2, ...size, text: title, font: fonts.head, align: 'center', valign: 'middle', containerId: participant.id });
  return [box, text];
}

function messagePoints(from, to, top) {
  if (from !== to) return [{ x: from, y: top }, { x: to, y: top }];
  return [{ x: from, y: top }, { x: from + SELF_LOOP_WIDTH, y: top }, { x: from + SELF_LOOP_WIDTH, y: top + SELF_LOOP_HEIGHT }, { x: from, y: top + SELF_LOOP_HEIGHT }];
}

function messageElements(message, place) {
  const points = messagePoints(place.from, place.to, place.top);
  const arrow = arrowElement({ id: `message-${place.index}`, points, endHead: 'arrow', strokeStyle: message.dashed ? 'dashed' : 'solid' });
  if (!message.label) return [arrow];
  const size = measureLines([message.label], place.font);
  const isSelf = place.from === place.to;
  const x = isSelf ? place.from + SELF_LOOP_WIDTH + 8 : (place.from + place.to) / 2 - size.width / 2;
  const y = isSelf ? place.top + (SELF_LOOP_HEIGHT - size.height) / 2 : place.top - size.height - 4;
  return [arrow, textElement({ id: `message-${place.index}-label`, x, y, ...size, text: message.label, font: place.font })];
}

/** Every element of a sequence diagram: participants across the top, lifelines, messages top to bottom. */
export function buildSequenceScene(diagram) {
  const fonts = fontsOf(diagram);
  const columns = participantColumns(diagram, fonts);
  const centreOf = new Map(columns.map((column) => [column.participant.id, column.centre]));
  const labelHeight = measureLines(['Ag'], fonts.label).height;
  let top = columns[0].boxHeight + 30 + labelHeight;
  const messages = diagram.messages.flatMap((message, index) => {
    const place = { index, from: centreOf.get(message.from), to: centreOf.get(message.to), top, font: fonts.label };
    top += labelHeight + MESSAGE_GAP + (message.from === message.to ? SELF_LOOP_HEIGHT : 0);
    return messageElements(message, place);
  });
  const lifelines = columns.map((column) =>
    lineElement({ id: `${column.participant.id}-lifeline`, points: [{ x: column.centre, y: column.boxHeight }, { x: column.centre, y: top }], strokeStyle: 'dashed', stroke: MUTED_INK }),
  );
  const drawn = [...lifelines, ...columns.flatMap((column) => participantElements(column, fonts)), ...messages];
  return linkBoundElements([...captionElements(diagram, boundsOfElements(drawn)), ...drawn]);
}
