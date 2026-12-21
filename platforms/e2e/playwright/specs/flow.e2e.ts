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
import { test, expect, type Frame, type Page } from '@playwright/test';
import { buildPayload } from '../setup/build-payload.js';
import { clone, loadPayload, openPlugin } from './support.js';
import {
  bootstrapSuite,
  guardSuite,
  liveUpdateSuite,
  vibeEditSuite,
  type PluginCase,
} from './suites.js';
import { expectFlowRendered } from '../../shared/assertions/flow.js';
import { flowCase } from '../../shared/cases/flow.js';

const { id: PLUGIN, success: SUCCESS, rootClass: ROOT_CLASS } = flowCase;

const INVALID_MESSAGE = 'Flow has no elements';

/** One `.flow-meta.xml` variant: file, element cards (id -> label + type) and start-node text. */
const card = (frame: Frame, id: string) => frame.locator(`${SUCCESS}[data-mv-id="${id}"]`);
// Branch labels ("Enterprise", "Run Immediately", ...) are drawn as SVG text on the connectors.
const edgeLabel = (frame: Frame, text: string) =>
  frame.locator('.flow-app svg text').filter({ hasText: new RegExp(`^${text}$`) });
const faultBadges = (frame: Frame) => frame.getByRole('button', { name: /^Fault/ });
// GoTo chips are the "→ Target" pills drawn in place of a connector line.
const goToChips = (frame: Frame) =>
  frame.locator('.flow-app div:has(> span[aria-hidden="true"])').filter({ hasText: '→' });

async function openVariant(page: Page, file: string): Promise<{ frame: Frame; errors: string[] }> {
  return openPlugin(page, PLUGIN, await buildPayload(PLUGIN, file));
}

async function expectCards(frame: Frame, cards: Record<string, [label: string, type: string]>) {
  // Every parsed element gets a card, and nothing else is on the canvas.
  await expect(frame.locator(SUCCESS)).toHaveCount(Object.keys(cards).length);
  for (const [id, [label, type]] of Object.entries(cards)) {
    await expect(card(frame, id)).toContainText(label);
    // The type line only: a type can be a substring of its label ("Loop" in "Loop Stale Leads").
    await expect(card(frame, id).getByText(type, { exact: true })).toHaveCount(1);
  }
}

/** Select the Start card; the sidebar then lists its trigger configuration. */
async function expectStartConfig(frame: Frame, texts: string[]) {
  await card(frame, 'FLOW_START').click();
  // The sidebar is always mounted in a clipped, aria-hidden wrapper; check it is really open.
  const header = frame.getByText('Element Details', { exact: true });
  await expect(frame.locator('.flow-app div[aria-hidden]').filter({ has: header })).toHaveAttribute(
    'aria-hidden',
    'false'
  );
  await expect(header).toBeInViewport();
  for (const text of texts) {
    await expect(frame.locator('.flow-app').getByText(text, { exact: true }).first()).toBeVisible();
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
  const { frame, errors } = await openPlugin(page, PLUGIN, payload);
  await expectFlowRendered(frame);
  expect(errors).toEqual([]);
});

