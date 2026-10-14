/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Source analysis for the web e2e coverage gate (coverage.mjs): what a plugin
 * defines, read from the TypeScript AST and type checker, and whether a test
 * asserts anything. Kept apart so it can be unit tested.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/**
 * AST node kinds that define a member: methods, accessors, class fields and
 * object props. Abstract members and interface signatures are not definitions.
 */
const DEFINITION_KINDS = new Set([
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.GetAccessor,
  ts.SyntaxKind.SetAccessor,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.PropertyAssignment,
  ts.SyntaxKind.ShorthandPropertyAssignment,
]);

const parse = (file) =>
  ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);

/**
 * A member's name as written: `name`, `'name'`, `"name"` and `['name']` are all
 * `name`. Undefined when it can't be known from the source (`[key]`).
 */
function propName(name) {
  if (!name) return undefined;
  if (ts.isComputedPropertyName(name)) {
    const e = name.expression;
    return ts.isStringLiteralLike(e) ? e.text : undefined;
  }
  return ts.isIdentifier(name) || ts.isPrivateIdentifier(name) || ts.isStringLiteralLike(name)
    ? name.text
    : undefined;
}

const isAbstract = (node) =>
  Boolean(
    ts.canHaveModifiers(node) &&
    ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.AbstractKeyword)
  );

/** `x.name = …`, `x['name'] = …` and `x.prototype.name = …`. */
function assignsMember(node, name) {
  if (!ts.isBinaryExpression(node) || node.operatorToken.kind !== ts.SyntaxKind.EqualsToken) {
    return false;
  }
  const left = node.left;
  if (ts.isPropertyAccessExpression(left)) return left.name.text === name;
  if (ts.isElementAccessExpression(left)) {
    return ts.isStringLiteralLike(left.argumentExpression) && left.argumentExpression.text === name;
  }
  return false;
}

/** Compiler options of the repo build, without emit or global @types. */
const COMPILER_OPTIONS = (() => {
  const config = ts.readConfigFile(path.join(REPO_ROOT, 'tsconfig.json'), ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, REPO_ROOT);
  return { ...options, noEmit: true, types: [], declaration: false, declarationMap: false };
})();

/**
 * Do `files` define a member called `name`? Read from the TypeScript AST and
 * type checker, so formatting doesn't matter and comments, imports and calls
 * (`x.getSelectableNodes()`) don't count. A definition is any of:
 *  - a method, getter/setter, class field or object property called `name`;
 *  - an assignment to it (`x.name = …`, `Foo.prototype.name = …`, `x['name'] = …`);
 *  - a concrete class that inherits it from a base class, wherever the base
 *    lives (the checker follows imports into `src/shared` or core-sdk).
 * An abstract member or an interface signature (such as core-sdk's optional
 * `IMetadataParser.getSelectableNodes?`) is not a definition.
 */
export function definesMember(files, name) {
  const program = ts.createProgram(files, COMPILER_OPTIONS);
  const checker = program.getTypeChecker();
  const own = new Set(files.map((f) => path.resolve(f)));
  const inherits = (cls) => {
    if (isAbstract(cls) || !cls.name) return false;
    const type = checker.getDeclaredTypeOfSymbol(checker.getSymbolAtLocation(cls.name));
    return (checker.getPropertyOfType(type, name)?.declarations ?? []).some(
      (d) => DEFINITION_KINDS.has(d.kind) && !isAbstract(d) && ts.isClassLike(d.parent)
    );
  };
  const visit = (node) =>
    (DEFINITION_KINDS.has(node.kind) && !isAbstract(node) && propName(node.name) === name) ||
    assignsMember(node, name) ||
    (ts.isClassDeclaration(node) && inherits(node)) ||
    ts.forEachChild(node, visit) === true;
  return program.getSourceFiles().some((sf) => own.has(path.resolve(sf.fileName)) && visit(sf));
}

/** Strip `(x)`, `x as T`, `x satisfies T` and `x!` wrappers. */
function unwrap(e) {
  while (
    ts.isParenthesizedExpression(e) ||
    ts.isAsExpression(e) ||
    ts.isSatisfiesExpression(e) ||
    ts.isNonNullExpression(e)
  ) {
    e = e.expression;
  }
  return e;
}

/**
 * The object literal an options expression stands for: the literal itself, or
 * an identifier bound once in this file to one (`const opts = { … }`).
 * Throws when it can't be told, so the gate fails closed.
 */
