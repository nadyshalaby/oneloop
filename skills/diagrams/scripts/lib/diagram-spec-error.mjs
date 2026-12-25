/** A diagram spec that can't be drawn; the message lists every problem found. */
export class DiagramSpecError extends Error {
  constructor(problems) {
    super(`The diagram spec has ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
    this.name = 'DiagramSpecError';
    this.problems = problems;
  }
}
