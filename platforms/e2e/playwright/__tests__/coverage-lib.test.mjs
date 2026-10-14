/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Tests for the web e2e coverage gate's source analysis. Run with `npm run test:scripts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { definesMember, passesValidateData, testAsserts } from '../coverage-lib.mjs';

const NAME = 'getSelectableNodes';

/** Write `files` ({ relative path: source }) to a temp dir; return a path resolver. */
function project(t, files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'coverage-lib-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, source] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), source);
  }
  return (name) => path.join(dir, name);
}

const defines = (t, files, roots) => {
  const at = project(t, files);
  return definesMember(roots.map(at), NAME);
};

test('definesMember: methods, fields, getters and object properties count', (t) => {
  for (const source of [
    `export class P { getSelectableNodes() { return []; } }`,
    `export class P { getSelectableNodes = () => []; }`,
    `export class P { get getSelectableNodes() { return () => []; } }`,
    `export class P { 'getSelectableNodes'() { return []; } }`,
    `export class P { ['getSelectableNodes']() { return []; } }`,
    `export const p = { getSelectableNodes() { return []; } };`,
    `const getSelectableNodes = () => []; export const p = { getSelectableNodes };`,
    `export const p = { getSelectableNodes: () => [] };`,
  ]) {
    assert.equal(defines(t, { 'a.ts': source }, ['a.ts']), true, source);
  }
});

test('definesMember: assignments and the prototype count', (t) => {
  for (const source of [
    `export class P {}\nP.prototype.getSelectableNodes = function () { return []; };`,
    `export class P { constructor() { this.getSelectableNodes = () => []; } }`,
    `export const p: any = {};\np['getSelectableNodes'] = () => [];`,
  ]) {
    assert.equal(defines(t, { 'a.ts': source }, ['a.ts']), true, source);
  }
});

test('definesMember: a method inherited from a base class counts, wherever it lives', (t) => {
  const files = {
    'shared/Base.ts': `export class Base { getSelectableNodes() { return []; } }`,
    'plugin/P.ts': `import { Base } from '../shared/Base';\nexport class P extends Base {}`,
  };
  // The base is not one of the plugin's own files.
  assert.equal(defines(t, files, ['plugin/P.ts']), true);
  // Through two levels.
  assert.equal(
    defines(
      t,
      {
        ...files,
        'plugin/Q.ts': `import { P } from './P';\nexport class Q extends P {}`,
      },
      ['plugin/Q.ts']
    ),
    true
  );
});

test('definesMember: calls, comments, strings, interfaces and abstract members do not count', (t) => {
  for (const source of [
    `declare const x: any;\nexport const n = x.getSelectableNodes();`,
    `// getSelectableNodes() {}\nexport const s = 'getSelectableNodes';`,
    `export interface I { getSelectableNodes?(): unknown[]; }`,
    `export abstract class A { abstract getSelectableNodes(): unknown[]; }`,
    `export class P { other() { return 1; } }`,
    `export class P { constructor(private getSelectableNodes: () => []) {} }`.replace(
      'private ',
      ''
    ),
  ]) {
    assert.equal(defines(t, { 'a.ts': source }, ['a.ts']), false, source);
  }
});

test('definesMember: an abstract base does not make a subclass define it', (t) => {
  const files = {
    'Base.ts': `export abstract class Base { abstract getSelectableNodes(): unknown[]; }`,
    'P.ts': `import { Base } from './Base';\nexport abstract class P extends Base {}`,
  };
  assert.equal(defines(t, files, ['P.ts']), false);
});

/** `testAsserts` for the test() call that starts on line 1 of `body`'s file. */
const asserts = (t, source) => {
  const at = project(t, { 'spec.ts': source });
  return testAsserts(at('spec.ts'), 1, 1);
};

test('testAsserts: expect, expect.poll and expect… helpers count', (t) => {
  for (const body of [
    `await expect(page.locator('a')).toBeVisible();`,
    `await expect.poll(() => 1).toBe(1);`,
    `await expectSent(page, 'X');`,
    `if (a) { await expectErrorBlock(page, 'x', 'y'); }`,
  ]) {
    assert.equal(asserts(t, `test('t', async ({ page }) => { ${body} });`), true, body);
  }
});

test('testAsserts: a test that checks nothing does not count', (t) => {
  for (const body of [
    ``,
    `await page.goto('/');`,
    `await settle(page);`,
    `const expected = 1;`,
    `await page.locator('a').click();`,
  ]) {
    assert.equal(asserts(t, `test('t', async ({ page }) => { ${body} });`), false, body);
  }
});

test('testAsserts: no test call at that position', (t) => {
  const at = project(t, { 'spec.ts': `test('t', async () => { expect(1).toBe(1); });` });
  assert.equal(testAsserts(at('spec.ts'), 5, 5), undefined);
});

const validates = (t, source) => {
  const at = project(t, { 'main.tsx': source });
  return passesValidateData(at('main.tsx'));
};
const CALL = (opts) => `runPluginAppWhenReady(${opts});`;

test('passesValidateData: every way of passing a validator counts', (t) => {
  for (const source of [
    CALL(`{ pluginName: 'p', validateData: (d) => null }`),
    CALL(`{ pluginName: 'p', validateData(d) { return null; } }`),
    CALL(`{ 'validateData': validate }`),
    CALL(`{ ['validateData']: validate }`),
    `function validateData() { return null; }\n${CALL(`{ validateData }`)}`,
    `const validateData = () => null;\n${CALL(`{ pluginName: 'p', validateData }`)}`,
    `const opts = { pluginName: 'p', validateData: validate };\n${CALL(`opts`)}`,
    `const opts = { validateData: validate } as const;\n${CALL(`opts`)}`,
    `const base = { validateData: validate };\n${CALL(`{ pluginName: 'p', ...base }`)}`,
    `const a = { ...b };\nconst b = { validateData: validate };\n${CALL(`a`)}`,
  ]) {
    assert.equal(validates(t, source), true, source);
  }
});

test('passesValidateData: no validator, or one set to nothing, is false', (t) => {
  for (const source of [
    CALL(`{ pluginName: 'p' }`),
    `const validateData = () => null;\n${CALL(`{ pluginName: 'p' }`)}`,
    `// validateData\n${CALL(`{ pluginName: 'p' }`)}`,
    CALL(`{ validateData: undefined }`),
    CALL(`{ validateData: null }`),
    `const base = { validateData: validate };\n${CALL(`{ ...base, validateData: undefined }`)}`,
  ]) {
    assert.equal(validates(t, source), false, source);
  }
});

test('passesValidateData: what it cannot read throws, it does not guess', (t) => {
  for (const source of [
    `const x = 1;`,
    `${CALL(`{}`)}\n${CALL(`{}`)}`,
    `runPluginAppWhenReady();`,
    CALL(`makeOptions()`),
    CALL(`{ ...makeOptions() }`),
    CALL(`{ [key]: validate }`),
    CALL(`imported`),
    `let opts = { a: 1 };\nopts = { b: 2 };\nconst opts2 = opts;\nlet opts = {};\n${CALL(`opts`)}`,
  ]) {
    assert.throws(() => validates(t, source), /runPluginAppWhenReady|expected one/, source);
  }
});
