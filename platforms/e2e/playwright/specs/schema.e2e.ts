/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — schema render, payload-guard, bootstrap, live update, vibe-edit.
 *
 * Render: the real SchemaParser runs over committed object metadata; the ERD
 * must draw a class box for each parsed object (SchemaTestA/B) with real field
 * rows inside. Guard: a payload missing `relationships` must trip
 * `validateData` and surface the invalid-data error block. The shared suites
 * (./suites) cover the bootstrap, live-update, and vibe-edit paths.
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { buildPayload } from '../setup/build-payload';
import { PLUGIN_ERROR } from '../../shared/host-contract';
import {
  BRIDGE_ERROR,
  clone,
  expectErrorBlock,
  expectSent,
  fileContext,
  loadPayload,
  openPlugin,
} from './support';
import { bootstrapSuite, liveUpdateSuite, vibeEditSuite, type PluginCase } from './suites';

const PLUGIN = 'schema';
const SUCCESS = '.schema-visualization .object-card__title';
const ROOT_CLASS = 'schema-app';
const INVALID_MESSAGE =
  'Schema data structure is missing required properties (objects or relationships)';

const schema: PluginCase = {
  id: PLUGIN,
  name: 'Schema',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The object's master label shows as the card subtitle ("Label: …").
  relabel: (response, text) => {
    const next = clone(response);
    (next.data as { objects: { label: string }[] }).objects[0].label = text;
    return next;
  },
  labelAt: '.schema-visualization .object-card__subtitle',
  invalid: { data: () => loadPayload('schema.invalid.json'), message: INVALID_MESSAGE },
  // Passes validation, then throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { objects: unknown }).objects = {};
    return next;
  },
};

test('schema renders the ERD from a real parse', { tag: '@render' }, async ({ page }) => {
  const payload = await buildPayload(PLUGIN);
  // Pin the key parser output, so a parser change fails here, before the UI.
  expect(payload.data).toMatchObject({
    relationships: [
      {
        sourceObject: 'SchemaTestA__c',
        targetObject: 'SchemaTestB__c',
        fieldApiName: 'RelatedB__c',
        type: 'Lookup',
      },
    ],
    metadata: { objectCount: 2, relationshipCount: 1 },
  });
  expect(payload.selectableNodes).toHaveLength(7);
  const errors = await openPlugin(page, PLUGIN, payload);
  // A class box per parsed object, each carrying its real API name...
  await expect(page.locator(SUCCESS)).toHaveCount(2);
  await expect(page.locator(SUCCESS, { hasText: 'SchemaTestA__c' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'SchemaTestB__c' })).toHaveCount(1);
  // ...with the parsed fields drawn inside the boxes, not just empty shells.
  await expect(page.locator('.schema-visualization .field-row').first()).toBeVisible();
  expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
});

// ─── Variant fixtures: real-shaped object/field metadata (see fixtures/metadata/schema) ───

const CARD = '.schema-visualization .object-card';
const objectPath = (name: string) => `objects/${name}/${name}.object-meta.xml`;

/** The edge between `field` on `source` and `target` (React Flow edge id). */
const edgeOf = (page: Page, source: string, field: string, target: string) =>
  page.locator(`.react-flow__edge[data-id="${source}-${field}-${target}"]`);

/** One object card, found by its API name. */
const cardOf = (page: Page, apiName: string) =>
  page.locator(CARD).filter({
    has: page.locator('.object-card__title', { hasText: new RegExp(`^${apiName}$`) }),
  });

/** A field row inside a card, found by field API name. */
const rowOf = (card: Locator, apiName: string) =>
  card.locator('.field-row').filter({
    has: card.page().locator('.field-row__api-name', { hasText: new RegExp(`^${apiName}$`) }),
  });

/** Open the schema for a trigger and wait until the ERD has drawn `count` cards. */
async function openSchema(page: Page, trigger: string, count: number) {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN, trigger));
  await expect(page.locator(SUCCESS)).toHaveCount(count);
  return errors;
}

