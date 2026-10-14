/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — permissionset render, payload-guard, bootstrap, live update, vibe-edit.
 *
 * Render: the real PermissionSetParser runs over a committed
 * .permissionset-meta.xml; the grant list must draw at least one row. Guard: a
 * payload missing `apiName` must surface the invalid-data error block. The
 * shared suites (./suites) cover the bootstrap, live-update, and vibe-edit
 * paths.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { test, expect, type Frame, type Locator } from '@playwright/test';
import { buildPayload } from '../setup/build-payload.js';
import { clone, loadPayload, openPlugin } from './support.js';
import {
  bootstrapSuite,
  guardSuite,
  liveUpdateSuite,
  vibeEditSuite,
  type PluginCase,
} from './suites.js';

const PLUGIN = 'permissionset';
const SUCCESS = '.permissionset-app li[data-mv-id]';
const ROOT_CLASS = 'permissionset-app';
const INVALID_MESSAGE = 'Permission set data is missing required "apiName"';

const permissionset: PluginCase = {
  id: PLUGIN,
  name: 'PermissionSet',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The permission set's label heads the page.
  relabel: (response, text) => {
    const next = clone(response);
    (next.data as { label: string }).label = text;
    return next;
  },
  labelAt: '.permissionset-app h1',
  invalid: { data: () => loadPayload('permissionset.invalid.json'), message: INVALID_MESSAGE },
  // An object where the label text goes: React throws rendering it (caught by
  // the ErrorBoundary). A malformed grant list would throw before the boundary.
  crash: (response) => {
    const next = clone(response);
    (next.data as { label: unknown }).label = { e2e: true };
    return next;
  },
};

