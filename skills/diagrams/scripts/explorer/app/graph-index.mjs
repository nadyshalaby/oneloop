/**
 * Lookups over the diagram: tables by id, lines per table split into "points to" (this table holds the
 * field) and "pointed at by" (the other table holds it), neighbours, area members and search.
 */
export class GraphIndex {
  constructor(diagram) {
    this.diagram = diagram;
    this.nodes = new Map(diagram.nodes.map((node) => [node.id, node]));
    this.edgesOf = new Map(diagram.nodes.map((node) => [node.id, []]));
    for (const edge of diagram.edges) {
      this.edgesOf.get(edge.from).push(edge);
      if (edge.to !== edge.from) this.edgesOf.get(edge.to).push(edge);
    }
    this.members = new Map(diagram.groups.map((group) => [group.id, diagram.nodes.filter((node) => node.group === group.id).map((node) => node.id)]));
  }

  /** "3 tables", "1 class": a count with the word this kind of diagram uses. */
  countOf(count) {
    const { one, many } = this.diagram.noun;
    return `${count} ${count === 1 ? one : many}`;
  }

  otherEnd(edge, id) {
    return edge.from === id ? edge.to : edge.from;
  }

  /** { pointsTo, pointedAtBy, other }: each entry is { edge, other } for one table. */
  linksOf(id) {
    const links = { pointsTo: [], pointedAtBy: [], other: [] };
    for (const edge of this.edgesOf.get(id) ?? []) {
      const entry = { edge, other: this.otherEnd(edge, id) };
      if (edge.holder === id) links.pointsTo.push(entry);
      else if (edge.holder) links.pointedAtBy.push(entry);
      else links.other.push(entry);
    }
    return links;
  }

  neighboursOf(id) {
    return new Set((this.edgesOf.get(id) ?? []).map((edge) => this.otherEnd(edge, id)).filter((other) => other !== id));
  }

  /** The lines that start at one field row of a table (several for a multi-target id). */
  edgesFromRow(id, rowIndex) {
    return (this.edgesOf.get(id) ?? []).filter((edge) => edge.holder === id && (edge.from === id ? edge.fromRow : edge.toRow) === rowIndex);
  }

  /** Tables, then fields, whose name contains the words typed; at most `limit` hits. */
  search(query, limit) {
    const words = query.trim().toLowerCase();
    if (!words) return [];
    const tables = this.diagram.nodes.filter((node) => node.title.toLowerCase().includes(words)).map((node) => ({ id: node.id, row: -1, text: node.title }));
    const fields = this.diagram.nodes.flatMap((node) =>
      node.rows.flatMap((row, index) => (row.name.toLowerCase().includes(words) ? [{ id: node.id, row: index, text: `${node.title}.${row.name}` }] : [])),
    );
    return [...tables, ...fields].slice(0, limit);
  }
}
