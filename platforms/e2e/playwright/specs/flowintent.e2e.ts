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
import {
  clone,
  loadPayload,
  openPlugin,
  payloadContext,
  pushDataUpdate,
  settle,
} from './support.js';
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
  // No `crash`: validateData runs validateIntentFlow, whose rules mirror every
  // throw in the render path (unknown endpoints, non-loop cycles, bad loop-backs,
  // unmeasured fault regions). A payload that passes validation cannot throw while
  // rendering, so the invalid-data block is the only reachable failure and the
  // `guard` case covers it. The ErrorBoundary crash path stays covered by the other
  // plugins' `crash` cases.
};

test(
  'flowintent renders the intent flow from a payload source',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await validPayload());
    await expectFlowintentRendered(frame);

    const list = frame.getByRole('list').and(frame.locator('.node-card-list'));
    const listItems = list.getByRole('listitem');
    await expect(listItems.first()).toHaveCSS('list-style-type', 'none');
    const cards = listItems.getByRole('group');
    await expect(listItems).toHaveCount(4);
    await expect(cards).toHaveCount(4);
    await expect(cards.and(frame.locator('[tabindex="0"]'))).toHaveCount(4);
    for (const name of [
      'Start: Start here',
      'Decision: Is it ready?',
      'Process: Do the thing',
      'End: Done',
    ]) {
      const card = listItems.getByRole('group', { name, exact: true });
      await expect(card).not.toHaveAccessibleDescription(/Up and Down/);
    }
    await expect(list).toHaveAccessibleDescription(
      /^Up and Down follow connections\..*Home and End jump to the first and last step. Tab reaches every step and follows each branch to its end before the next branch\.$/
    );
    const keyboardHelp = frame.getByRole('paragraph').and(frame.locator('.intent-keyboard-help'));
    await expect(keyboardHelp).toHaveText(
      'Up and Down follow connections. Left and Right stay on the same row. Home and End jump to the first and last step. Tab reaches every step and follows each branch to its end before the next branch.'
    );
    await expect(keyboardHelp).toHaveCSS('position', 'absolute');
    await expect(keyboardHelp).toHaveCSS('clip', 'rect(0px, 0px, 0px, 0px)');
    await expect(frame.locator('#intent-header ul, #intent-header ol')).toHaveCount(0);

    const processCard = listItems.getByRole('group', {
      name: 'Process: Do the thing',
      exact: true,
    });
    await expect(processCard).toHaveAccessibleDescription('Perform the work.');
    await expect(cards.locator('.node-card__visible[aria-hidden="true"]')).toHaveCount(0);
    await expect(cards.locator('.node-card__icon[aria-hidden="true"]')).toHaveCount(4);
    await expect(cards.locator('[role="img"]')).toHaveCount(0);

    const measurementLayer = frame.locator('.node-measurement-layer');
    await expect(measurementLayer).toHaveAttribute('aria-hidden', 'true');
    const clones = measurementLayer.locator('.node-card--measurement[data-node-measurement-id]');
    await expect(clones).toHaveCount(4);
    expect(
      await clones.evaluateAll((elements) =>
        elements.every((element) => {
          const { width, height } = (element as HTMLElement).style;
          return width === '260px' && height === '';
        })
      )
    ).toBe(true);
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
    const zoomedIn = await readPercent();
    // One zoom-out step drops below the zoomed-in peak — a single click, so the
    // direction holds regardless of the step size.
    await pill.getByTitle('Zoom out').click();
    await expect.poll(readPercent).toBeLessThan(zoomedIn);
    // The percentage button resets to the exact fit-to-view zoom it started at —
    // a deterministic value, not a relative comparison or a saturated floor the
    // test would have to loop many clicks to reach.
    await pill.getByTitle('Reset zoom').click();
    await expect.poll(readPercent).toBe(before);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent pans the canvas on drag and on wheel scroll',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await validPayload());
    await expectFlowintentRendered(frame);
    const canvas = frame.locator('.intent-canvas');
    // The canvas carries `transform: translate(Xpx, Ypx) scale(Z)`; pan moves the
    // translate, zoom the scale. Read the translate so we can assert it moved.
    const translate = async (): Promise<{ x: number; y: number }> => {
      const style = (await canvas.getAttribute('style')) ?? '';
      const match = style.match(/translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/);
      if (!match) {
        throw new Error(`no translate in style: ${style}`);
      }
      return { x: Number(match[1]), y: Number(match[2]) };
    };
    // Drag-pan: press on the bare canvas (node cards are non-interactive and opt
    // into panning too; only the zoom pill buttons are excluded) and move. The
    // viewport adds the pointer delta to the pan, so a down-right drag moves the
    // translate down and right.
    const root = frame.locator('#intent-root');
    const box = await root.boundingBox();
    if (!box) {
      throw new Error('intent viewport has no box');
    }
    const before = await translate();
    const startX = box.x + box.width * 0.3;
    const startY = box.y + box.height * 0.3;
    const dx = 140;
    const dy = 90;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dx, startY + dy, { steps: 10 });
    await page.mouse.up();
    // The viewport adds the pointer delta straight to the pan (pan is in screen
    // space, 1:1 with the translate), so the translate must move by EXACTLY the
    // drag delta — not merely "more than 50px". 1px tolerance for rounding.
    await expect.poll(async () => (await translate()).x).toBeGreaterThan(before.x + 50);
    const afterDrag = await translate();
    expect(afterDrag.x).toBeGreaterThanOrEqual(before.x + dx - 1);
    expect(afterDrag.x).toBeLessThanOrEqual(before.x + dx + 1);
    expect(afterDrag.y).toBeGreaterThanOrEqual(before.y + dy - 1);
    expect(afterDrag.y).toBeLessThanOrEqual(before.y + dy + 1);
    // Wheel-pan: a plain wheel (no modifier) scrolls the canvas rather than the
    // page — the viewport subtracts the wheel delta from the pan.
    await page.mouse.move(startX, startY);
    await page.mouse.wheel(0, 120);
    await expect.poll(async () => (await translate()).y).toBeLessThan(afterDrag.y - 50);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent pans and zooms the canvas from the keyboard',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await validPayload());
    await expectFlowintentRendered(frame);
    const canvas = frame.locator('.intent-canvas');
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
    // The viewport is a focusable canvas region (WCAG 2.1.1). Focus it
    // directly — a click would start a drag-pan — then drive it from the keyboard.
    await frame.locator('.mv-canvas-viewport').focus();
    const fitted = await readPercent();
    const before = await translate();
    // ArrowRight reveals content to the right, so the canvas translate moves left.
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await translate()).x).toBeLessThan(before.x);
    // ArrowDown reveals content below, so the translate moves up.
    const afterRight = await translate();
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await translate()).y).toBeLessThan(afterRight.y);
    // '+' zooms in past the fit; '0' fits the diagram back to the view.
    await page.keyboard.press('+');
    await expect.poll(readPercent).toBeGreaterThan(fitted);
    await page.keyboard.press('0');
    await expect.poll(readPercent).toBe(fitted);
    // Modifier combos belong to the host (webview/browser zoom, history nav), so
    // the viewport must NOT act on them: Ctrl/Cmd +, -, 0 and Alt+Arrow leave the
    // canvas transform untouched (regression — the handler used to swallow these).
    const restZoom = await readPercent();
    const restTranslate = await translate();
    await page.keyboard.press('Control+Equal'); // Ctrl + '+' (zoom in) — host's
    await page.keyboard.press('Control+Minus'); // Ctrl + '-' (zoom out) — host's
    await page.keyboard.press('Control+Digit0'); // Ctrl + '0' (reset zoom) — host's
    await page.keyboard.press('Alt+ArrowRight'); // Alt + Arrow (history) — host's
    expect(await readPercent()).toBe(restZoom);
    expect(await translate()).toEqual(restTranslate);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent keeps the manual zoom across a text-only live update',
  { tag: '@update' },
  async ({ page }) => {
    const valid = await validPayload();
    const { frame, errors } = await openPlugin(page, PLUGIN, valid);
    await expectFlowintentRendered(frame);
    const pill = frame.locator('.mv-zoom-bar');
    const percent = pill.getByTitle('Reset zoom');
    const readPercent = async () => Number((await percent.innerText()).replace('%', '').trim());
    const canvas = frame.locator('.intent-canvas');
    const translate = async (): Promise<{ x: number; y: number }> => {
      const style = (await canvas.getAttribute('style')) ?? '';
      const match = style.match(/translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/);
      if (!match) {
        throw new Error(`no translate in style: ${style}`);
      }
      return { x: Number(match[1]), y: Number(match[2]) };
    };
    const fitted = await readPercent();
    // Zoom in past the fit, so a re-fit on update would be observable as a drop
    // back to `fitted`. Zooming also moves the pan (focal zoom about the center),
    // so capture the resulting translate too — it must survive the update.
    await pill.getByTitle('Zoom in').click();
    await pill.getByTitle('Zoom in').click();
    await expect.poll(readPercent).toBeGreaterThan(fitted);
    const zoomed = await readPercent();
    const pannedTo = await translate();
    // A text-only update (relabel one node) reflows the layout but does not change
    // the graph's SHAPE, so the structural `resetKey` is unchanged and the
    // viewport must NOT re-fit — the user's manual zoom AND pan both survive
    // (the reflow changes measured heights, but `refitOnContentResize` only
    // re-fits while the user has not interacted, and here they have).
    await pushDataUpdate(page, {
      ...flowintent.relabel(valid, 'E2E Preserved Zoom'),
      fileId: `${valid.fileId}:v2`,
    });
    await expect(frame.locator(SUCCESS, { hasText: 'E2E Preserved Zoom' }).first()).toBeVisible();
    await settle(frame);
    expect(await readPercent()).toBe(zoomed);
    const pannedAfter = await translate();
    expect(pannedAfter).toEqual(pannedTo);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent re-fits the view when a structural update adds a node',
  { tag: '@update' },
  async ({ page }) => {
    const valid = await validPayload();
    const { frame, errors } = await openPlugin(page, PLUGIN, valid);
    await expectFlowintentRendered(frame);
    const pill = frame.locator('.mv-zoom-bar');
    const readPercent = async () =>
      Number((await pill.getByTitle('Reset zoom').innerText()).replace('%', '').trim());
    const fitted = await readPercent();
    // Zoom in past the fit so a re-fit is observable as the percentage dropping
    // back off the manual zoom.
    await pill.getByTitle('Zoom in').click();
    await pill.getByTitle('Zoom in').click();
    await expect.poll(readPercent).toBeGreaterThan(fitted);
    const zoomed = await readPercent();
    // Add a node (spliced into an existing path): this changes the graph's SHAPE, so
    // the structural `resetKey` changes and the viewport must re-fit — a taller
    // diagram fits at a smaller zoom, so the percentage drops below the manual
    // zoom. A re-fit also clears the "user interacted" latch, so it re-fits even
    // though the user had zoomed.
    const added = clone(valid);
    const graph = added.data as {
      nodes: { id: string; label: string; type: string }[];
      edges: { from: string; to: string; kind?: string }[];
    };
    graph.nodes.push({ id: 'e2e_added', label: 'E2E Added Node', type: 'process' });
    // Splice it into the chain (act -> added -> done): a process node may have
    // only one next path, so a second edge out of `act` fails validateData.
    const actToDone = graph.edges.findIndex((e) => e.from === 'act' && e.to === 'done');
    graph.edges.splice(
      actToDone,
      1,
      { from: 'act', to: 'e2e_added', kind: 'sequence' },
      { from: 'e2e_added', to: 'done', kind: 'sequence' }
    );
    await pushDataUpdate(page, { ...added, fileId: `${valid.fileId}:added` });
    // The new node renders, and the view has re-fitted below the manual zoom.
    await expect(frame.locator(SUCCESS, { hasText: 'E2E Added Node' }).first()).toBeVisible();
    await expect.poll(readPercent).toBeLessThan(zoomed);
    expect(errors).toEqual([]);
  }
);