test('permissionset renders the grants from a real parse', { tag: '@render' }, async ({ page }) => {
  const payload = await buildPayload(PLUGIN);
  // Pin the key parser output, so a parser change fails here, before the UI.
  expect(payload.data).toMatchObject({
    apiName: 'Sales_Manager',
    label: 'Sales Manager',
    objectPermissions: [{ object: 'Account', allowRead: true, allowDelete: false }],
    apexClassAccesses: [{ name: 'AccountService', enabled: true }],
    metadata: { objectCount: 1, fieldCount: 1, userPermissionCount: 1, apexClassCount: 1 },
  });
  expect(payload.selectableNodes).toHaveLength(13);
  const { frame, errors } = await openPlugin(page, PLUGIN, payload);
  // The page view is headed by the parsed permission-set name...
  await expect(frame.locator('.permissionset-app h1[data-mv-id]')).toHaveText('Sales Manager');
  // ...and lists every parsed grant, each labelled from the metadata.
  await expect(frame.locator(SUCCESS)).toHaveCount(6);
  await expect(frame.locator(SUCCESS, { hasText: 'AccountService' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

/**
 * Variant fixtures (all real-parse): one @render test each, over a different
 * shape of retrieved `.permissionset-meta.xml`. Only ENABLED grants draw in the
 * flat lists, so the disabled entries in each file must NOT appear.
 */

/** CRUD ticks per object row, `Create Read Edit Delete ViewAll ModifyAll ViewAllFields` as `Y`/`-`. */
async function objectGrid(frame: Frame): Promise<Record<string, string>> {
  const rows = await frame.locator('tr[data-mv-id]').evaluateAll((trs) =>
    trs.map((tr) => {
      const cells = [...tr.querySelectorAll(':scope > td')];
      const name = cells[0].querySelector('[aria-hidden="true"]')?.nextElementSibling?.textContent;
      return [
        name ?? '',
        cells
          .slice(1)
          .map((c) => {
            // Read the state explicitly: an empty or unknown cell must fail, not count as granted.
            const text = c.textContent?.trim() ?? '';
            if (text.endsWith('Not granted')) {
              return '-';
            }
            if (text.endsWith('Granted')) {
              return 'Y';
            }
            throw new Error(`object grid cell has no granted state: "${text}"`);
          })
          .join(''),
      ];
    })
  );
  return Object.fromEntries(rows);
}

/** Expand an object row and return its nested field / tab / record-type body. */
async function expandObject(frame: Frame, object: string): Promise<Locator> {
  const id = `object-nested-objectPermissions-${object}`;
  await frame.locator(`button[aria-controls="${id}"]`).click();
  const body = frame.locator(`#${id}`);
  await expect(body).toBeVisible();
  return body;
}

const FIXTURES = fileURLToPath(new URL('../fixtures/metadata/permissionset/', import.meta.url));

/**
 * Precondition for "this disabled grant is not drawn": the fixture really
 * holds it. Delete the entry from the XML and the absence check would still
 * pass, so this fails first.
 */
async function expectInFixture(file: string, names: string[]): Promise<void> {
  const xml = await readFile(`${FIXTURES}${file}`, 'utf8');
  for (const name of names) {
    expect(xml, `${file} must still hold the disabled "${name}"`).toContain(`>${name}<`);
  }
}

const chip = (frame: Frame, title: string, count: number) =>
  frame.getByRole('button', { name: `Go to ${title}, ${count} ${count === 1 ? 'item' : 'items'}` });

const region = (frame: Frame, title: string) =>
  frame.getByRole('region', { name: new RegExp(`^${title}`) });

const sectionTitles = (frame: Frame) => frame.locator('main h3');

test(
  'permissionset renders a large admin set across every grant category',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(
      page,
      PLUGIN,
      await buildPayload(PLUGIN, 'Platform_Admin_Access.permissionset-meta.xml')
    );
    await expect(frame.locator('.permissionset-app h1[data-mv-id]')).toHaveText(
      'Platform Admin Access'
    );
    await expect(
      frame.getByText('Full administrative access for the platform operations team.')
    ).toBeVisible();
    // No license and no session activation: neither is drawn.
    await expect(frame.getByText('License:')).toHaveCount(0);
    await expect(frame.getByText('Session activated')).toHaveCount(0);

    // Every populated category gets a "Contains" chip and a section, in the fixed security order.
    for (const [title, count] of [
      ['Object Settings', 12],
      ['Apex Class Access', 4],
      ['Visualforce Page Access', 2],
      ['Flow Access', 3],
      ['Custom Permissions', 3],
      ['Custom Metadata Types', 3],
      ['Custom Setting Definitions', 2],
      ['External Data Sources', 2],
      ['System Permissions', 12],
      ['Assigned Apps', 4],
    ] as const) {
      await expect(chip(frame, title, count)).toBeVisible();
    }
    await expect(sectionTitles(frame)).toHaveText([
      /^Object Settings\s*12$/,
      /^Apex Class Access\s*4$/,
      /^Visualforce Page Access\s*2$/,
      /^Flow Access\s*3$/,
      /^Custom Permissions\s*3$/,
      /^Custom Metadata Types\s*3$/,
      /^Custom Setting Definitions\s*2$/,
      /^External Data Sources\s*2$/,
      /^System Permissions\s*12$/,
      /^Assigned Apps\s*4$/,
    ]);

    // Object permissions: a spread of CRUD / view-all / modify-all combinations.
    const grid = await objectGrid(frame);
    expect(Object.keys(grid)).toHaveLength(12);
    expect(grid).toMatchObject({
      Account: 'YYYYYYY',
      Case: 'YYYYYYY',
      Contact: 'YYYY--Y',
      Lead: 'YYYY---',
      Opportunity: 'YYY-Y-Y',
      Product2: '-Y-----',
      Order: '-YY----',
      Audit_Log__c: '-Y--Y-Y',
    });

    // Nested field-level security, tab visibility and record types, read-only vs editable.
    const account = await expandObject(frame, 'Account');
    await expect(account.getByRole('button', { name: /Field Permissions/ })).toContainText('4');
    await expect(
      account.locator('[data-mv-id]', { hasText: 'Read for AnnualRevenue:' })
    ).toContainText('Edit for AnnualRevenue: Not granted');
    await expect(account.locator('[data-mv-id]', { hasText: 'Read for Industry:' })).toContainText(
      'Edit for Industry: Granted'
    );
    await expect(account.locator('[data-mv-id]', { hasText: 'Partner' })).toContainText('Visible');
    await expect(account.getByRole('button', { name: /Tab Settings/ })).toBeVisible();
    const lead = await expandObject(frame, 'Lead');
    await expect(lead).toContainText('None');
    const contact = await expandObject(frame, 'Contact');
    await expect(contact).toContainText('Available');
    const caseBody = await expandObject(frame, 'Case');
    await expect(caseBody.locator('[data-mv-id]', { hasText: 'Problem' })).toContainText('Hidden');

    // Flat lists: enabled grants only, sorted by API name.
    await expect(region(frame, 'Apex Class Access').locator('li')).toHaveText([
      'AccountService',
      'InvoiceController',
      'OpportunityTriggerHandler',
      'ProjectScheduler',
    ]);
    await expect(region(frame, 'Visualforce Page Access').locator('li')).toHaveText([
      'AccountView',
      'InvoicePDF',
    ]);
    await expect(region(frame, 'Flow Access').locator('li')).toHaveText([
      'Invoice_Approval',
      'Nightly_Cleanup',
      'Onboarding_Wizard',
    ]);
    await expect(region(frame, 'Custom Permissions').locator('li')).toHaveText([
      'ApproveDeals',
      'BypassValidation',
      'ExportAuditTrail',
    ]);
    await expect(region(frame, 'Custom Metadata Types').locator('li')).toHaveText([
      'Feature_Flags__mdt',
      'Routing_Rule__mdt',
      'Tax_Rate__mdt',
    ]);
    await expect(region(frame, 'Custom Setting Definitions').locator('li')).toHaveText([
      'Integration_Config__c',
      'Org_Settings__c',
    ]);
    await expect(region(frame, 'External Data Sources').locator('li')).toHaveText([
      'Data_Warehouse',
      'ERP_Gateway',
    ]);
    await expect(region(frame, 'Assigned Apps').locator('li')).toHaveText([
      'Billing_Console',
      'standard__Platform',
      'standard__Sales',
      'standard__Service',
    ]);
    // System permissions lead with the friendly label, API name trailing.
    const systemPerms = region(frame, 'System Permissions').locator('li');
    await expect(systemPerms).toHaveCount(12);
    await expect(systemPerms.filter({ hasText: 'Modify All Data' })).toContainText(
      '(ModifyAllData)'
    );
    await expect(systemPerms.filter({ hasText: 'API Enabled' })).toContainText('(ApiEnabled)');
    await expect(systemPerms.filter({ hasText: 'Run Flow' })).toContainText('(RunFlow)');

    await expectInFixture('Platform_Admin_Access.permissionset-meta.xml', [
      'LegacyBatchJob',
      'RetiredDashboard',
      'ManageBilling',
      'BulkApiHardDelete',
      'standard__Marketing',
    ]);
    // Disabled grants (enabled=false / visible=false) are left out.
    for (const hidden of [
      'LegacyBatchJob',
      'RetiredDashboard',
      'ManageBilling',
      'BulkApiHardDelete',
      'standard__Marketing',
    ]) {
      await expect(frame.getByText(hidden)).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  }
);

test(
  'permissionset renders a licensed service set with agent, presence and routing grants',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(
      page,
      PLUGIN,
      await buildPayload(PLUGIN, 'Service_Console_Agent.permissionset-meta.xml')
    );
    await expect(frame.locator('.permissionset-app h1[data-mv-id]')).toHaveText(
      'Service Console Agent'
    );
    // License is shown; hasActivationRequired=false means no session chip.
    await expect(frame.getByText(/^License:\s*Salesforce$/)).toBeVisible();
    await expect(frame.getByText('Session activated')).toHaveCount(0);
    await expect(frame.getByText('Service Cloud agent toolkit')).toBeVisible();

    await expect(sectionTitles(frame)).toHaveText([
      /^Object Settings\s*4$/,
      /^Flow Access\s*1$/,
      /^Agent Access\s*2$/,
      /^Custom Permissions\s*1$/,
      /^External Credential Principal Access\s*2$/,
      /^Service Presence Status Access\s*2$/,
      /^Email Routing Address Access\s*2$/,
      /^Generative Computing Summary Access\s*1$/,
      /^System Permissions\s*4$/,
      /^Assigned Apps\s*2$/,
    ]);
    await expect(chip(frame, 'Agent Access', 2)).toBeVisible();
    await expect(chip(frame, 'Email Routing Address Access', 2)).toBeVisible();

    await expect(region(frame, 'Agent Access').locator('li')).toHaveText([
      'Order_Status_Agent',
      'Service_Concierge',
    ]);
    await expectInFixture('Service_Console_Agent.permissionset-meta.xml', ['On_Break']);
    // On_Break is enabled=false, so only the two enabled statuses draw.
    await expect(region(frame, 'Service Presence Status Access').locator('li')).toHaveText([
      'Available_Chat',
      'Available_Phone',
    ]);
    await expect(frame.getByText('On_Break')).toHaveCount(0);
    await expect(region(frame, 'Email Routing Address Access').locator('li')).toHaveText([
      'Billing_Inbox',
      'Support_Inbox',
    ]);
    await expect(region(frame, 'External Credential Principal Access').locator('li')).toHaveText([
      'Telephony_Credential/Agent_Principal',
      'Zendesk_Legacy/Integration_Principal',
    ]);
    await expect(region(frame, 'Generative Computing Summary Access').locator('li')).toHaveText([
      'Case_Summary_Config',
    ]);
    await expect(region(frame, 'Assigned Apps').locator('li')).toHaveText([
      'standard__LightningService',
      'standard__Service',
    ]);

    expect(await objectGrid(frame)).toEqual({
      Case: 'YYY----',
      Contact: '-YY----',
      Entitlement: '-Y-----',
      Knowledge__kav: '-Y-----',
    });
    const caseBody = await expandObject(frame, 'Case');
    await expect(caseBody.locator('[data-mv-id]', { hasText: 'Read for Origin:' })).toContainText(
      'Edit for Origin: Not granted'
    );
    await expect(caseBody.locator('[data-mv-id]', { hasText: 'Read for Priority:' })).toContainText(
      'Edit for Priority: Granted'
    );
    await expect(caseBody.locator('[data-mv-id]', { hasText: 'Support' })).toContainText('Visible');
    expect(errors).toEqual([]);
  }
);

test(
  'permissionset renders a session-activated set with its license and activation chip',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(
      page,
      PLUGIN,
      await buildPayload(PLUGIN, 'Session_Elevated_Data_Export.permissionset-meta.xml')
    );
    // The label (not the file name) heads the page.
    await expect(frame.locator('.permissionset-app h1[data-mv-id]')).toHaveText(
      'Session Elevated Data Export'
    );
    await expect(frame.getByText(/^License:\s*Salesforce$/)).toBeVisible();
    await expect(frame.getByText('Session activated')).toBeVisible();
    await expect(
      frame.getByRole('button', { name: 'More about session activation' })
    ).toBeVisible();
    await expect(
      frame.getByText('Temporary elevated access for compliance exports.')
    ).toBeVisible();

    await expect(sectionTitles(frame)).toHaveText([
      /^Object Settings\s*3$/,
      /^Apex Class Access\s*1$/,
      /^Flow Access\s*1$/,
      /^Custom Permissions\s*1$/,
      /^System Permissions\s*3$/,
    ]);
    expect(await objectGrid(frame)).toEqual({
      Account: '-Y--Y-Y',
      Audit_Log__c: '-Y--Y-Y',
      Contact: '-Y--Y-Y',
    });
    const account = await expandObject(frame, 'Account');
    await expect(
      account.locator('[data-mv-id]', { hasText: 'Read for AnnualRevenue:' })
    ).toContainText('Edit for AnnualRevenue: Not granted');
    await expect(region(frame, 'Apex Class Access').locator('li')).toHaveText([
      'ComplianceExporter',
    ]);
    await expect(region(frame, 'Flow Access').locator('li')).toHaveText([
      'Session_Activation_Flow',
    ]);
    await expect(region(frame, 'Custom Permissions').locator('li')).toHaveText([
      'RunComplianceExport',
    ]);
    await expect(region(frame, 'System Permissions').locator('li')).toHaveText([
      /Export Reports.*ExportReport/,
      /View All Data.*ViewAllData/,
      /View Encrypted Data.*ViewEncryptedData/,
    ]);
    expect(errors).toEqual([]);
  }
);

test(
  'permissionset renders a single-category set with no empty sections',
  { tag: '@render' },
  async ({ page }) => {
    const payload = await buildPayload(PLUGIN, 'API_Integration_User.permissionset-meta.xml');
    // Precondition for the "nothing else is drawn" checks below: the parse has
    // grants in no other category, so their absence is meaningful.
    expect(payload.data).toMatchObject({
      objectPermissions: [],
      fieldPermissions: [],
      tabSettings: [],
      apexClassAccesses: [],
      apexPageAccesses: [],
      customPermissions: [],
      applicationVisibilities: [],
    });
    const { frame, errors } = await openPlugin(page, PLUGIN, payload);
    await expect(frame.locator('.permissionset-app h1[data-mv-id]')).toHaveText(
      'API Integration User'
    );
    // No description, license or activation: none of those are drawn.
    await expect(frame.getByText('License:')).toHaveCount(0);
    await expect(frame.getByText('Session activated')).toHaveCount(0);

    // Only System Permissions exists: one chip, one section, no empty-state boxes.
    await expect(chip(frame, 'System Permissions', 4)).toBeVisible();
    await expect(frame.locator('nav button')).toHaveCount(1);
    await expect(sectionTitles(frame)).toHaveText([/^System Permissions\s*4$/]);
    await expect(frame.getByText('Showing all 1 sections')).toBeAttached();
    await expect(frame.getByRole('region')).toHaveCount(1);
    await expect(frame.locator('tr[data-mv-id]')).toHaveCount(0);
    await expect(frame.getByText('This permission set has no grants.')).toHaveCount(0);
    await expect(frame.getByText('None granted')).toHaveCount(0);

    await expectInFixture('API_Integration_User.permissionset-meta.xml', ['ViewEventLogFiles']);
    // ViewEventLogFiles is enabled=false, so four of the five rows draw.
    const rows = region(frame, 'System Permissions').locator('li');
    await expect(rows).toHaveText([
      /API Enabled.*ApiEnabled/,
      /API User Only.*ApiUserOnly/,
      /Password Never Expires.*PasswordNeverExpires/,
      /View Setup and Configuration.*ViewSetup/,
    ]);
    await expect(frame.getByText('ViewEventLogFiles')).toHaveCount(0);
    expect(errors).toEqual([]);
  }
);

test(
  'permissionset renders object-setting edge cases: synthetic rows, none tabs, hidden record types',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(
      page,
      PLUGIN,
      await buildPayload(PLUGIN, 'Field_Service_Dispatcher.permissionset-meta.xml')
    );
    await expect(frame.locator('.permissionset-app h1[data-mv-id]')).toHaveText(
      'Field Service Dispatcher'
    );
    await expectInFixture('Field_Service_Dispatcher.permissionset-meta.xml', ['DispatchOptimizer']);
    // Only Object Settings and Assigned Apps; the lone class grant is disabled, so no Apex section.
    await expect(sectionTitles(frame)).toHaveText([/^Object Settings\s*5$/, /^Assigned Apps\s*1$/]);
    await expect(frame.getByText('DispatchOptimizer')).toHaveCount(0);

    // Real rows first (sorted), then synthetic rows for objects only referenced by a
    // field (Location) or a non-object tab (Dispatch_Console), drawn with no grants.
    const grid = await objectGrid(frame);
    expect(Object.keys(grid)).toEqual([
      'Asset',
      'ServiceAppointment',
      'WorkOrder',
      'Location',
      'Dispatch_Console',
    ]);
    expect(grid).toEqual({
      Asset: '-------',
      ServiceAppointment: 'YYYYY--',
      WorkOrder: 'YYY----',
      Location: '-------',
      Dispatch_Console: '-------',
    });

    const asset = await expandObject(frame, 'Asset');
    await expect(asset).toContainText('None');
    const workOrder = await expandObject(frame, 'WorkOrder');
    await expect(workOrder.locator('[data-mv-id]', { hasText: 'Read for Cost__c:' })).toContainText(
      'Edit for Cost__c: Not granted'
    );
    await expect(workOrder.locator('[data-mv-id]', { hasText: 'Read for Status:' })).toContainText(
      'Edit for Status: Granted'
    );
    await expect(workOrder.locator('[data-mv-id]', { hasText: 'Repair' })).toContainText('Visible');
    await expect(workOrder.locator('[data-mv-id]', { hasText: 'Install' })).toContainText('Hidden');
    const location = await expandObject(frame, 'Location');
    await expect(location.locator('[data-mv-id]', { hasText: 'Read for Latitude:' })).toBeVisible();
    await expect(location.locator('[data-mv-id]', { hasText: 'Warehouse' })).toContainText(
      'Visible'
    );
    const console_ = await expandObject(frame, 'Dispatch_Console');
    await expect(console_.getByRole('button', { name: /Tab Settings/ })).toBeVisible();
    await expect(console_).toContainText('Visible');
    await expect(region(frame, 'Assigned Apps').locator('li')).toHaveText(['Field_Service']);
    expect(errors).toEqual([]);
  }
);

test(
  'permissionset with only disabled grants says it has no grants',
  { tag: '@render' },
  async ({ page }) => {
    const payload = await buildPayload(PLUGIN, 'Empty_Grants.permissionset-meta.xml');
    // Precondition: the file does carry a grant (disabled; the parser already
    // drops the disabled Apex class). Without this, an empty fixture would
    // pass the same way.
    expect(payload.data).toMatchObject({
      userPermissions: [{ name: 'ViewEventLogFiles', enabled: false }],
      apexClassAccesses: [],
      objectPermissions: [],
    });
    await expectInFixture('Empty_Grants.permissionset-meta.xml', ['RetiredService']);
    const { frame, errors } = await openPlugin(page, PLUGIN, payload);
    await expect(frame.locator('.permissionset-app h1[data-mv-id]')).toHaveText('Empty Grants');
    await expect(
      frame.getByRole('status').filter({ hasText: 'This permission set has no grants.' })
    ).toBeVisible();
    // Nothing to jump to and no section boxes; the disabled grants stay hidden.
    await expect(frame.getByText('Showing all 0 sections')).toBeAttached();
    await expect(frame.locator('nav button')).toHaveCount(0);
    await expect(frame.getByRole('region')).toHaveCount(0);
    await expect(frame.getByText('None granted')).toHaveCount(0);
    await expect(frame.getByText('ViewEventLogFiles')).toHaveCount(0);
    await expect(frame.getByText('RetiredService')).toHaveCount(0);
    expect(errors).toEqual([]);
  }
);

test(
  'permissionset search with no hits says no permissions match, not "no grants"',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
    await expect(frame.locator(SUCCESS)).toHaveCount(6);
    await frame.getByPlaceholder('Search by keyword or permission…').fill('zzz-no-such-grant');
    await expect(
      frame.getByRole('status').filter({ hasText: 'No permissions match “zzz-no-such-grant”.' })
    ).toBeVisible();
    await expect(frame.getByText('This permission set has no grants.')).toHaveCount(0);
    expect(errors).toEqual([]);
  }
);

guardSuite(permissionset);
bootstrapSuite(permissionset);
liveUpdateSuite(permissionset);
vibeEditSuite(permissionset, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe your changes…',
});
