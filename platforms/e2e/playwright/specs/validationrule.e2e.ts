/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { test, expect } from '@playwright/test';
import { expectValidationRuleRendered } from '../../shared/assertions/validationrule.js';
import { validationRuleCase } from '../../shared/cases/validationrule.js';
import { buildPayload } from '../setup/build-payload.js';
import { bootstrapSuite, guardSuite, liveUpdateSuite, type PluginCase } from './suites.js';
import { clone, loadPayload, openPlugin } from './support.js';

const validationRule: PluginCase = {
  ...validationRuleCase,
  name: 'Validation Rule',
  kind: 'file',
  valid: () => buildPayload('validationrule'),
  relabel: (response, text) => {
    const next = clone(response);
    (next.data as { ruleName: string }).ruleName = text;
    return next;
  },
  labelAt: '.vr-page h1',
  invalid: {
    data: () => loadPayload('validationrule.invalid.json'),
    message: 'Validation rule metadata is missing.',
  },
  crash: (response) => {
    const next = clone(response);
    (next.data as { errorConditionFormula: unknown }).errorConditionFormula = { e2e: true };
    return next;
  },
};

test(
  'validationrule renders field placement and the original expression',
  { tag: '@render' },
  async ({ page }) => {
    const payload = await validationRule.valid();
    expect(payload.data).toMatchObject({
      ruleName: 'Require_Approval',
      objectName: 'Opportunity',
      active: true,
      errorMessage: 'Enter approval before saving.',
      errorDisplayField: 'Approval__c',
      errorConditionFormula: 'AND(Amount > 0,\n  ISBLANK(Approval__c)\n)',
    });
    const { frame, errors } = await openPlugin(page, validationRule.id, payload);
    await expectValidationRuleRendered(frame);
    expect(errors).toEqual([]);
  }
);

test(
  'validationrule renders an inactive rule with record-level placement',
  { tag: '@render' },
  async ({ page }) => {
    const payload = await buildPayload(
      'validationrule',
      'objects/Opportunity/validationRules/Require_Description.validationRule-meta.xml'
    );
    const { frame, errors } = await openPlugin(page, validationRule.id, payload);
    await expect(frame.locator('.vr-status')).toHaveText('Inactive');
    await expect(frame.locator('.vr-overview-grid')).toContainText('At the top of the record');
    await expect(frame.locator('.vr-expression code')).toHaveText('ISBLANK(Description)');
    expect(errors).toEqual([]);
  }
);