test(
  'flowintent re-fits when measured heights grow after the first fit and the user has not interacted',
  { tag: '@update' },
  async ({ page }) => {
    const valid = await validPayload();
    const { frame, errors } = await openPlugin(page, PLUGIN, valid);
    await expectFlowintentRendered(frame);
    const pill = frame.locator('.mv-zoom-bar');
    const readPercent = async () =>
      Number((await pill.getByTitle('Reset zoom').innerText()).replace('%', '').trim());
    // The one-time fit has run. The user does NOT pan or zoom — this is exactly
    // the font-load case: card heights settle AFTER the first fit, with no
    // interaction in between. Here it is simulated deterministically by a
    // text-only relabel that wraps the first card to many lines (a real font
    // swap re-measures the cards the same way).
    const fitted = await readPercent();
    // A long label wraps the first card over many lines, so its measured height
    // — and the whole canvas height — grows well past the viewport. The graph's
    // SHAPE is unchanged (same nodes, edges and groups), so the structural
    // `resetKey` does NOT change: unlike the add-node test, the re-fit here is
    // driven purely by `contentHeight` changing while `refitOnContentResize` is
    // on and the user has not yet interacted. A taller canvas fits at a smaller
    // zoom, so the fit percentage drops below the initial fit. (Contrast the
    // "keeps the manual zoom" test: there the user HAS interacted, so the same
    // kind of reflow does NOT re-fit.)
    const longLabel = Array.from({ length: 120 }, (_, i) => `line${i}`).join(' ');
    await pushDataUpdate(page, {
      ...flowintent.relabel(valid, longLabel),
      fileId: `${valid.fileId}:tall`,
    });
    await expect(frame.locator(SUCCESS, { hasText: 'line0 line1' }).first()).toBeVisible();
    await expect.poll(readPercent).toBeLessThan(fitted);
    expect(errors).toEqual([]);
  }
);

