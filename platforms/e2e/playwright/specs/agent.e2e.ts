/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — agent render, payload-guard, bootstrap, live update, vibe-edit.
 *
 * Render: the real AgentParser runs over a committed .agent file; the React
 * Flow graph must draw at least one node. Guard: a payload missing the
 * pre-built `graph.nodes` array must surface the invalid-data error block.
 * The shared suites (./suites) cover the bootstrap, live-update, and
 * vibe-edit paths.
 */
import { test, expect, type Page } from '@playwright/test';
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

const PLUGIN = 'agent';
const SUCCESS = '.agent-app .react-flow__node';
const ROOT_CLASS = 'agent-app';
const INVALID_MESSAGE = 'Agent script data is missing pre-built graph';

interface AgentGraph {
  graph: { nodes: { id: string; data: { label: string } }[] };
}

const agent: PluginCase = {
  id: PLUGIN,
  name: 'Agent',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The meta node carries the agent's label ("Support Bot").
  relabel: (response, text) => {
    const next = clone(response);
    const meta = (next.data as AgentGraph).graph.nodes.find((n) => n.id === 'meta');
    if (!meta) {
      throw new Error('agent fixture has no meta node');
    }
    meta.data.label = text;
    return next;
  },
  labelAt: SUCCESS,
  invalid: { data: () => loadPayload('agent.invalid.json'), message: INVALID_MESSAGE },
  // Passes validation, then throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { graph: { edges: unknown } }).graph.edges = {};
    return next;
  },
};

test('agent renders the graph from a real parse', { tag: '@render' }, async ({ page }) => {
  const payload = await buildPayload(PLUGIN);
  // Pin the key parser output, so a parser change fails here, before the UI.
  const { graph } = payload.data as { graph: { nodes: unknown[]; edges: unknown[] } };
  expect(graph.nodes).toHaveLength(3);
  expect(graph.edges).toHaveLength(2);
  expect(payload.selectableNodes).toHaveLength(6);
  const errors = await openPlugin(page, PLUGIN, payload);
  // The parsed agent graph: the bot node plus its two subagent nodes...
  await expect(page.locator(SUCCESS)).toHaveCount(3);
  await expect(page.locator(SUCCESS, { hasText: 'Support Bot' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'Main Router' })).toHaveCount(1);
  // ...wired together, so the edges must be drawn too.
  await expect(page.locator('.agent-app .react-flow__edge')).not.toHaveCount(0);
  expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
});

const NODE = '.agent-app .react-flow__node';

/** Open a subagent's detail overlay from the graph by its title. */
async function openSubagent(page: Page, label: string): Promise<void> {
  await page.locator('.agent-node-subagent', { hasText: label }).click();
  await expect(page.locator('.agent-detail-overlay__title')).toHaveText(label);
}

/** The REASONING card is collapsed on open; expand it and return its locator. */
async function openReasoning(page: Page) {
  await page.getByRole('button', { name: 'REASONING More info', exact: true }).click();
  return page.locator('.agent-detail-card--reasoning');
}

/** Expand the `If` card whose header reads `If <condition>` (substring match). */
async function openIf(page: Page, condition: string): Promise<void> {
  await page.getByRole('button', { name: `If ${condition}` }).click();
}