test('validationrule keeps a draft inspectable when optional XML values are absent', async ({
  page,
}) => {
  const payload = await buildPayload(
    'validationrule',
    'objects/Opportunity/validationRules/Draft_Rule.validationRule-meta.xml'
  );
  const { frame, errors } = await openPlugin(page, validationRule.id, payload);
  await expect(frame.locator('.vr-page h1')).toHaveText('Draft_Rule');
  await expect(frame.locator('.vr-status')).toHaveCount(0);
  await expect(frame.getByText('Applies', { exact: true })).toHaveCount(0);
  await expect(frame.getByText('At the top of the record.', { exact: true })).toBeVisible();
  await expect(frame.locator('.vr-error dd')).toHaveText('No error message configured.');
  await expect(frame.getByText('No formula provided.', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('validationrule shows the fallback for a whitespace-only error message', async ({ page }) => {
  const payload = clone(await validationRule.valid());
  (payload.data as { errorMessage: string }).errorMessage = ' \t ';
  const { frame, errors } = await openPlugin(page, validationRule.id, payload);
  await expect(frame.locator('.vr-error dd')).toHaveText('No error message configured.');
  expect(errors).toEqual([]);
});

test('validationrule accordions work from the keyboard and long formulas wrap in narrow panels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 560, height: 900 });
  const payload = clone(await validationRule.valid());
  const formula = 'Long_Field__c'.repeat(20);
  (payload.data as { errorConditionFormula: string }).errorConditionFormula = formula;
  const { frame, errors } = await openPlugin(page, validationRule.id, payload);
  const overview = frame.getByText('Overview', { exact: true });
  const expression = frame.getByText('Formula', { exact: true });
  const code = frame.locator('.vr-expression code');
  await overview.press('Enter');
  await expect(frame.locator('.vr-error dd')).toBeHidden();
  await expect(code).toBeVisible();
  await expression.press('Space');
  await expect(code).toBeHidden();
  await expression.press('Enter');
  await expect(code).toBeVisible();
  await expect(code).toHaveText(formula);
  expect(
    await frame.locator('.vr-expression').evaluate((el) => el.scrollWidth <= el.clientWidth)
  ).toBe(true);
  expect(errors).toEqual([]);
});

test('validationrule highlights formula tokens without changing the expression', async ({
  page,
}) => {
  const payload = clone(await validationRule.valid());
  const formula = String.raw`and(Amount > 0, Label__c = 'OR(\'quoted\')', /* NOT(X) */ ISBLANK($Record.Name))`;
  (payload.data as { errorConditionFormula: string }).errorConditionFormula = formula;
  const { frame, errors } = await openPlugin(page, validationRule.id, payload);
  const code = frame.locator('.vr-expression code');

  await expect(code).toHaveJSProperty('textContent', formula);
  await expect(code.locator('.vr-token-logical')).toHaveText(['and']);
  await expect(code.locator('.vr-token-identifier')).toHaveText([
    'Amount',
    'Label__c',
    '$Record.Name',
  ]);
  await expect(code.locator('.vr-token-literal')).toHaveText(['0', String.raw`'OR(\'quoted\')'`]);
  await expect(code.locator('.vr-token-comment')).toHaveText('/* NOT(X) */');
  await expect(code.locator('.vr-token-comment-text')).toHaveText('NOT(X)');
  expect(errors).toEqual([]);
});

for (const [description, formula, logical, identifiers] of [
  [
    'nested calls and relationship paths',
    'OR(NOT(ISBLANK(Account.Name)), AND(A__c >= 50, B__c < 5))',
    ['OR', 'NOT', 'AND'],
    ['Account.Name', 'A__c', 'B__c'],
  ],
  ['incomplete quoted string', 'AND(A__c, "OR(B__c)', ['AND'], ['A__c']],
  ['unclosed multiline comment', 'NOT(A__c) /*\n OR(B__c)', ['NOT'], ['A__c']],
  ['comparison without logical calls', 'Amount >= 50000', [], ['Amount']],
] as const) {
  test(`validationrule highlights ${description}`, async ({ page }) => {
    const payload = clone(await validationRule.valid());
    (payload.data as { errorConditionFormula: string }).errorConditionFormula = formula;
    const { frame, errors } = await openPlugin(page, validationRule.id, payload);
    const code = frame.locator('.vr-expression code');

    await expect(code).toHaveJSProperty('textContent', formula);
    await expect(code.locator('.vr-token-logical')).toHaveText([...logical]);
    await expect(code.locator('.vr-token-identifier')).toHaveText([...identifiers]);
    expect(errors).toEqual([]);
  });
}

test('validationrule highlights operators and literals without misclassifying names', async ({
  page,
}) => {
  const payload = clone(await validationRule.valid());
  const formula =
    'NOT Flag__c || !Other__c && A__c ^ 2 >= 5.5 && IF(TRUE, NULL, FALSE) != $Record.ns__Value__c';
  (payload.data as { errorConditionFormula: string }).errorConditionFormula = formula;
  const { frame, errors } = await openPlugin(page, validationRule.id, payload);
  const code = frame.locator('.vr-expression code');

  await expect(code).toHaveJSProperty('textContent', formula);
  await expect(code.locator('.vr-token-operator')).toHaveText([
    'NOT',
    '||',
    '!',
    '&&',
    '^',
    '>=',
    '&&',
    '!=',
  ]);
  await expect(code.locator('.vr-token-literal')).toHaveText(['2', '5.5', 'TRUE', 'NULL', 'FALSE']);
  await expect(code.locator('.vr-token-identifier')).toHaveText([
    'Flag__c',
    'Other__c',
    'A__c',
    '$Record.ns__Value__c',
  ]);
  expect(errors).toEqual([]);
});

bootstrapSuite(validationRule);
guardSuite(validationRule);
liveUpdateSuite(validationRule);
