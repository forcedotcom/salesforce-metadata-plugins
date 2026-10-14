/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — flow render, payload-guard, bootstrap, live update, vibe-edit.
 *
 * Render: the real FlowParser runs over a committed .flow-meta.xml; the custom
 * canvas must draw at least one addressable node. Guard: a payload with an
 * empty `nodes` array must surface the invalid-data error block. The shared
 * suites (./suites) cover the bootstrap, live-update, and vibe-edit paths.
 */
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { readOutbox } from '../../shared/host-contract.js';
import { engineResponse, METADATA_ROOT, openAdapterPlugin } from '../helpers/host.js';
import { buildPayload } from '../setup/build-payload.js';
import { clone, loadPayload, openPlugin } from './support.js';
import {
  bootstrapSuite,
  guardSuite,
  liveUpdateSuite,
  vibeEditSuite,
  type PluginCase,
} from './suites.js';

const PLUGIN = 'flow';
const SUCCESS = '.flow-app [data-mv-id]';
const ROOT_CLASS = 'flow-app';
const INVALID_MESSAGE = 'Flow has no elements';

/** One `.flow-meta.xml` variant: file, element cards (id -> label + type) and start-node text. */
const card = (page: Page, id: string) => page.locator(`${SUCCESS}[data-mv-id="${id}"]`);
// Branch labels ("Enterprise", "Run Immediately", ...) are drawn as SVG text on the connectors.
const edgeLabel = (page: Page, text: string) =>
  page.locator('.flow-app svg text').filter({ hasText: new RegExp(`^${text}$`) });
const faultBadges = (page: Page) => page.getByRole('button', { name: /^Fault/ });
// GoTo chips are the "→ Target" pills drawn in place of a connector line.
const goToChips = (page: Page) =>
  page.locator('.flow-app div:has(> span[aria-hidden="true"])').filter({ hasText: '→' });

async function openVariant(page: Page, file: string): Promise<string[]> {
  return openPlugin(page, PLUGIN, await buildPayload(PLUGIN, file));
}

async function expectCards(page: Page, cards: Record<string, [label: string, type: string]>) {
  // Every parsed element gets a card, and nothing else is on the canvas.
  await expect(page.locator(SUCCESS)).toHaveCount(Object.keys(cards).length);
  for (const [id, [label, type]] of Object.entries(cards)) {
    await expect(card(page, id)).toContainText(label);
    // The type line only: a type can be a substring of its label ("Loop" in "Loop Stale Leads").
    await expect(card(page, id).getByText(type, { exact: true })).toHaveCount(1);
  }
}

/** Select the Start card; the sidebar then lists its trigger configuration. */
async function expectStartConfig(page: Page, texts: string[]) {
  await card(page, 'FLOW_START').click();
  // The sidebar is always mounted in a clipped, aria-hidden wrapper; check it is really open.
  const header = page.getByText('Element Details', { exact: true });
  await expect(page.locator('.flow-app div[aria-hidden]').filter({ has: header })).toHaveAttribute(
    'aria-hidden',
    'false'
  );
  await expect(header).toBeInViewport();
  for (const text of texts) {
    await expect(page.locator('.flow-app').getByText(text, { exact: true }).first()).toBeVisible();
  }
}

const flow: PluginCase = {
  id: PLUGIN,
  name: 'Flow',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The decision element's label is drawn on its canvas node.
  relabel: (response, text) => {
    const next = clone(response);
    const nodes = (next.data as { nodes: { id: string; label: string }[] }).nodes;
    const decision = nodes.find((n) => n.id === 'Route_By_Priority');
    if (!decision) {
      throw new Error('flow fixture has no Route_By_Priority decision');
    }
    decision.label = text;
    return next;
  },
  labelAt: SUCCESS,
  invalid: { data: () => loadPayload('flow.invalid.json'), message: INVALID_MESSAGE },
  // Passes validation, then throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { edges: unknown }).edges = {};
    return next;
  },
};