test(
  'agent renders an employee agent with typed actions and branching reasoning',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openPlugin(
      page,
      PLUGIN,
      await buildPayload(PLUGIN, 'Employee_Sales_Assistant.agent')
    );
    // Graph: agent meta, start agent, two subagents, fanned out from the start agent.
    await expect(page.locator(NODE)).toHaveCount(4);
    const meta = page.locator('.agent-node-meta');
    await expect(meta.locator('.agent-node-meta__title')).toHaveText('Sales Copilot');
    await expect(meta.locator('.agent-node-meta__description')).toContainText(
      'Internal assistant that helps sales reps'
    );
    await expect(page.locator('.agent-node-start__title')).toHaveText('Sales Router');
    await expect(page.locator('.agent-node-start__subtitle')).toHaveText('Start Agent');
    await expect(page.locator('.agent-node-subagent__title')).toHaveText([
      'Account Lookup',
      'Pipeline Review',
    ]);
    await expect(page.locator('.agent-node-subagent__subtitle')).toHaveText([
      'subagent',
      'subagent',
    ]);
    await expect(page.locator('.agent-node-subagent__action-pill')).toHaveText([
      '2 Actions',
      '2 Actions',
    ]);
    await expect(page.locator('.agent-app .react-flow__edge')).toHaveCount(3);
    // System block: instructions plus welcome and error messages.
    await expect(meta.locator('.agent-node-meta__popover-body')).toContainText(
      'Always confirm before you change a record.'
    );
    await expect(meta.locator('.agent-node-meta__popover-text')).toHaveText([
      'Hi! I can look up accounts, review your pipeline, or update an opportunity. What do you need?',
      'Sorry, something went wrong while reading your CRM data. Please try again.',
    ]);

    // Subagent detail: both actions are listed, flow target with typed I/O.
    await openSubagent(page, 'Account Lookup');
    await expect(page.locator('.agent-detail-card--subagent')).toContainText(
      'Finds an account and summarizes its key facts.'
    );
    await expect(page.locator('.agent-detail-card--actions .agent-detail-actions-pill')).toHaveText(
      ['Find Account', 'Summarize Account']
    );
    await page
      .locator('.agent-detail-card--actions .agent-detail-actions-pill', {
        hasText: 'Find Account',
      })
      .click();
    const action = page.locator('.agent-detail-action-card');
    await expect(action).toContainText('flow://Find_Account_By_Name');
    await expect(action).toContainText('INPUTS');
    await expect(action).toContainText('search_term');
    await expect(action).toContainText('OUTPUTS');
    for (const output of ['account_id', 'account_name', 'annual_revenue', 'currency']) {
      await expect(action).toContainText(output);
    }

    // Reasoning: Run with inputs and captured outputs, an If / Else, and a transition.
    const reasoning = await openReasoning(page);
    await expect(reasoning).toContainText('Find the account the rep asked about.');
    const firstRun = reasoning.locator('.agent-detail-runcard').first();
    await firstRun.locator('.agent-detail-runcard__header').click();
    await expect(firstRun).toContainText('Find Account');
    await expect(firstRun.locator('.agent-detail-kw-badge')).toHaveText([
      'Run',
      'With input:',
      'Set output:',
      'Set output:',
    ]);
    await expect(reasoning.locator('.agent-detail-ifcard')).toHaveCount(2);
    await openIf(page, 'account_id is not None');
    await expect(reasoning).toContainText('Tell the rep no account was found.');
    await openIf(page, 'is_at_risk == True');
    await expect(
      reasoning.locator('.agent-detail-flow__statement .agent-detail-kw-badge')
    ).toHaveText('Transition to');
    await expect(reasoning.locator('.agent-chip--subagent')).toContainText('Pipeline Review');
    await expect(reasoning.locator('.agent-detail-reasoning-actions')).toContainText('to pipeline');

    // Back to the graph.
    await page.locator('.agent-detail-overlay__back').click();
    await expect(page.locator('.agent-detail-overlay')).toHaveCount(0);
    await expect(page.locator(NODE)).toHaveCount(4);
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test(
  'agent renders a service agent with linked variables, utils and a connected subagent',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openPlugin(
      page,
      PLUGIN,
      await buildPayload(PLUGIN, 'Service_Order_Support.agent')
    );
    // Graph: meta, start agent and three subagents.
    await expect(page.locator(NODE)).toHaveCount(5);
    await expect(page.locator('.agent-node-meta__title')).toHaveText('Order Support Agent');
    await expect(page.locator('.agent-node-meta__description')).toContainText(
      'Customer-facing service agent'
    );
    await expect(page.locator('.agent-node-start__title')).toHaveText('Customer Entry');
    await expect(page.locator('.agent-node-subagent__title')).toHaveText([
      'Order Tracking',
      'Returns and Refunds',
      'Escalation',
    ]);
    // The escalation subagent declares no actions, so it has no action pill.
    await expect(page.locator('.agent-node-subagent__action-pill')).toHaveText([
      '3 Actions',
      '2 Actions',
    ]);
    await expect(page.locator('.agent-app .react-flow__edge')).toHaveCount(4);
    await expect(page.locator('.agent-node-meta__popover-body')).toContainText(
      'Never promise a refund. Hand off to billing for payment disputes.'
    );
    await expect(page.locator('.agent-node-meta__popover-text')).toHaveText([
      'Welcome to Acme support. How can I help with your order today?',
      'I hit a problem on my side. I am sorry. Let me try that again or connect you to a person.',
    ]);

    // Order Tracking: three actions with different target kinds.
    await openSubagent(page, 'Order Tracking');
    await expect(page.locator('.agent-detail-card--actions .agent-detail-actions-pill')).toHaveText(
      ['Verify Customer', 'Get Order Status', 'Search Shipping FAQ']
    );
    await page
      .locator('.agent-detail-card--actions .agent-detail-actions-pill', {
        hasText: 'Get Order Status',
      })
      .click();
    const action = page.locator('.agent-detail-action-card');
    await expect(action).toContainText('apex://OrderStatusService');
    for (const field of ['order_number', 'status', 'total', 'estimated_delivery', 'date']) {
      await expect(action).toContainText(field);
    }

    // Reasoning: three If branches, Run / Set / Transition inside them.
    const reasoning = await openReasoning(page);
    await expect(reasoning.locator('.agent-detail-ifcard')).toHaveCount(3);
    await openIf(page, 'customer_verified == False');
    const verifyRun = reasoning.locator('.agent-detail-runcard', { hasText: 'Verify Customer' });
    await verifyRun.locator('.agent-detail-runcard__header').click();
    await expect(verifyRun.locator('.agent-detail-kw-badge')).toHaveText([
      'Run',
      'With input:',
      'With input:',
      'Set output:',
    ]);
    await openIf(page, 'failed_attempts >= 3');
    await expect(reasoning.locator('.agent-chip--subagent')).toContainText('Escalation');
    // Reasoning actions: setVariables util, transition util, connected subagent.
    const pills = reasoning.locator('.agent-detail-reasoning-actions .agent-detail-actions-pill');
    const pillLabels = pills.locator('.agent-detail-actions-pill__label');
    await expect(pillLabels).toHaveText([
      'Verify Customer',
      'Get Order Status',
      'Search Shipping FAQ',
      'remember order',
      'to returns',
      'billing help',
    ]);
    await expect(pills.locator('.agent-detail-actions-pill__icon--connected-subagent')).toHaveCount(
      1
    );

    // Returns and Refunds: an `else` branch that transitions to another subagent.
    await page.locator('.agent-detail-overlay__back').click();
    await openSubagent(page, 'Returns and Refunds');
    const returns = await openReasoning(page);
    await expect(returns).toContainText('Return flow');
    await expect(returns.locator('.agent-detail-runcard')).toHaveCount(1);
    await expect(
      returns.locator('.agent-detail-reasoning-actions .agent-detail-actions-pill')
    ).toHaveText(['Check Return Eligibility', 'Create Return Label', 'done']);
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test(
  'agent renders a legacy script that uses topic instead of subagent',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openPlugin(
      page,
      PLUGIN,
      await buildPayload(PLUGIN, 'Legacy_Topic_Agent.agent')
    );
    await expect(page.locator(NODE)).toHaveCount(4);
    await expect(page.locator('.agent-node-meta__title')).toHaveText('HR Helpdesk');
    await expect(page.locator('.agent-node-start__title')).toHaveText('HR Entry');
    await expect(page.locator('.agent-node-subagent__title')).toHaveText([
      'Leave Requests',
      'Benefits FAQ',
    ]);
    // The deprecated `topic` keyword is labelled "topic", not "subagent".
    await expect(page.locator('.agent-node-subagent__subtitle')).toHaveText(['topic', 'topic']);
    await expect(page.locator('.agent-node-subagent__action-pill')).toHaveText([
      '2 Actions',
      '1 Action',
    ]);
    await expect(page.locator('.agent-node-meta__popover-text')).toHaveText([
      'Hello. Ask me about time off, benefits or payroll.',
      'I could not complete that request. Please contact the HR team.',
    ]);

    await openSubagent(page, 'Leave Requests');
    await expect(page.locator('.agent-detail-card--subagent')).toContainText('Topic');
    const reasoning = await openReasoning(page);
    await expect(reasoning.locator('.agent-detail-runcard')).toHaveCount(1);
    await reasoning.locator('.agent-detail-runcard__header').click();
    await expect(reasoning.locator('.agent-detail-kw-badge')).toHaveText([
      'Run',
      'With input:',
      'With input:',
      'Set output:',
    ]);
    // `transition to @topic.X` renders as a hand-off chip with the topic's label.
    await openIf(page, 'leave_days_requested > leave_balance');
    await expect(reasoning.locator('.agent-chip--subagent')).toContainText('Benefits FAQ');
    await expect(reasoning).toContainText('Tell the employee they do not have enough leave.');
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test(
  'agent renders an untitled agent with subagent system, before and after reasoning',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openPlugin(
      page,
      PLUGIN,
      await buildPayload(PLUGIN, 'Field_Service_Dispatch.agent')
    );
    await expect(page.locator(NODE)).toHaveCount(5);
    // No agent_label: the title falls back to developer_name.
    await expect(page.locator('.agent-node-meta__title')).toHaveText('Field_Service_Dispatch');
    // No script-level system block, so the meta box has no popovers.
    await expect(page.locator('.agent-node-meta__actions')).toHaveCount(0);
    await expect(page.locator('.agent-node-start__title')).toHaveText('Dispatch Home');
    await expect(page.locator('.agent-node-subagent__title')).toHaveText([
      'Schedule Visit',
      'Parts Check',
      'Close Out',
    ]);
    await expect(page.locator('.agent-node-subagent__action-pill')).toHaveText([
      '2 Actions',
      '1 Action',
      '1 Action',
    ]);

    await openSubagent(page, 'Schedule Visit');
    // Subagent-level system instructions and the before / after hooks.
    await expect(page.locator('.agent-detail-card__system-body')).toContainText(
      'Offer at most three slots.'
    );
    await expect(page.getByRole('button', { name: 'BEFORE REASONING More info' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'AFTER REASONING More info' })).toBeVisible();
    // Typed I/O including timestamp and number.
    await page
      .locator('.agent-detail-card--actions .agent-detail-actions-pill', { hasText: 'Find Slots' })
      .click();
    const action = page.locator('.agent-detail-action-card');
    await expect(action).toContainText('flow://Find_Open_Slots');
    for (const field of ['skill', 'priority', 'number', 'first_slot', 'timestamp', 'slot_count']) {
      await expect(action).toContainText(field);
    }
    const reasoning = await openReasoning(page);
    await openIf(page, 'priority <= 2');
    await expect(reasoning).toContainText('Book the earliest slot without asking.');
    await expect(reasoning.locator('.agent-detail-runcard')).toHaveCount(2);

    // A subagent whose reasoning is only headings, bullets and numbered steps.
    await page.locator('.agent-detail-overlay__back').click();
    await openSubagent(page, 'Close Out');
    const closing = await openReasoning(page);
    await expect(closing.locator('.agent-detail-flow__header')).toHaveText('Closing steps');
    await expect(closing.locator('.agent-detail-flow__bullet')).toHaveCount(2);
    await expect(closing.locator('.agent-detail-flow__numbered')).toHaveCount(2);
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test('agent rejects a payload with no graph nodes', { tag: '@guard' }, async ({ page }) => {
  const context = fileContext(PLUGIN, '.agent');
  await openPlugin(page, PLUGIN, {
    data: await loadPayload('agent.invalid.json'),
    context,
    fileId: 'agent:invalid',
  });
  await expectErrorBlock(page, ROOT_CLASS, 'Error: Invalid Data', {
    message: INVALID_MESSAGE,
    filePath: context.kind === 'file' ? context.filePath : null,
  });
  await expect(page.locator(SUCCESS)).toHaveCount(0);
  const [report] = await expectSent(page, PLUGIN_ERROR);
  expect(report.payload).toMatchObject({
    category: 'Rendering',
    message: 'Agent data structure is invalid',
  });
});

bootstrapSuite(agent);
liveUpdateSuite(agent);
vibeEditSuite(agent, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe the change you want…',
});
