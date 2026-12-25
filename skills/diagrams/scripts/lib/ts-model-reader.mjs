import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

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

function membersOf(ts, members) {
  return members.filter((member) => ts.isPropertySignature(member)).map((member) => ({
    name: member.name.getText(),
    typeText: member.type ? member.type.getText().replace(/\s+/g, ' ') : 'unknown',
    isOptional: Boolean(member.questionToken),
    ...typeFacts(ts, member.type),
  }));
}

function parentsOf(ts, declaration) {
  return (declaration.heritageClauses ?? []).flatMap((clause) => clause.types.map((parent) => parent.expression.getText()));
}

function declarationOf(ts, statement, file) {
  if (ts.isInterfaceDeclaration(statement)) {
    return [{ name: statement.name.text, file, members: membersOf(ts, statement.members), parents: parentsOf(ts, statement) }];
  }
  if (ts.isTypeAliasDeclaration(statement) && ts.isTypeLiteralNode(statement.type)) {
    return [{ name: statement.name.text, file, members: membersOf(ts, statement.type.members), parents: [] }];
  }
  return [];
}

/** Every interface and object type alias in these files, with its properties, in file order. */
export function readModelTypes(ts, filePaths) {
  return filePaths.flatMap((file) => {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    return source.statements.flatMap((statement) => declarationOf(ts, statement, file));
  });
}