function resolveObject(sf, expression, seen = new Set()) {
  const e = unwrap(expression);
  if (ts.isObjectLiteralExpression(e)) return e;
  if (ts.isIdentifier(e)) {
    if (seen.has(e.text)) throw new Error(`"${e.text}" refers to itself`);
    seen.add(e.text);
    const decls = [];
    const visit = (node) => {
      if (
        ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.name.text === e.text
      ) {
        decls.push(node);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    if (decls.length === 1 && decls[0].initializer) {
      return resolveObject(sf, decls[0].initializer, seen);
    }
    throw new Error(`can't resolve "${e.text}" to one object literal in this file`);
  }
  throw new Error('options must be an object literal or a variable holding one');
}

/** Is the property value the literal `undefined` or `null` (so the key sets nothing)? */
function isNothing(value) {
  const v = unwrap(value);
  return v.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(v) && v.text === 'undefined');
}

/**
 * Names of the keys an options expression sets to something, following
 * spreads of resolvable objects. `{ validateData: undefined }` sets nothing.
 */
function setKeys(sf, expression, seen = new Set()) {
  const keys = new Set();
  for (const p of resolveObject(sf, expression, seen).properties) {
    if (ts.isSpreadAssignment(p)) {
      for (const k of setKeys(sf, p.expression, seen)) keys.add(k);
      continue;
    }
    const name = propName(p.name);
    if (name === undefined) throw new Error('options must not use computed keys');
    if (ts.isPropertyAssignment(p) && isNothing(p.initializer)) {
      keys.delete(name);
    } else {
      keys.add(name);
    }
  }
  return keys;
}

/**
 * Does `ui/main.tsx` pass `validateData` to `runPluginAppWhenReady`? Reads the
 * options as a literal, a variable bound to one in the file, or spreads of
 * those; the validator itself may be a property, method, shorthand, function
 * or variable. Throws when it can't be told from the source (no call or more
 * than one, options it can't resolve, a computed key), so the gate fails
 * closed instead of guessing n/a.
 */
export function passesValidateData(file) {
  const sf = parse(file);
  const calls = [];
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'runPluginAppWhenReady'
    ) {
      calls.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  if (calls.length !== 1) {
    throw new Error(`expected one runPluginAppWhenReady(...) call, found ${calls.length}`);
  }
  const options = calls[0].arguments[0];
  if (!options) throw new Error('runPluginAppWhenReady needs an options argument');
  try {
    return setKeys(sf, options).has('validateData');
  } catch (err) {
    throw new Error(`runPluginAppWhenReady: ${err.message}`);
  }
}

/** Non-UI, non-test TypeScript source of a plugin (where its parser lives). */
export function hostSourceFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .map((f) => f.split(path.sep).join('/'))
    .filter((f) => /\.tsx?$/.test(f) && !/\.d\.ts$/.test(f))
    .filter((f) => !f.startsWith('ui/') && !f.split('/').includes('__tests__'))
    .map((f) => path.join(dir, f));
}

const sourceCache = new Map();
const cachedParse = (file) => {
  if (!sourceCache.has(file)) sourceCache.set(file, parse(file));
  return sourceCache.get(file);
};

/** The name a call starts from: `expect` for `expect(x)`, `expect.poll(…)` and `expectSent(…)`. */
function calleeRoot(expression) {
  let e = expression;
  while (ts.isPropertyAccessExpression(e) || ts.isCallExpression(e)) e = e.expression;
  return ts.isIdentifier(e) ? e.text : undefined;
}

/**
 * Does the test declared at `line`:`column` (1-based, as `playwright --list`
 * reports) assert anything? True when its callback calls `expect…(…)`
 * (`expect`, `expect.poll`, or a helper named `expect…` such as `expectSent`).
 * A tag on a test that checks nothing would otherwise count as coverage.
 * Returns undefined when no test call sits at that position.
 */
export function testAsserts(file, line, column) {
  const sf = cachedParse(file);
  let found;
  const visit = (node) => {
    if (found !== undefined) return;
    if (ts.isCallExpression(node)) {
      const at = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      if (at.line === line - 1 && at.character === column - 1) {
        const body = node.arguments.find(
          (a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a)
        );
        if (body) {
          let asserts = false;
          const scan = (n) => {
            if (ts.isCallExpression(n) && /^expect/.test(calleeRoot(n.expression) ?? ''))
              asserts = true;
            else ts.forEachChild(n, scan);
          };
          scan(body.body);
          found = asserts;
          return;
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}