test('flowintent tabs through branches before their shared continuation', async ({ page }) => {
  const { frame, errors } = await openPlugin(page, PLUGIN, await variantPayload('large'));
  const cards = frame.locator(SUCCESS);
  const card = (label: string) => cards.filter({ has: frame.getByText(label, { exact: true }) });
  const firstCard = card('Case created');
  const lastCard = card('Routing failed');
  const branchOrder = [
    'Case created',
    'Get Account details',
    'Case priority?',
    'VIP account?',
    'Page on-call engineer',
    'Notify support manager',
    'Assign to senior queue',
    'Assign to general queue',
    'Update Case',
    'SLA at risk?',
    'Flag SLA risk',
    'Email customer',
    'Case routed',
    'Log lookup failure',
    'Routing failed',
  ];

  await expect(cards.locator('.node-card__label')).toHaveText(branchOrder);
  await expect(firstCard).toHaveAccessibleName('Start: Case created');
  await expect(firstCard).toHaveAccessibleDescription(/^Fire when a Case is inserted\./);
  // The pan/zoom viewport is the first tab stop; the cards follow it.
  await page.keyboard.press('Tab');
  await expect(frame.locator('.mv-canvas-viewport')).toBeFocused();
  for (const label of branchOrder) {
    await page.keyboard.press('Tab');
    await expect(card(label)).toBeFocused();
  }
  await page.keyboard.press('Shift+Tab');
  await expect(card('Log lookup failure')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(lastCard).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(frame.locator(`${SUCCESS}:focus`)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('flowintent retains focus and resets merge arrival history after a live reorder', async ({
  page,
}) => {
  const data = {
    flowLabel: 'Route a case',
    nodes: [
      { id: 'start', label: 'Start', type: 'start' },
      { id: 'decision', label: 'Choose a route', type: 'decision' },
      { id: 'left', label: 'Left branch', type: 'process' },
      { id: 'right', label: 'Right branch', type: 'process' },
      { id: 'end', label: 'Finish', type: 'end' },
    ],
    edges: [
      { from: 'start', to: 'decision' },
      { from: 'decision', to: 'left', kind: 'branch', label: 'Left' },
      { from: 'decision', to: 'right', kind: 'branch', label: 'Right' },
      { from: 'left', to: 'end' },
      { from: 'right', to: 'end' },
    ],
  };
  const response = { ...(await validPayload()), data };
  const { frame, errors } = await openPlugin(page, PLUGIN, response);
  const cards = frame.locator(SUCCESS);
  const labels = cards.locator('.node-card__label');
  const card = (label: string) => cards.filter({ has: frame.getByText(label, { exact: true }) });

  await expect(labels).toHaveText([
    'Start',
    'Choose a route',
    'Left branch',
    'Right branch',
    'Finish',
  ]);
  // Finish defaults to Left branch. Arriving via Right branch overrides that default.
  await card('Right branch').focus();
  await page.keyboard.press('ArrowDown');
  await expect(card('Finish')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(card('Right branch')).toBeFocused();

  await card('Left branch').focus();
  await expect(card('Left branch')).toBeFocused();

  const [start, left, right, ...continuations] = data.edges;
  await pushDataUpdate(page, {
    ...response,
    data: { ...data, edges: [start, right, left, ...continuations] },
  });

  await expect(labels).toHaveText([
    'Start',
    'Choose a route',
    'Right branch',
    'Left branch',
    'Finish',
  ]);
  await expect(card('Left branch')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(card('Finish')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(card('Left branch')).toBeFocused();
  expect(errors).toEqual([]);
});

test('flowintent arrow keys follow a branch and move sideways between branches', async ({
  page,
}) => {
  // Payload IDs need not be representable in a CSS selector.
  const rightBranchId = 'right\u0000branch';
  const { frame, errors } = await openPlugin(page, PLUGIN, {
    ...(await validPayload()),
    data: {
      flowLabel: 'Route a case',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        {
          id: 'decision',
          label: 'Choose a route',
          type: 'decision',
          intent: 'Check the case type.',
        },
        { id: 'left', label: 'Left branch', type: 'process' },
        { id: rightBranchId, label: 'Right branch', type: 'process' },
        { id: 'left-next', label: 'Continue left', type: 'process' },
        { id: 'right-next', label: 'Continue right', type: 'process' },
        { id: 'end', label: 'Finish', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'left', kind: 'branch', label: 'Left' },
        { from: 'decision', to: rightBranchId, kind: 'branch', label: 'Right' },
        { from: 'left', to: 'left-next' },
        { from: rightBranchId, to: 'right-next' },
        { from: 'left-next', to: 'end' },
        { from: 'right-next', to: 'end' },
      ],
    },
  });
  const card = (label: string) =>
    frame.locator(SUCCESS).filter({ has: frame.getByText(label, { exact: true }) });
  const moves: [string, string | null][] = [
    ['Tab', null], // the pan/zoom viewport is the first tab stop
    ['Tab', 'Start'],
    ['ArrowUp', 'Start'],
    ['ArrowDown', 'Choose a route'],
    ['ArrowDown', 'Left branch'],
    ['ArrowDown', 'Continue left'],
    ['ArrowUp', 'Left branch'],
    ['Shift+ArrowRight', 'Left branch'],
    ['ArrowRight', 'Right branch'],
    ['ArrowLeft', 'Left branch'],
    ['ArrowRight', 'Right branch'],
    ['ArrowDown', 'Continue right'],
    ['ArrowDown', 'Finish'],
    ['ArrowUp', 'Continue right'],
    ['ArrowUp', 'Right branch'],
    ['End', 'Finish'],
    ['Home', 'Start'],
    ['End', 'Finish'],
  ];

  await expect(card('Start')).toBeVisible();
  await expect(frame.locator('.node-card-list')).toHaveAccessibleDescription(
    /Left and Right stay on the same row/
  );
  await expect(card('Choose a route')).toHaveAccessibleName('Decision: Choose a route');
  await expect(card('Choose a route')).toHaveAccessibleDescription(
    /^Check the case type\. Next steps\. Left leads to Left branch\. Right leads to Right branch\./
  );
  for (const [key, label] of moves) {
    await page.keyboard.press(key);
    await expect(label === null ? frame.locator('.mv-canvas-viewport') : card(label)).toBeFocused();
  }
  expect(errors).toEqual([]);
});

async function variantPayload(variant: string): Promise<MockResponse> {
  return {
    data: await loadPayload(`flowintent.${variant}.json`),
    context: payloadContext(PLUGIN),
    fileId: `flowintent:${variant}`,
  };
}

test('flowintent vertical arrows prefer normal paths when a fault edge is listed first', async ({
  page,
}) => {
  const { frame, errors } = await openPlugin(page, PLUGIN, {
    ...(await validPayload()),
    data: {
      flowLabel: 'Route an order',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'work', label: 'Process order', type: 'process' },
        { id: 'next', label: 'Confirm order', type: 'process' },
        { id: 'end', label: 'Finish', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'work' },
        { from: 'work', to: 'end', kind: 'fault', label: 'Fault' },
        { from: 'work', to: 'next' },
        { from: 'next', to: 'end' },
      ],
    },
  });
  const card = (label: string) =>
    frame.locator(SUCCESS).filter({ has: frame.getByText(label, { exact: true }) });

  await card('Process order').focus();
  await page.keyboard.press('ArrowDown');
  await expect(card('Confirm order')).toBeFocused();

  // Tab enters the merge without recording an ArrowDown arrival.
  await page.keyboard.press('Tab');
  await expect(card('Finish')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(card('Confirm order')).toBeFocused();
  expect(errors).toEqual([]);
});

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
    await expect(card('loop')).toHaveAccessibleName('Loop: Loop over orders');
    await expect(card('loop')).toHaveAccessibleDescription(
      /Next steps\. For Each leads to Enough stock\? After Last leads to Email fulfillment summary\./
    );
    await expect(card('decision')).toHaveAccessibleName('Decision: Enough stock?');
    await expect(card('decision')).toContainText(
      'Compare ordered quantity with warehouse inventory.'
    );
    await expect(card('start')).toContainText('Nightly at 02:00');
    await expect(
      card('end').filter({
        has: frame.locator('.node-card__visible', { hasText: 'Stopped after error' }),
      })
    ).toHaveCount(1);
    // Header: title, flow-type badge, and no flowDescription so the summary is the prose.
    await expect(app.locator('.intent-title')).toHaveText('Nightly Order Fulfillment');
    await expect(app.locator('.flow-type-badge')).toHaveText('Scheduled');
    await expect(app.locator('.intent-description')).toContainText(
      'Run every night and load all orders waiting to ship. Loop over each order'
    );
    await expect(app.locator('#intent-header ul, #intent-header ol')).toHaveCount(0);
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
    // Both returns converge on one shared rail into the loop's left face: a single
    // arrowhead there, and no per-return arrowheads.
    const leftArrow = app.locator('path.edge-arrow-anchor[data-arrow-face="left"]');
    await expect(leftArrow).toHaveCount(1);
    await expect(leftArrow).toHaveAttribute('data-arrow-node-id', 'loop_orders');
    await expect(app.locator('path.edge-arrow-anchor:not([data-arrow-face])')).toHaveCount(0);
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
    const visibleCard = (text: string) =>
      frame.locator(SUCCESS, {
        has: frame.locator('.node-card__visible', { hasText: text }),
      });
    await expect(
      visibleCard(
        'Collect current contract value, usage trend, open support cases and executive sponsor details'
      )
    ).toHaveCount(1);
    await expect(visibleCard('without overlapping the next card.')).toHaveCount(1);
    // Markup in a payload is escaped: no injected elements, text shown literally.
    const approve = visibleCard('Route amendment to legal and finance');
    await expect(approve).toContainText('<b>bold</b> & "quotes"');
    await expect(approve.locator('b')).toHaveCount(0);
    await expect(
      visibleCard('Update Opportunity & notify customer success <csm@example.com>')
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
