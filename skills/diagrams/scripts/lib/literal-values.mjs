/** The words a type is written with, following aliases and `(typeof LIST)[number]`: gives the values their own order. */
function writtenAs(ts, checker, node) {
  const declarationOf = (name) => {
    const symbol = checker.getSymbolAtLocation(name);
    const target = symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    return target?.declarations?.[0];
  };
  const texts = [];
  const seen = new Set();
  const visit = (current) => {
    if (!current || seen.has(current)) return;
    seen.add(current);
    texts.push(current.getText());
    const name = ts.isTypeReferenceNode(current) ? current.typeName : ts.isTypeQueryNode(current) ? current.exprName : null;
    if (name) visit(declarationOf(name));
    ts.forEachChild(current, visit);
  };
  visit(node);
  return texts.join('\n');
}

const placeIn = (text, value) => {
  const places = [`'${value}'`, `"${value}"`].map((quoted) => text.indexOf(quoted)).filter((place) => place >= 0);
  return places.length > 0 ? Math.min(...places) : text.length;
};

function literalText(ts, part) {
  if (part.isStringLiteral() || part.isNumberLiteral()) return String(part.value);
  return part.flags & ts.TypeFlags.BooleanLiteral ? part.intrinsicName : null;
}

/**
 * Every value a property may hold when its type is a closed list (a union of literals, an enum, a boolean,
 * or an array of those), in the order they are written; an empty list for open types such as string.
 */
export function literalValues(ts, checker, member) {
  if (!member.type) return [];
  const filled = checker.getNonNullableType(checker.getTypeAtLocation(member));
  const single = checker.isArrayType(filled) ? checker.getTypeArguments(filled)[0] : filled;
  const values = (single.isUnion() ? single.types : [single]).map((part) => literalText(ts, part));
  if (values.includes(null)) return [];
  if (values.includes('true') && values.includes('false')) return ['true', 'false'];
  if (values.every((value) => Number.isFinite(Number(value)))) return values.sort((first, second) => first - second);
  const text = writtenAs(ts, checker, member.type);
  return values.sort((first, second) => placeIn(text, first) - placeIn(text, second));
}