test('flow renders the canvas from a real parse', { tag: '@render' }, async ({ page }) => {
  const payload = await buildPayload(PLUGIN);
  // Pin the key parser output, so a parser change fails here, before the UI.
  expect(payload.data).toMatchObject({
    flowName: 'Route_Support_Case',
    processType: 'AutoLaunchedFlow',
    nodes: expect.arrayContaining([expect.objectContaining({ id: 'FLOW_START', kind: 'start' })]),
    metadata: { nodeCount: 8, edgeCount: 9, decisionCount: 1 },
  });
  expect(payload.selectableNodes).toHaveLength(31);
  const errors = await openPlugin(page, PLUGIN, payload);
  // Every parsed flow element gets an addressable node on the canvas...
  await expect(page.locator(SUCCESS)).toHaveCount(7);
  // ...with the real start and decision elements labelled from the metadata.
  await expect(page.locator(SUCCESS, { hasText: 'Route Support Case' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'Route by Priority' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test(
  'flow renders a screen flow: screens, decision with GoTo, get/create records, fault path',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openVariant(page, 'Screen_Case_Intake.flow-meta.xml');
    await expectCards(page, {
      FLOW_START: ['Screen Case Intake', 'Start'],
      Case_Details: ['Case Details', 'Screen'],
      Set_Case_Defaults: ['Set Case Defaults', 'Assignment'],
      Check_Priority: ['Check Priority', 'Decision'],
      Get_Open_Cases: ['Get Open Cases', 'Get Records'],
      Duplicate_Warning: ['Duplicate Warning', 'Screen'],
      Create_Case: ['Create Case', 'Create Records'],
      Post_To_Chatter: ['Post to Chatter', 'Action'],
      Confirmation: ['Confirmation', 'Screen'],
      Show_Error: ['Show Error', 'Screen'],
    });
    // Create Case and Get Open Cases both route faults to the Show Error screen.
    await expect(faultBadges(page)).toHaveCount(2);
    // The "Missing Subject" outcome jumps back to the first screen as a GoTo chip.
    await expect(goToChips(page)).toHaveCount(1);
    await expect(goToChips(page)).toContainText('Missing Subject: Case Details');
    await expectStartConfig(page, ['Screen Flow']);
    expect(errors).toEqual([]);
  }
);

test(
  'flow renders a before-save record-triggered flow with entry conditions',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openVariant(page, 'Account_Before_Save_Defaults.flow-meta.xml');
    await expectCards(page, {
      FLOW_START: ['Account Before Save Defaults', 'Start'],
      Segment_By_Employees: ['Segment by Employees', 'Decision'],
      Set_Enterprise_Rating: ['Set Enterprise Rating', 'Assignment'],
      Set_Mid_Market_Rating: ['Set Mid Market Rating', 'Assignment'],
      Set_Default_Rating: ['Set Default Rating', 'Assignment'],
    });
    // Two named outcomes plus the renamed default outcome.
    for (const outcome of ['Enterprise', 'Mid Market', 'Small Business']) {
      await expect(edgeLabel(page, outcome)).toHaveCount(1);
    }
    await expect(faultBadges(page)).toHaveCount(0);
    await expectStartConfig(page, [
      'Autolaunched Flow',
      'RecordBeforeSave',
      'Account',
      'CreateAndUpdate',
      'Entry Conditions',
      'NumberOfEmployees',
    ]);
    expect(errors).toEqual([]);
  }
);

test(
  'flow renders an after-save record-triggered flow with a scheduled path and faults',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openVariant(page, 'Opportunity_After_Save_Followup.flow-meta.xml');
    await expectCards(page, {
      FLOW_START: ['Opportunity After Save Followup', 'Start'],
      Is_Closed_Won: ['Is Closed Won', 'Decision'],
      Notify_Account_Owner: ['Notify Account Owner', 'Action'],
      Create_Onboarding_Task: ['Create Onboarding Task', 'Create Records'],
      Log_Failure: ['Log Failure', 'Create Records'],
      Flag_Needs_Followup: ['Flag Needs Follow-up', 'Update Records'],
    });
    // Start fans out into the immediate path and the scheduled path.
    for (const path of ['Run Immediately', 'Follow Up After Close']) {
      await expect(edgeLabel(page, path)).toHaveCount(1);
    }
    await expect(faultBadges(page)).toHaveCount(2);
    await expectStartConfig(page, [
      'Autolaunched Flow',
      'RecordAfterSave',
      'Opportunity',
      'CreateAndUpdate',
      'Entry Conditions',
    ]);
    expect(errors).toEqual([]);
  }
);

test(
  'flow renders a scheduled-triggered flow with a loop, sort and delete',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openVariant(page, 'Scheduled_Stale_Lead_Cleanup.flow-meta.xml');
    await expectCards(page, {
      FLOW_START: ['Scheduled Stale Lead Cleanup', 'Start'],
      Get_Stale_Leads: ['Get Stale Leads', 'Get Records'],
      Sort_Oldest_First: ['Sort Oldest First', 'Collection'],
      Loop_Stale_Leads: ['Loop Stale Leads', 'Loop'],
      Add_To_Delete_Collection: ['Add to Delete Collection', 'Assignment'],
      Any_To_Delete: ['Any To Delete', 'Decision'],
      Delete_Stale_Leads: ['Delete Stale Leads', 'Delete Records'],
      Email_Admin_On_Failure: ['Email Admin on Failure', 'Action'],
    });
    // Loop bracket chips for the body and the exit path.
    await expect(page.getByText('For Each', { exact: true })).toHaveCount(1);
    await expect(page.getByText('After Last', { exact: true })).toHaveCount(1);
    // Get Stale Leads and Delete Stale Leads both fault to the admin email.
    await expect(faultBadges(page)).toHaveCount(2);
    await expectStartConfig(page, ['Scheduled', 'Daily', '2026-01-05', '02:00:00.000Z']);
    expect(errors).toEqual([]);
  }
);

test(
  'flow renders a platform-event-triggered flow and a fault that falls through as a GoTo',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openVariant(page, 'Order_Shipped_Event_Handler.flow-meta.xml');
    await expectCards(page, {
      FLOW_START: ['Order Shipped Event Handler', 'Start'],
      Get_Order: ['Get Order', 'Get Records'],
      Order_Found: ['Order Found', 'Decision'],
      Send_Tracking_Email: ['Send Tracking Email', 'Action'],
      Update_Order_Status: ['Update Order Status', 'Update Records'],
    });
    // The email's fault target is also its success target, so it draws as a GoTo chip.
    await expect(faultBadges(page)).toHaveCount(1);
    await expect(goToChips(page)).toHaveCount(1);
    await expect(goToChips(page)).toContainText('Update Order Status');
    await expectStartConfig(page, ['Autolaunched Flow', 'PlatformEvent', 'Order_Shipped__e']);
    expect(errors).toEqual([]);
  }
);

