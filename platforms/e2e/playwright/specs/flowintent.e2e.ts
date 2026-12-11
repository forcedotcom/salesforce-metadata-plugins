/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — flowintent render, payload-guard, bootstrap, live update.
 *
 * flowintent is the payload-only plugin: it has no file, so its render source
 * is a static committed payload delivered with `context.kind: 'payload'`.
 * Render: the valid IntentFlow must draw its nodes. Guard: an empty `nodes`
 * payload must surface the invalid-data error block. It has no selectable
 * nodes, so no vibe-edit suite. The shared suites (./suites) cover the
 * bootstrap and live-update paths.
 */
import { test, expect } from '@playwright/test';
import { type MockResponse } from '../helpers/host-contract.js';
import {
  FLOWINTENT_ROOT_CLASS,
  FLOWINTENT_SUCCESS,
  expectFlowintentRendered,
} from '../../shared/assertions/flowintent.js';
import { clone, loadPayload, openPlugin, payloadContext, pushDataUpdate } from './support.js';
import { bootstrapSuite, guardSuite, liveUpdateSuite, type PluginCase } from './suites.js';

const PLUGIN = 'flowintent';
const SUCCESS = FLOWINTENT_SUCCESS;
const ROOT_CLASS = FLOWINTENT_ROOT_CLASS;
const INVALID_MESSAGE = 'Flow Intent has no nodes';

async function validPayload(): Promise<MockResponse> {
  return {
    data: await loadPayload('flowintent.valid.json'),
    context: payloadContext(PLUGIN),
    fileId: 'flowintent:valid',
  };
}

const flowintent: PluginCase = {
  id: PLUGIN,
  name: 'FlowIntent',
  rootClass: ROOT_CLASS,
  kind: 'payload',
  success: SUCCESS,
  valid: validPayload,
  // Each node card shows its node's label.
  relabel: (response, text) => {
    const next = clone(response);
    (next.data as { nodes: { label: string }[] }).nodes[0].label = text;
    return next;
  },
  labelAt: SUCCESS,
  invalid: { data: () => loadPayload('flowintent.invalid.json'), message: INVALID_MESSAGE },
  // Passes validation, then throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { edges: unknown }).edges = {};
    return next;
  },
};

