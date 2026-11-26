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
import { clone, openPlugin } from './support.js';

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
  invalid: { data: async () => ({}), message: 'Validation rule metadata is missing.' },
};

test(
  'validationrule renders field placement and the original expression',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(
      page,
      validationRule.id,
      await validationRule.valid()
    );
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
    await expect(frame.locator('.vr-overview-grid')).toContainText('Rule is inactive');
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
  await expect(frame.locator('.vr-page h1')).toHaveText('Draft Rule');
  await expect(frame.locator('.vr-status')).toHaveCount(0);
  await expect(frame.getByText('Applies', { exact: true })).toHaveCount(0);
  await expect(frame.getByText('At the top of the record', { exact: true })).toBeVisible();
  await expect(frame.getByText('No error message configured.', { exact: true })).toBeVisible();
  await expect(frame.getByText('No formula provided.', { exact: true })).toBeVisible();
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
  const expression = frame.getByText('Expression', { exact: true });
  const code = frame.locator('.vr-expression code');
  await overview.press('Enter');
  await expect(frame.getByText('Enter approval before saving.')).toBeHidden();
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

bootstrapSuite(validationRule);
guardSuite(validationRule);
liveUpdateSuite(validationRule);
