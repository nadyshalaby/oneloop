import { createRequire } from 'node:module';
import { join } from 'node:path';

import { literalValues } from './literal-values.mjs';
import { loadPackage } from './runtime-packages.mjs';

const COLLECTIONS = new Set(['Array', 'ReadonlyArray', 'Set', 'ReadonlySet', 'Map', 'ReadonlyMap', 'Record']);

/** The project's own TypeScript when it has a usable one, else the copy installed with this skill. */
export function loadTypescript(projectDir) {
  const fromProject = (() => {
    try {
      return createRequire(join(projectDir, 'package.json'))('typescript');
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
      return null;
    }
  })();
  if (typeof fromProject?.createSourceFile === 'function') return fromProject;
  return loadPackage('typescript');
}

/** Which other types a property's type names, and whether it holds many or may be empty. */
function typeFacts(ts, typeNode) {
  const typeNames = new Set();
  let isArray = false;
  let isNullable = false;
  const visit = (node) => {
    if (ts.isArrayTypeNode(node)) isArray = true;
    if (node.kind === ts.SyntaxKind.NullKeyword || node.kind === ts.SyntaxKind.UndefinedKeyword) isNullable = true;
    if (ts.isTypeReferenceNode(node)) {
      const name = node.typeName.getText();
      if (COLLECTIONS.has(name)) isArray = true;
      else typeNames.add(name);
    }
    ts.forEachChild(node, visit);
  };
  if (typeNode) visit(typeNode);
  return { typeNames: [...typeNames], isArray, isNullable };
}

const oneLine = (text) => (text ?? '').replace(/\s+/g, ' ').trim();

/** The comment above a declaration, and the values of its `@example` tags. */
function commentOf(ts, node) {
  const docs = ts.getJSDocCommentsAndTags(node).filter((doc) => ts.isJSDoc(doc));
  const examples = ts.getJSDocTags(node).filter((tag) => tag.tagName.text === 'example').map((tag) => oneLine(ts.getTextOfJSDocComment(tag.comment)));
  return { about: oneLine(docs.map((doc) => ts.getTextOfJSDocComment(doc.comment)).join(' ')), examples: examples.filter(Boolean) };
}

function membersOf(reader, members) {
  const { ts, checker } = reader;
  return members.filter((member) => ts.isPropertySignature(member)).map((member) => ({
    name: member.name.getText(),
    typeText: member.type ? member.type.getText().replace(/\s+/g, ' ') : 'unknown',
    isOptional: Boolean(member.questionToken),
    values: literalValues(ts, checker, member),
    ...commentOf(ts, member),
    ...typeFacts(ts, member.type),
  }));
}

function parentsOf(ts, declaration) {
  return (declaration.heritageClauses ?? []).flatMap((clause) => clause.types.map((parent) => parent.expression.getText()));
}

function declarationOf(reader, statement, file) {
  const { ts } = reader;
  if (ts.isInterfaceDeclaration(statement)) {
    return [{ name: statement.name.text, file, about: commentOf(ts, statement).about, members: membersOf(reader, statement.members), parents: parentsOf(ts, statement) }];
  }
  if (ts.isTypeAliasDeclaration(statement) && ts.isTypeLiteralNode(statement.type)) {
    return [{ name: statement.name.text, file, about: commentOf(ts, statement).about, members: membersOf(reader, statement.type.members), parents: [] }];
  }
  return [];
}

/**
 * Every interface and object type alias in these files, with its properties, in file order. The type
 * checker follows imports, so a list of values written in another file is found too.
 */
export function readModelTypes(ts, filePaths) {
  const program = ts.createProgram(filePaths, {
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    types: [],
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  });
  const reader = { ts, checker: program.getTypeChecker() };
  return filePaths.flatMap((file) => program.getSourceFile(file).statements.flatMap((statement) => declarationOf(reader, statement, file)));
}