test(
  'flow renders a screen flow: screens, decision with GoTo, get/create records, fault path',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openVariant(page, 'Screen_Case_Intake.flow-meta.xml');
    await expectCards(frame, {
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
    await expect(faultBadges(frame)).toHaveCount(2);
    // The "Missing Subject" outcome jumps back to the first screen as a GoTo chip.
    await expect(goToChips(frame)).toHaveCount(1);
    await expect(goToChips(frame)).toContainText('Missing Subject: Case Details');
    await expectStartConfig(frame, ['Screen Flow']);
    expect(errors).toEqual([]);
  }
);

test(
  'flow renders a before-save record-triggered flow with entry conditions',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openVariant(page, 'Account_Before_Save_Defaults.flow-meta.xml');
    await expectCards(frame, {
      FLOW_START: ['Account Before Save Defaults', 'Start'],
      Segment_By_Employees: ['Segment by Employees', 'Decision'],
      Set_Enterprise_Rating: ['Set Enterprise Rating', 'Assignment'],
      Set_Mid_Market_Rating: ['Set Mid Market Rating', 'Assignment'],
      Set_Default_Rating: ['Set Default Rating', 'Assignment'],
    });
    // Two named outcomes plus the renamed default outcome.
    for (const outcome of ['Enterprise', 'Mid Market', 'Small Business']) {
      await expect(edgeLabel(frame, outcome)).toHaveCount(1);
    }
    await expect(faultBadges(frame)).toHaveCount(0);
    await expectStartConfig(frame, [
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
    const { frame, errors } = await openVariant(
      page,
      'Opportunity_After_Save_Followup.flow-meta.xml'
    );
    await expectCards(frame, {
      FLOW_START: ['Opportunity After Save Followup', 'Start'],
      Is_Closed_Won: ['Is Closed Won', 'Decision'],
      Notify_Account_Owner: ['Notify Account Owner', 'Action'],
      Create_Onboarding_Task: ['Create Onboarding Task', 'Create Records'],
      Log_Failure: ['Log Failure', 'Create Records'],
      Flag_Needs_Followup: ['Flag Needs Follow-up', 'Update Records'],
    });
    // Start fans out into the immediate path and the scheduled path.
    for (const path of ['Run Immediately', 'Follow Up After Close']) {
      await expect(edgeLabel(frame, path)).toHaveCount(1);
    }
    await expect(faultBadges(frame)).toHaveCount(2);
    await expectStartConfig(frame, [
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
    const { frame, errors } = await openVariant(page, 'Scheduled_Stale_Lead_Cleanup.flow-meta.xml');
    await expectCards(frame, {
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
    await expect(frame.getByText('For Each', { exact: true })).toHaveCount(1);
    await expect(frame.getByText('After Last', { exact: true })).toHaveCount(1);
    // Get Stale Leads and Delete Stale Leads both fault to the admin email.
    await expect(faultBadges(frame)).toHaveCount(2);
    await expectStartConfig(frame, ['Scheduled', 'Daily', '2026-01-05', '02:00:00.000Z']);
    expect(errors).toEqual([]);
  }
);

test(
  'flow renders a platform-event-triggered flow and a fault that falls through as a GoTo',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openVariant(page, 'Order_Shipped_Event_Handler.flow-meta.xml');
    await expectCards(frame, {
      FLOW_START: ['Order Shipped Event Handler', 'Start'],
      Get_Order: ['Get Order', 'Get Records'],
      Order_Found: ['Order Found', 'Decision'],
      Send_Tracking_Email: ['Send Tracking Email', 'Action'],
      Update_Order_Status: ['Update Order Status', 'Update Records'],
    });
    // The email's fault target is also its success target, so it draws as a GoTo chip.
    await expect(faultBadges(frame)).toHaveCount(1);
    await expect(goToChips(frame)).toHaveCount(1);
    await expect(goToChips(frame)).toContainText('Update Order Status');
    await expectStartConfig(frame, ['Autolaunched Flow', 'PlatformEvent', 'Order_Shipped__e']);
    expect(errors).toEqual([]);
  }
);

test(
  'flow renders an autolaunched flow with wait, subflow, custom error, rollback and GoTo',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openVariant(
      page,
      'Autolaunched_Invoice_Followup.flow-meta.xml'
    );
    await expectCards(frame, {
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
      await expect(edgeLabel(frame, label)).toHaveCount(1);
    }
    // Update Invoice Status faults to the rollback; the reminder loops back to the wait via GoTo.
    await expect(faultBadges(frame)).toHaveCount(1);
    await expect(goToChips(frame)).toHaveCount(1);
    await expect(goToChips(frame)).toContainText('Wait for Payment');
    await expectStartConfig(frame, ['Autolaunched Flow']);
    // No trigger rows: the start note says it runs on launch.
    await expect(frame.locator('.flow-app').getByText('Trigger', { exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  }
);

test('flow pans and zooms the canvas from the keyboard', { tag: '@render' }, async ({ page }) => {
  const { frame, errors } = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  await expectFlowRendered(frame);
  // The shared CanvasViewport transforms its single child box; read its translate.
  const canvas = frame.locator('.mv-canvas-viewport > div[style*="translate"]').first();
  const translate = async (): Promise<{ x: number; y: number }> => {
    const style = (await canvas.getAttribute('style')) ?? '';
    const match = style.match(/translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/);
    if (!match) {
      throw new Error(`no translate in style: ${style}`);
    }
    return { x: Number(match[1]), y: Number(match[2]) };
  };
  const pill = frame.locator('.mv-zoom-bar');
  const readPercent = async () =>
    Number((await pill.getByTitle('Reset zoom').innerText()).replace('%', '').trim());
  // Focus the focusable application region (WCAG 2.1.1) and drive it by keyboard.
  await frame.locator('.mv-canvas-viewport').focus();
  const fitted = await readPercent();
  const before = await translate();
  // ArrowRight reveals content to the right, so the canvas translate moves left.
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await translate()).x).toBeLessThan(before.x);
  // '+' zooms in past the fit; '0' fits the diagram back to the view.
  await page.keyboard.press('+');
  await expect.poll(readPercent).toBeGreaterThan(fitted);
  await page.keyboard.press('0');
  await expect.poll(readPercent).toBe(fitted);
  expect(errors).toEqual([]);
});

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