test(
  'flowintent renders the intent flow from a payload source',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await validPayload());
    await expectFlowintentRendered(frame);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent wraps the diagram in a zoom/pan viewport whose controls change the zoom',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await validPayload());
    await expectFlowintentRendered(frame);
    // The shared CanvasViewport chrome is present: the bottom-right zoom pill
    // with a percentage reset button, and the canvas is a scaled/translated box.
    const pill = frame.locator('.mv-zoom-bar');
    await expect(pill).toBeVisible();
    const percent = pill.getByTitle('Reset zoom');
    const readPercent = async () => Number((await percent.innerText()).replace('%', '').trim());
    // Fit-to-view has run, so the canvas carries a transform on load.
    await expect(frame.locator('.intent-canvas')).toHaveAttribute(
      'style',
      /transform:\s*translate\(.*\)\s*scale\(/
    );
    const before = await readPercent();
    await pill.getByTitle('Zoom in').click();
    await expect.poll(readPercent).toBeGreaterThan(before);
    // Zoom out all the way: the percentage saturates at the clampZoom 0.05
    // floor (5%), so this asserts the exact floor rather than relying on a
    // relative step size. 30 clicks clears the 2.5→0.05 span at 0.1 per click.
    for (let i = 0; i < 30; i++) {
      await pill.getByTitle('Zoom out').click();
    }
    await expect.poll(readPercent).toBe(5);
    // And zoom in all the way: it saturates at the 2.5 ceiling (250%).
    for (let i = 0; i < 30; i++) {
      await pill.getByTitle('Zoom in').click();
    }
    await expect.poll(readPercent).toBe(250);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent keeps the zoomed-out diagram on screen when panned hard against the bounds',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await validPayload());
    await expectFlowintentRendered(frame);
    const pill = frame.locator('.mv-zoom-bar');
    await expect(pill).toBeVisible();
    // Shrink the flow as far as it goes so the on-screen content is far smaller
    // than the overscroll margin — the regime where a flat margin could carry
    // the whole diagram off-screen. clampZoom floors at 0.05, so this saturates.
    for (let i = 0; i < 20; i++) {
      await pill.getByTitle('Zoom out').click();
    }
    // Make the saturation explicit: zoom is pinned at the 0.05 floor (5%).
    const percent = pill.getByTitle('Reset zoom');
    await expect
      .poll(async () => Number((await percent.innerText()).replace('%', '').trim()))
      .toBe(5);

    const region = frame.locator('#intent-root');
    const vp = await region.boundingBox();
    if (!vp) {
      throw new Error('viewport has no bounding box');
    }
    const canvas = frame.locator('.intent-canvas');

    // Drag hard toward the bottom-right, starting in the top-left of the canvas
    // (away from the bottom-right zoom pill) so panning — not a control — runs.
    await page.mouse.move(vp.x + vp.width * 0.3, vp.y + vp.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(vp.x + vp.width + 2000, vp.y + vp.height + 2000, { steps: 10 });
    await page.mouse.up();

    // The pan clamp must keep part of the (tiny) diagram within the viewport:
    // its transformed bounding box still intersects the viewport box.
    await expect
      .poll(async () => {
        const box = await canvas.boundingBox();
        if (!box) {
          return false;
        }
        return (
          box.x < vp.x + vp.width &&
          box.x + box.width > vp.x &&
          box.y < vp.y + vp.height &&
          box.y + box.height > vp.y
        );
      })
      .toBe(true);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent preserves the user zoom across a live update once they have interacted',
  { tag: '@update' },
  async ({ page }) => {
    const valid = await validPayload();
    const { frame, errors } = await openPlugin(page, PLUGIN, valid);
    await expectFlowintentRendered(frame);
    const pill = frame.locator('.mv-zoom-bar');
    await expect(pill).toBeVisible();
    const percent = pill.getByTitle('Reset zoom');
    const readPercent = async () => Number((await percent.innerText()).replace('%', '').trim());
    const fitted = await readPercent();
    // The user manually zooms in, taking over the view (above the fitted level).
    for (let i = 0; i < 3; i++) {
      await pill.getByTitle('Zoom in').click();
    }
    await expect.poll(readPercent).toBeGreaterThan(fitted);
    const manual = await readPercent();
    // A real update that changes the layout (a relabeled node → a new layout
    // signature) still reaches the view — the new label renders — but the
    // user's zoom is PRESERVED: auto-fit tracks the AI-built flow only until the
    // user interacts, after which their view is kept so a live edit can't yank
    // it. This pins that policy; a regression to always-re-fit fails here.
    await pushDataUpdate(page, flowintent.relabel(valid, 'E2E Refit Node'));
    await expect(frame.locator(SUCCESS, { hasText: 'E2E Refit Node' }).first()).toBeVisible();
    await expect.poll(readPercent).toBe(manual);
    expect(errors).toEqual([]);
  }
);

async function variantPayload(variant: string): Promise<MockResponse> {
  return {
    data: await loadPayload(`flowintent.${variant}.json`),
    context: payloadContext(PLUGIN),
    fileId: `flowintent:${variant}`,
  };
}

test(
  'flowintent renders every node type, loop-back and fault edges, a group and the header',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await variantPayload('loop-fault'));
    const app = frame.locator('.flow-intent-app');
    const card = (type: string) => frame.locator(`${SUCCESS}.node-card--${type}`);
    await expect(frame.locator(SUCCESS)).toHaveCount(10);
    // Kind-specific styling: 1 start, 5 process, 1 decision, 1 loop, 2 end.
    await expect(card('start')).toHaveCount(1);
    await expect(card('process')).toHaveCount(5);
    await expect(card('decision')).toHaveCount(1);
    await expect(card('loop')).toHaveCount(1);
    await expect(card('end')).toHaveCount(2);
    // Each card carries its type for assistive tech, then the label and intent.
    await expect(card('loop')).toContainText('Loop step: Loop over orders');
    await expect(card('decision')).toContainText('Decision step: Enough stock?');
    await expect(card('decision')).toContainText(
      'Compare ordered quantity with warehouse inventory.'
    );
    await expect(card('start')).toContainText('Nightly at 02:00');
    await expect(card('end').filter({ hasText: 'Stopped after error' })).toHaveCount(1);
    // Header: title, flow-type badge, and no flowDescription so the summary is the prose.
    await expect(app.locator('.intent-title')).toHaveText('Nightly Order Fulfillment');
    await expect(app.locator('.flow-type-badge')).toHaveText('Scheduled');
    await expect(app.locator('.intent-description')).toContainText(
      'Run every night and load all orders waiting to ship. Loop over each order'
    );
    // Edges: all 11 connections, with their kinds and branch labels.
    await expect(app.locator('.flow-connection')).toHaveCount(11);
    await expect(
      app.locator('.flow-connection', { hasText: 'Connection type: loop back.' })
    ).toHaveCount(2);
    await expect(
      app.locator('.flow-connection', { hasText: 'Connection type: fault.' })
    ).toHaveCount(1);
    await expect(
      app.locator('.flow-connection', { hasText: 'Connection type: branch.' })
    ).toHaveCount(3);
    await expect(
      app.locator('.flow-connection', {
        hasText: 'Loop over orders connects to Email fulfillment summary via After Last',
      })
    ).toHaveCount(1);
    await expect(app.locator('path.edge-path--loop-back')).toHaveCount(2);
    await expect(app.locator('path.edge-path--fault').first()).toBeAttached();
    for (const label of ['For Each', 'After Last', 'In stock', 'Out of stock', 'Fault']) {
      await expect(app.locator('.edge-label', { hasText: label })).toHaveCount(1);
    }
    // The group outline is drawn with its description.
    await expect(app.locator('.group-outline__label')).toHaveText('Per-order handling');
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent renders a large flow with multi-way decisions and merging paths',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await variantPayload('large'));
    const app = frame.locator('.flow-intent-app');
    const card = (type: string) => frame.locator(`${SUCCESS}.node-card--${type}`);
    await expect(frame.locator(SUCCESS)).toHaveCount(15);
    await expect(card('start')).toHaveCount(1);
    await expect(card('decision')).toHaveCount(3);
    await expect(card('process')).toHaveCount(9);
    await expect(card('end')).toHaveCount(2);
    await expect(card('loop')).toHaveCount(0);
    await expect(app.locator('.intent-title')).toHaveText('Case Escalation Router');
    await expect(app.locator('.flow-type-badge')).toHaveText('RecordTriggered');
    await expect(app.locator('.intent-description')).toContainText('Routes a new high-touch Case');
    // A three-way decision: one connection per outcome, each with its label.
    for (const [label, target] of [
      ['Critical', 'VIP account?'],
      ['High', 'Assign to senior queue'],
      ['Normal', 'Assign to general queue'],
    ]) {
      await expect(
        app.locator('.flow-connection', {
          hasText: `Case priority? connects to ${target} via ${label}. Connection type: branch.`,
        })
      ).toHaveCount(1);
    }
    // Merges: these cards each receive more than one incoming connection.
    for (const [target, incoming] of [
      ['Assign to senior queue', 2],
      ['Update Case', 3],
      ['Email customer', 2],
    ] as const) {
      await expect(
        app.locator('.flow-connection', { hasText: new RegExp(`connects to ${target}[ .]`) })
      ).toHaveCount(incoming);
    }
    await expect(app.locator('.flow-connection')).toHaveCount(18);
    await expect(
      app.locator('.flow-connection', { hasText: 'Connection type: fault.' })
    ).toHaveCount(1);
    for (const label of ['Critical', 'High', 'Normal', 'VIP', 'Standard', 'At risk', 'On track']) {
      await expect(app.locator('.edge-label', { hasText: new RegExp(`^${label}$`) })).toHaveCount(
        1
      );
    }
    await expect(app.locator('.group-outline__label')).toHaveText('Urgent escalation');
    // Every card gets its own laid-out position (poll: layout runs after first paint).
    await expect
      .poll(async () => {
        const lefts = await page
          .locator(SUCCESS)
          .evaluateAll((els) =>
            els.map((el) => `${(el as HTMLElement).style.left}|${(el as HTMLElement).style.top}`)
          );
        return new Set(lefts).size;
      })
      .toBe(15);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent renders long labels, long descriptions and markup-like text as plain text',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await variantPayload('long-text'));
    const app = frame.locator('.flow-intent-app');
    await expect(frame.locator(SUCCESS)).toHaveCount(6);
    await expect(app.locator('.intent-title')).toHaveText(
      'Quarterly Enterprise Renewal Review and Contract Amendment Approval Workflow for Strategic Accounts'
    );
    await expect(app.locator('.flow-type-badge')).toHaveText('Screen');
    await expect(app.locator('.intent-description')).toContainText(
      'so nobody has to chase the status by hand.'
    );
    // Long text is kept whole, not truncated.
    await expect(
      frame.locator(SUCCESS, {
        hasText:
          'Collect current contract value, usage trend, open support cases and executive sponsor details',
      })
    ).toHaveCount(1);
    await expect(
      frame.locator(SUCCESS, { hasText: 'without overlapping the next card.' })
    ).toHaveCount(1);
    // Markup in a payload is escaped: no injected elements, text shown literally.
    const approve = frame.locator(SUCCESS, { hasText: 'Route amendment to legal and finance' });
    await expect(approve).toContainText('<b>bold</b> & "quotes"');
    await expect(approve.locator('b')).toHaveCount(0);
    await expect(
      frame.locator(SUCCESS, {
        hasText: 'Update Opportunity & notify customer success <csm@example.com>',
      })
    ).toHaveCount(1);
    // Long edge labels and group descriptions render in full.
    await expect(
      app.locator('.edge-label', { hasText: 'Yes, terms or pricing change' })
    ).toHaveCount(1);
    await expect(app.locator('.edge-label', { hasText: 'No, same terms' })).toHaveCount(1);
    await expect(app.locator('.group-outline__label')).toHaveText(
      'Legal and finance approval for any amendment to the existing agreement'
    );
    // Cards grow to fit their text: no card is shorter than its content, and none overlap.
    await expect(async () => {
      const boxes = await frame.locator(SUCCESS).evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            scroll: el.scrollHeight,
            client: el.clientHeight,
          };
        })
      );
      expect(boxes).toHaveLength(6);
      for (const b of boxes) {
        expect(b.scroll).toBeLessThanOrEqual(b.client + 1);
      }
      // Pairwise: no two cards share any area (1px tolerance for rounding).
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const c = boxes[j];
          const overlaps =
            a.left < c.right - 1 &&
            c.left < a.right - 1 &&
            a.top < c.bottom - 1 &&
            c.top < a.bottom - 1;
          expect(overlaps, `cards ${i} and ${j} overlap`).toBe(false);
        }
      }
    }).toPass();
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent renders the empty state for the empty view-state payload',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await variantPayload('empty'));
    const empty = frame.locator('main.flow-intent-empty-state');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('Chat to build a flow to see the visualization');
    await expect(empty.locator('h1')).toHaveText('Flow preview');
    // The polite live region announces the cleared preview.
    await expect(frame.locator('p[aria-live="polite"]')).toHaveText(
      'Flow preview cleared. Chat to build a flow to see the visualization.'
    );
    // Not the diagram, and not the invalid-data block.
    await expect(frame.locator(SUCCESS)).toHaveCount(0);
    await expect(frame.locator('.intent-canvas')).toHaveCount(0);
    await expect(frame.getByText('Invalid Data')).toHaveCount(0);
    expect(errors).toEqual([]);
  }
);

guardSuite(flowintent);
bootstrapSuite(flowintent);
liveUpdateSuite(flowintent);