test(
  'flow renders an autolaunched flow with wait, subflow, custom error, rollback and GoTo',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openVariant(page, 'Autolaunched_Invoice_Followup.flow-meta.xml');
    await expectCards(page, {
      FLOW_START: ['Autolaunched Invoice Followup', 'Start'],
      Update_Invoice_Status: ['Update Invoice Status', 'Update Records'],
      Roll_Back_Changes: ['Roll Back Changes', 'Roll Back'],
      Wait_For_Payment: ['Wait for Payment', 'Wait'],
      Reminder_Limit_Reached: ['Reminder Limit Reached', 'Decision'],
      Send_Reminder: ['Send Reminder', 'Subflow'],
      Mark_Reminder_Sent: ['Mark Reminder Sent', 'Assignment'],
      Too_Many_Reminders: ['Too Many Reminders', 'Custom Error'],
    });
    // Wait event and default path, then the decision's outcomes.
    for (const label of [
      'Payment Received',
      'Default Path',
      'Limit Reached',
      'Send Another Reminder',
    ]) {
      await expect(edgeLabel(page, label)).toHaveCount(1);
    }
    // Update Invoice Status faults to the rollback; the reminder loops back to the wait via GoTo.
    await expect(faultBadges(page)).toHaveCount(1);
    await expect(goToChips(page)).toHaveCount(1);
    await expect(goToChips(page)).toContainText('Wait for Payment');
    await expectStartConfig(page, ['Autolaunched Flow']);
    // No trigger rows: the start note says it runs on launch.
    await expect(page.locator('.flow-app').getByText('Trigger', { exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  }
);

guardSuite(flow);
bootstrapSuite(flow);
liveUpdateSuite(flow);
vibeEditSuite(flow, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe the change you want…',
  // TODO: flow bug. Each same-file update redraws the canvas and drops the
  // selected-element highlight marks (select mode and the panel survive; the
  // selected data-mv-id set comes back empty). Once fixed, remove
  // `redrawsOnUpdate` so the shared 'same-file update: select mode and
  // selection kept' test runs for flow.
  redrawsOnUpdate: true,
});

test('flow renders through the real web adapter (smoke)', { tag: '@render' }, async ({ page }) => {
  const filePath = path.join(METADATA_ROOT, 'flow', 'Route_Support_Case.flow-meta.xml');
  const response = await engineResponse(filePath, 'flow:smoke');
  const { frame, errors } = await openAdapterPlugin(page, PLUGIN, response);
  await expect(frame.locator(SUCCESS).first()).toBeVisible();
  expect(errors).toEqual([]);
  expect((await readOutbox(page)).map((m) => m.type)).toEqual(['REQUEST_PLUGIN_DATA']);
});