/** Master-Detail edges are solid + thick + animated; Lookup edges are thin + dashed. */
async function expectMasterDetail(edge: Locator) {
  await expect(edge).toHaveCount(1);
  await expect(edge).toHaveClass(/animated/);
  await expect(edge.locator('.react-flow__edge-path')).toHaveCSS('stroke-width', '2.5px');
  await expect(edge.locator('.react-flow__edge-path')).toHaveCSS('stroke-dasharray', 'none');
}
async function expectLookup(edge: Locator) {
  await expect(edge).toHaveCount(1);
  await expect(edge).not.toHaveClass(/animated/);
  await expect(edge.locator('.react-flow__edge-path')).toHaveCSS('stroke-width', '2px');
  await expect(edge.locator('.react-flow__edge-path')).toHaveCSS('stroke-dasharray', '8px, 4px');
}

const EVENT_CLUSTER = [
  'Conference__c',
  'Session__c',
  'Speaker__c',
  'Attendee__c',
  'Registration__c',
  'Account',
];

test(
  'schema draws a mixed Master-Detail and Lookup cluster from the master object',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openSchema(page, objectPath('Conference__c'), 6);
    // BFS from the master reaches every object in the cluster, nothing outside it.
    for (const name of EVENT_CLUSTER) {
      await expect(page.locator(SUCCESS, { hasText: new RegExp(`^${name}$`) })).toHaveCount(1);
    }
    await expect(page.locator(SUCCESS, { hasText: 'SchemaTestA__c' })).toHaveCount(0);
    await expect(page.locator(SUCCESS, { hasText: 'Project__c' })).toHaveCount(0);
    await expect(page.locator(SUCCESS, { hasText: 'Standalone_Note__c' })).toHaveCount(0);
    // The opened object carries the active badge, and only it.
    await expect(page.locator('.object-card__active-badge')).toHaveCount(1);
    await expect(page.locator('.object-card__active-badge')).toHaveText(
      'Conference__c.object-meta.xml'
    );
    // 7 relationships: 3 Master-Detail (animated, thick) + 4 Lookup (dashed).
    await expect(page.locator('.react-flow__edge')).toHaveCount(7);
    await expect(page.locator('.react-flow__edge.animated')).toHaveCount(3);
    await expectMasterDetail(edgeOf(page, 'Session__c', 'Conference__c', 'Conference__c'));
    await expectLookup(edgeOf(page, 'Session__c', 'Speaker__c', 'Speaker__c'));
    await expectLookup(edgeOf(page, 'Session__c', 'Sponsor__c', 'Account'));
    // Relationship fields are listed with their relationship type.
    const session = cardOf(page, 'Session__c');
    await expect(rowOf(session, 'Conference__c').locator('.field-row__type')).toHaveText(
      'MasterDetail'
    );
    await expect(rowOf(session, 'Speaker__c').locator('.field-row__type')).toHaveText('Lookup');
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test(
  'schema draws a junction object with two Master-Detail parents',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openSchema(page, objectPath('Registration__c'), 6);
    // Same cluster as from the master, but the junction is now the active card.
    await expect(page.locator('.object-card__active-badge')).toHaveText(
      'Registration__c.object-meta.xml'
    );
    await expect(page.locator('.react-flow__edge')).toHaveCount(7);
    const junction = cardOf(page, 'Registration__c');
    // AutoNumber name field + both master-detail rows + own data fields.
    await expect(rowOf(junction, 'Name').locator('.field-row__type')).toHaveText('Auto-Number');
    await expect(rowOf(junction, 'Conference__c').locator('.field-row__type')).toHaveText(
      'MasterDetail'
    );
    await expect(rowOf(junction, 'Attendee__c').locator('.field-row__type')).toHaveText(
      'MasterDetail'
    );
    await expect(rowOf(junction, 'Ticket_Price__c').locator('.field-row__type')).toHaveText(
      'Currency(10, 2)'
    );
    await expect(rowOf(junction, 'Checked_In__c').locator('.field-row__type')).toHaveText(
      'Checkbox'
    );
    // Two solid, animated edges leave the junction.
    await expect(page.locator('.react-flow__edge[data-id^="Registration__c-"]')).toHaveCount(2);
    await expectMasterDetail(edgeOf(page, 'Registration__c', 'Conference__c', 'Conference__c'));
    await expectMasterDetail(edgeOf(page, 'Registration__c', 'Attendee__c', 'Attendee__c'));
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test('schema draws a self-lookup hierarchy edge', { tag: '@render' }, async ({ page }) => {
  const errors = await openSchema(page, objectPath('Speaker__c'), 6);
  await expect(page.locator('.object-card__active-badge')).toHaveText('Speaker__c.object-meta.xml');
  const speaker = cardOf(page, 'Speaker__c');
  await expect(rowOf(speaker, 'Mentor__c').locator('.field-row__type')).toHaveText('Lookup');
  await expect(rowOf(speaker, 'Bio__c').locator('.field-row__type')).toHaveText(
    'LongTextArea(5000)'
  );
  // The edge starts and ends on the same object and is a dashed Lookup.
  await expectLookup(edgeOf(page, 'Speaker__c', 'Mentor__c', 'Speaker__c'));
  expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
});

test(
  'schema reaches transitive relationships through a standard object',
  { tag: '@render' },
  async ({ page }) => {
    // Opened from a field of the standard Account (no .object-meta.xml): BFS walks
    // Account -> Attendee -> Registration -> Conference -> Session -> Speaker.
    const errors = await openSchema(
      page,
      'objects/Account/fields/Loyalty_Tier__c.field-meta.xml',
      6
    );
    for (const name of EVENT_CLUSTER) {
      await expect(page.locator(SUCCESS, { hasText: new RegExp(`^${name}$`) })).toHaveCount(1);
    }
    await expect(page.locator('.react-flow__edge')).toHaveCount(7);
    // Standard objects are styled apart from custom ones.
    await expect(cardOf(page, 'Account')).toHaveClass(/object-card--standard/);
    await expect(cardOf(page, 'Conference__c')).toHaveClass(/object-card--custom/);
    // Account has no object file: default text Name row, plus its custom picklist.
    const account = cardOf(page, 'Account');
    await expect(rowOf(account, 'Name').locator('.field-row__type')).toHaveText('Text (255)');
    await expect(rowOf(account, 'Loyalty_Tier__c').locator('.field-row__type')).toHaveText(
      'Picklist'
    );
    // Both Lookups into Account are dashed.
    await expectLookup(edgeOf(page, 'Attendee__c', 'Employer__c', 'Account'));
    await expectLookup(edgeOf(page, 'Session__c', 'Sponsor__c', 'Account'));
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test(
  'schema shows every common field type with its constraints',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openSchema(page, objectPath('Conference__c'), 6);
    const conference = cardOf(page, 'Conference__c');
    await expect(conference.locator('.object-card__subtitle')).toHaveText('Label: Conference');
    const types: Record<string, string> = {
      Name: 'Auto-Number',
      Code__c: 'Text(20)',
      Capacity__c: 'Number(6, 0)',
      Budget__c: 'Currency(16, 2)',
      Early_Bird_Discount__c: 'Percent(5, 2)',
      Start_Date__c: 'Date',
      Doors_Open__c: 'DateTime',
      Keynote_Time__c: 'Time',
      Is_Virtual__c: 'Checkbox',
      Track__c: 'Picklist',
      Audience__c: 'MultiselectPicklist',
      Contact_Email__c: 'Email',
      Contact_Phone__c: 'Phone',
      Website__c: 'Url',
      Summary__c: 'TextArea',
      Agenda__c: 'LongTextArea(32768)',
      Rich_Notes__c: 'Html(32768)',
      Days_Until_Start__c: 'Formula(Number(18, 0))',
      Display_Name__c: 'Formula(Text)',
    };
    for (const [apiName, type] of Object.entries(types)) {
      await expect(rowOf(conference, apiName).locator('.field-row__type')).toHaveText(type);
    }
    // Name + 18 custom fields, no relationship rows on the master.
    await expect(conference.locator('.field-row')).toHaveCount(Object.keys(types).length);
    // Only the External ID field carries the [EXT] tag.
    await expect(conference.locator('.field-row__ext-tag')).toHaveCount(1);
    await expect(rowOf(conference, 'Code__c').locator('.field-row__ext-tag')).toHaveText('[EXT]');
    // Description and help text show in a tooltip on hover.
    await rowOf(conference, 'Code__c').hover();
    const tooltip = page.locator('.field-row__tooltip');
    await expect(tooltip).toContainText('Short unique code used by the registration system.');
    await expect(tooltip).toContainText('Up to 20 characters, no spaces.');
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test(
  'schema draws a Master-Detail-only chain from its leaf',
  { tag: '@render' },
  async ({ page }) => {
    // Subtask -> Task -> Project: opened from the deepest child, BFS walks up both levels.
    const errors = await openSchema(page, objectPath('Subtask__c'), 3);
    for (const name of ['Project__c', 'Task__c', 'Subtask__c']) {
      await expect(page.locator(SUCCESS, { hasText: new RegExp(`^${name}$`) })).toHaveCount(1);
    }
    // The other clusters stay out.
    await expect(page.locator(SUCCESS, { hasText: 'Conference__c' })).toHaveCount(0);
    await expect(page.locator('.object-card__active-badge')).toHaveText(
      'Subtask__c.object-meta.xml'
    );
    await expect(page.locator('.react-flow__edge')).toHaveCount(2);
    await expect(page.locator('.react-flow__edge.animated')).toHaveCount(2);
    await expectMasterDetail(edgeOf(page, 'Task__c', 'Project__c', 'Project__c'));
    await expectMasterDetail(edgeOf(page, 'Subtask__c', 'Task__c', 'Task__c'));
    await expect(
      rowOf(cardOf(page, 'Subtask__c'), 'Hours__c').locator('.field-row__type')
    ).toHaveText('Number(5, 1)');
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test(
  'schema draws an isolated object with no relationships',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openSchema(page, objectPath('Standalone_Note__c'), 1);
    await expect(page.locator(SUCCESS)).toHaveText('Standalone_Note__c');
    await expect(page.locator('.object-card__subtitle')).toHaveText('Label: Standalone Note');
    await expect(page.locator('.object-card__active-badge')).toHaveText(
      'Standalone_Note__c.object-meta.xml'
    );
    const note = cardOf(page, 'Standalone_Note__c');
    await expect(rowOf(note, 'Name').locator('.field-row__type')).toHaveText('Text (255)');
    await expect(rowOf(note, 'Body__c').locator('.field-row__type')).toHaveText(
      'LongTextArea(10000)'
    );
    await expect(rowOf(note, 'Pinned__c').locator('.field-row__type')).toHaveText('Checkbox');
    await expect(page.locator('.react-flow__edge')).toHaveCount(0);
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test('schema rejects a payload with no relationships', { tag: '@guard' }, async ({ page }) => {
  const context = fileContext(PLUGIN, '.object-meta.xml');
  await openPlugin(page, PLUGIN, {
    data: await loadPayload('schema.invalid.json'),
    context,
    fileId: 'schema:invalid',
  });
  await expectErrorBlock(page, ROOT_CLASS, 'Error: Invalid Data', {
    message: INVALID_MESSAGE,
    filePath: context.kind === 'file' ? context.filePath : null,
  });
  await expect(page.locator(SUCCESS)).toHaveCount(0);
  const [report] = await expectSent(page, PLUGIN_ERROR);
  expect(report.payload).toMatchObject({
    category: 'Rendering',
    message: 'Schema data structure is invalid',
  });
});

bootstrapSuite(schema);
liveUpdateSuite(schema);
vibeEditSuite(schema, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe your changes…',
});
