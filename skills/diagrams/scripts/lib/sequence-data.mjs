import { CARD } from '../explorer/app/card.constants.mjs';

const SIDE_GAP = 50;
const LABEL_GAP = 40;
const FIRST_MESSAGE = 56;
const MESSAGE_STEP = 52;
/** A message to itself is a small loop; its words stand beside it. */
const LOOP = { width: 52, height: 24 };

const labelWidth = (message) => (message.label ?? '').length * CARD.LABEL_CHAR;
const widthOf = (participant) => Math.max(CARD.MIN_BOX_WIDTH, Math.round(participant.title.length * CARD.TITLE_CHAR + CARD.SIDE_PADDING));

/** How far apart two columns must be so the words of the messages between them fit. */
function roomFor(message, { left, right }, orderOf) {
  const from = orderOf.get(message.from);
  const to = orderOf.get(message.to);
  if (from === to) return from === left && right === left + 1 ? LOOP.width + labelWidth(message) + LABEL_GAP : 0;
  return Math.min(from, to) === left && Math.max(from, to) === right ? labelWidth(message) + LABEL_GAP : 0;
}

/** The middle of each participant's column, left to right. */
function columnCentres(participants, messages) {
  const widths = participants.map(widthOf);
  const orderOf = new Map(participants.map((participant, index) => [participant.id, index]));
  const centres = [widths[0] / 2];
  for (let right = 1; right < participants.length; right += 1) {
    const besideLast = centres[right - 1] + (widths[right - 1] + widths[right]) / 2 + SIDE_GAP;
    const forWords = centres.map((centre, left) => centre + Math.max(0, ...messages.map((message) => roomFor(message, { left, right }, orderOf))));
    centres.push(Math.max(besideLast, ...forWords));
  }
  return centres.map(Math.round);
}

/**
 * A sequence spec as page data: participants are boxes in one row, messages are lines that keep the
 * height of their turn (`y`), and `lifelineEnd` is where the lines under the participants stop.
 */
export function sequenceDataOf(diagram) {
  const { participants, messages } = diagram;
  const centres = columnCentres(participants, messages);
  const nodes = participants.map((participant, index) => {
    const width = widthOf(participant);
    return { ...participant, group: null, shape: 'rectangle', isDashed: false, rows: [], width, height: CARD.HEADER, x: Math.round(centres[index] - width / 2), y: 0 };
  });
  let y = CARD.HEADER + FIRST_MESSAGE;
  const edges = messages.map((message, index) => {
    const edge = { id: `e${index}`, from: message.from, to: message.to, label: message.label ?? '', startHead: null, endHead: 'arrow', isDashed: Boolean(message.dashed), isFaint: false, holder: null, fromRow: -1, toRow: -1, y };
    y += MESSAGE_STEP + (message.from === message.to ? LOOP.height : 0);
    return edge;
  });
  return { nodes, edges, lifelineEnd: y };
}
