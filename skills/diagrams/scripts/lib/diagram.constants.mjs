/** The ten light colours a spec names; dark text is easy to read on each. */
export const NAMED_COLORS = Object.freeze({
  blue: '#a5d8ff',
  green: '#b2f2bb',
  yellow: '#ffec99',
  red: '#ffc9c9',
  violet: '#d0bfff',
  cyan: '#99e9f2',
  orange: '#ffd8a8',
  pink: '#eebefa',
  teal: '#96f2d7',
  gray: '#e9ecef',
});

/** Line ends for ERDs (crow's foot). */
export const CARDINALITY_ENDS = Object.freeze(['one', 'many', 'one_or_many', 'exactly_one', 'zero_or_one', 'zero_or_many']);

/** Line ends for UML and flow diagrams. */
export const PLAIN_ENDS = Object.freeze([
  'arrow',
  'bar',
  'circle',
  'circle_outline',
  'triangle',
  'triangle_outline',
  'diamond',
  'diamond_outline',
]);

export const DIAGRAM_KINDS = Object.freeze(['erd', 'class', 'flow', 'sequence']);
export const NODE_SHAPES = Object.freeze(['rectangle', 'ellipse', 'diamond']);

/** What one box is called on the page, per kind. */
export const BOX_NOUNS = Object.freeze({
  erd: { one: 'table', many: 'tables' },
  class: { one: 'class', many: 'classes' },
  flow: { one: 'box', many: 'boxes' },
  sequence: { one: 'participant', many: 'participants' },
});

/** How to read the picture, when the spec has no legend of its own. */
export const DEFAULT_LEGENDS = Object.freeze({
  erd: ['PK = the row id. FK = points to another table.', "Line ends: a bar is one, a circle is zero, a crow's foot is many."],
  class: ['An empty triangle means "is a kind of", a filled diamond "owns", an empty diamond "has".'],
  flow: ['Follow the arrows. A diamond is a question; the words on its lines are the answers.'],
  sequence: ['Read from top to bottom. An arrow is a message, a dashed arrow is an answer.'],
});
