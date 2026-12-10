/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  ErrorCategory,
  type IPlatformContext,
  type VersionInfo,
} from '@salesforce/metadata-core-sdk';
import { getAllVisualizers, ValidationRuleParser } from '../../../index.js';
import { ValidationRuleVisualizer } from '../ValidationRuleVisualizer.js';

const file =
  '/project/objects/Opportunity/validationRules/Require_Approval.validationRule-meta.xml';
const version = {} as VersionInfo;

async function parse(xml?: string, filePath = file) {
  const visualizer = new ValidationRuleVisualizer();
  await visualizer.initialize({
    fileSystem: {
      readFile: async () => (xml === undefined ? { success: false } : { success: true, data: xml }),
      dirname: (path: string) => path.split(/[\\/]/).slice(0, -1).join('/'),
      basename: (path: string) => path.split(/[\\/]/).at(-1),
    },
    logger: { createChild: () => ({ info: jest.fn(), warn: jest.fn() }) },
  } as unknown as IPlatformContext);
  return visualizer.parser.parse(filePath, version);
}

it('preserves formula formatting and CDATA while decoding XML references once', async () => {
  await expect(
    parse(`<ValidationRule>
    <active>1</active>
    <errorConditionFormula>AND(Amount &gt; 0,
  <![CDATA[Note__c = "&lt;"]]>
)</errorConditionFormula>
    <errorMessage>A &amp;lt; B &#x2014; approval required</errorMessage>
    <errorDisplayField>Approval__c</errorDisplayField>
  </ValidationRule>`)
  ).resolves.toMatchObject({
    ruleName: 'Require_Approval',
    objectName: 'Opportunity',
    active: true,
    errorConditionFormula: 'AND(Amount > 0,\n  Note__c = "&lt;"\n)',
    errorMessage: 'A &lt; B — approval required',
    errorDisplayField: 'Approval__c',
  });
});

it.each([
  '',
  '   ',
  '<ValidationRule/><ValidationRule/>',
  '<ValidationRule/><Other/>',
  '<ValidationRule><errorMessage>unescaped < text</errorMessage></ValidationRule>',
  '<ValidationRule><active>true</active>',
  '<ValidationRule><active>true</description></ValidationRule>',
  '<Other/>',
])('reports malformed or unexpected metadata as a parsing error (%s)', async (xml) => {
  await expect(parse(xml)).rejects.toMatchObject({ category: ErrorCategory.Parsing });
});

it('reports the XML location and file without repeating source text', async () => {
  const result = parse('<ValidationRule>\n  <privateTag>text</ValidationRule>');
  await expect(result).rejects.toMatchObject({
    category: ErrorCategory.Parsing,
    message: expect.stringMatching(/^Unable to parse validation rule XML \(line 2, column \d+\)$/),
    context: { fileName: 'Require_Approval.validationRule-meta.xml' },
  });
  await expect(result).rejects.not.toHaveProperty('stackTrace');
  await expect(result).rejects.not.toHaveProperty('context.filePath');
});

it('reports an unreadable file as a dependency error', async () => {
  await expect(parse()).rejects.toMatchObject({ category: ErrorCategory.Dependency });
});

it.each([
  ['<active>true</active>', true],
  ['<active> 1 </active>', true],
  ['<active>false</active>', false],
  ['<active> 0 </active>', false],
  ['<active>unknown</active>', undefined],
  ['<active/>', undefined],
  ['', undefined],
])('maps %s to status %s', async (active, expected) => {
  const result = await parse(`<ValidationRule>${active}</ValidationRule>`);
  expect(result.active).toBe(expected);
});

it.each([
  ['<errorDisplayField> Approval__c </errorDisplayField>', 'Approval__c'],
  ['<errorDisplayField/>', ''],
  ['<errorDisplayField>   </errorDisplayField>', ''],
  ['', undefined],
])('preserves field placement for %s', async (field, expected) => {
  const result = await parse(`<ValidationRule>${field}</ValidationRule>`);
  expect(result.errorDisplayField).toBe(expected);
});

it.each([
  ['<errorConditionFormula>TRUE</errorConditionFormula>', 'TRUE'],
  ['<errorConditionFormula>1</errorConditionFormula>', '1'],
  ['<errorConditionFormula/>', ''],
  ['<errorConditionFormula>  </errorConditionFormula>', '  '],
  ['', undefined],
])('returns formula text unchanged for %s', async (formula, expected) => {
  const result = await parse(`<ValidationRule>${formula}</ValidationRule>`);
  expect(result.errorConditionFormula).toBe(expected);
});

it('uses the explicit name and reads namespaced XML on Windows paths', async () => {
  await expect(
    parse(
      '<m:ValidationRule xmlns:m="http://soap.sforce.com/2006/04/metadata"><m:fullName> Explicit_Name </m:fullName><m:description>A &amp; B</m:description></m:ValidationRule>',
      String.raw`C:\project\objects\Opportunity\validationRules\Fallback.validationRule-meta.xml`
    )
  ).resolves.toMatchObject({
    ruleName: 'Explicit_Name',
    objectName: 'Opportunity',
    description: 'A & B',
  });
});

it('uses the filename for a blank name and omits the object outside the expected folder', async () => {
  await expect(
    parse(
      '<ValidationRule><fullName> </fullName></ValidationRule>',
      '/scratch/Draft.validationRule-meta.xml'
    )
  ).resolves.toMatchObject({ ruleName: 'Draft', objectName: undefined });
});

it('decodes predefined, decimal and supplementary Unicode references as text', async () => {
  const data = await parse(
    '<ValidationRule><errorMessage>&quot;A&apos;s&quot; &lt; B &#62; C &#x1F600; &amp;</errorMessage></ValidationRule>'
  );
  expect(data.errorMessage).toBe('"A\'s" < B > C 😀 &');
});

it('reports a configuration error when used before initialization', async () => {
  await expect(new ValidationRuleVisualizer().parser.parse(file, version)).rejects.toMatchObject({
    category: ErrorCategory.Configuration,
  });
});

it.each([
  [file, true],
  ['/project/Account.object-meta.xml', false],
  [file + '.bak', false],
])('routes %s to the validation rule plugin only when its suffix matches', (path, expected) => {
  expect(new ValidationRuleVisualizer().canHandle(path)).toBe(expected);
});

it('exports and registers Validation Rule by default and honors the disable setting', () => {
  const findRule = (settings?: Parameters<typeof getAllVisualizers>[0]) =>
    getAllVisualizers(settings).find(
      (plugin) => plugin.getMetadataPluginInfo().id === 'validationrule'
    );
  expect(findRule()).toBeInstanceOf(ValidationRuleVisualizer);
  expect(findRule()?.parser).toBeInstanceOf(ValidationRuleParser);
  expect(findRule({ pluginSettings: { validationrule: false } })).toBeUndefined();
});
