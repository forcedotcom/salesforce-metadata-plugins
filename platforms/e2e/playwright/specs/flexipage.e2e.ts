/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — flexipage render, bootstrap, live update, vibe-edit (no payload-guard).
 *
 * flexipage defines no `validateData`, so there is no invalid-data path to
 * assert — no `@guard` test. The payload is produced the framework way: the
 * FlexipageVisualizer initializes (registering its UEM transformer), then its
 * parser runs over a committed .flexipage-meta.xml. The shared UEM visualizer
 * renders the region tree, so the root is `.uem-visualizer`. The shared suites
 * (./suites) cover the bootstrap, live-update, and vibe-edit paths.
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import { buildPayload } from '../setup/build-payload.js';
import { clone, openPlugin } from './support.js';
import { bootstrapSuite, liveUpdateSuite, vibeEditSuite, type PluginCase } from './suites.js';

const PLUGIN = 'flexipage';
const SUCCESS = '.uem-visualizer [role="treeitem"]';

/** A tree row by its accessible name, e.g. `item(page, 'main', 'region')`. */
const item = (page: Page, label: string, type: 'block' | 'region' | 'field'): Locator =>
  page.locator(`${SUCCESS}[aria-label="${label} (${type})"]`);

/**
 * Rows below depth 2 start collapsed. Click every collapsed row's expander
 * until none is left, so nested facets (tabs, accordions, columns) are drawn.
 */
async function expandAll(page: Page): Promise<void> {
  const collapsed = page.locator(
    `${SUCCESS}[aria-expanded="false"] > .node-content > .expand-button`
  );
  // Each click must open one row; the cap stops a row that never expands from looping forever.
  for (let i = 0; i < 100; i++) {
    const before = await collapsed.count();
    if (before === 0) {
      return;
    }
    const row = await collapsed
      .first()
      .locator('xpath=ancestor::*[@role="treeitem"][1]')
      .elementHandle();
    await collapsed.first().click();
    // Progress is that row opening (the collapsed count can stay equal as children appear).
    await expect
      .poll(() => row?.getAttribute('aria-expanded'), { message: 'a click should expand its row' })
      .toBe('true');
  }
  throw new Error('expandAll: rows still collapsed after 100 clicks');
}

/** Open a fixture through the real parser; fails the test on a bridge error. */
async function openFixture(page: Page, fixture: string): Promise<string[]> {
  return openPlugin(page, PLUGIN, await buildPayload(PLUGIN, fixture));
}

const flexipage: PluginCase = {
  id: PLUGIN,
  name: 'FlexiPage',
  rootClass: 'flexipage-app',
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The page's master label is the overview title.
  relabel: (response, text) => {
    const next = clone(response);
    (
      next.data as { fragment: { attributes: { masterLabel: string } } }
    ).fragment.attributes.masterLabel = text;
    return next;
  },
  labelAt: '.overview-main-title',
  // Throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { fragment: { children: unknown } }).fragment.children = {};
    return next;
  },
};

test(
  'flexipage renders the region tree from a real parse',
  { tag: '@render' },
  async ({ page }) => {
    const payload = await buildPayload(PLUGIN);
    // Pin the key transformer output, so a parser change fails here, before the UI.
    expect(payload.data).toMatchObject({
      name: 'Account_Record_Page',
      fragment: {
        type: 'block',
        attributes: { type: 'RecordPage', sobjectType: 'Account', regions: 3 },
      },
      metadata: { sourceType: 'FlexiPage', blockCount: 41 },
    });
    expect(payload.selectableNodes).toHaveLength(63);
    const errors = await openPlugin(page, PLUGIN, payload);
    // The parsed region/component tree draws one treeitem per node...
    await expect(page.locator(SUCCESS)).toHaveCount(9);
    // ...including the real page regions parsed from the metadata.
    await expect(item(page, 'header', 'region')).toHaveCount(1);
    await expect(item(page, 'main', 'region')).toHaveCount(1);
    expect(errors).toEqual([]);
  }
);

test(
  'flexipage renders a HomePage with standard and custom components',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openFixture(page, 'Sales_Home_Page.flexipage-meta.xml');
    await expect(page.locator('.overview-main-title')).toHaveText('Sales Home Page');
    // The root row is selected by default; its details list the page type.
    await expect(page.locator('.details-panel')).toContainText('HomePage');
    await expect(page.locator('.overview-header-right')).toContainText('home:desktopTemplate');
    // root + 2 regions + 7 components, none of them nested.
    await expect(page.locator(SUCCESS)).toHaveCount(10);
    await expect(item(page, 'home/desktopTemplate', 'block')).toHaveAttribute('aria-level', '1');
    await expect(item(page, 'main', 'region')).toHaveAttribute('aria-level', '2');
    await expect(item(page, 'sidebar', 'region')).toHaveAttribute('aria-level', '2');
    // Standard (wave, home), managed-package style and custom `c:` components.
    for (const name of [
      'home/assistant',
      'wave/waveDashboard',
      'c/salesLeaderboard',
      'runtime_sales_activities/todayTaskContainer',
      'flexipage/recentItems',
      'flexipage/filterListCard',
      'forceChatter/recommendationBundle',
    ]) {
      await expect(item(page, name, 'block')).toHaveAttribute('aria-level', '3');
    }
    expect(errors).toEqual([]);
  }
);

test(
  'flexipage renders custom and list-valued component properties',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openFixture(page, 'Sales_Home_Page.flexipage-meta.xml');
    // Selecting a row shows its parsed properties in the details panel.
    await item(page, 'c/salesLeaderboard', 'block').click();
    const details = page.locator('.details-panel');
    await expect(details).toContainText('c/salesLeaderboard');
    await expect(details).toContainText('maxRows');
    await expect(details).toContainText('THIS_QUARTER');
    await expect(details).toContainText('Top Sellers');
    // A list-valued property (valueList) on a standard component.
    await item(page, 'flexipage/recentItems', 'block').click();
    await expect(details).toContainText('entityNames');
    // Collapsed list value: a count of the valueListItems.
    await expect(details).toContainText('4 items');
    expect(errors).toEqual([]);
  }
);

test(
  'flexipage renders an AppPage with three regions, tabs and accordions',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openFixture(page, 'Service_Operations_Dashboard.flexipage-meta.xml');
    await expect(page.locator('.overview-main-title')).toHaveText('Service Operations Dashboard');
    // The root row is selected by default; its details list the page type.
    await expect(page.locator('.details-panel')).toContainText('AppPage');
    // Collapsed by default: root + 3 regions + the 4 components directly in them.
    await expect(page.locator(SUCCESS)).toHaveCount(8);
    for (const name of ['header', 'main', 'sidebar']) {
      await expect(item(page, name, 'region')).toHaveAttribute('aria-level', '2');
    }
    await expandAll(page);
    // Tabset -> tabs facet -> three tabs -> body facets with their components.
    await expect(page.locator(SUCCESS)).toHaveCount(27);
    await expect(item(page, 'flexipage/tabset', 'block')).toHaveAttribute('aria-level', '3');
    await expect(item(page, 'tabs', 'region')).toHaveAttribute('aria-level', '4');
    await expect(item(page, 'flexipage/tab', 'block')).toHaveCount(3);
    await expect(item(page, 'flexipage/tab', 'block').first()).toHaveAttribute('aria-level', '5');
    await expect(item(page, 'body', 'region')).toHaveCount(5);
    await expect(item(page, 'c/caseVolumeChart', 'block')).toHaveAttribute('aria-level', '7');
    await expect(item(page, 'c/slaRiskAura', 'block')).toHaveAttribute('aria-level', '7');
    // Accordion -> sections facet -> two sections -> body.
    await expect(item(page, 'flexipage/accordion', 'block')).toHaveAttribute('aria-level', '3');
    await expect(item(page, 'sections', 'region')).toHaveAttribute('aria-level', '4');
    await expect(item(page, 'flexipage/accordionSection', 'block')).toHaveCount(2);
    await expect(item(page, 'c/escalationPlaybook', 'block')).toHaveAttribute('aria-level', '7');
    // Facet regions are embedded under their component, never shown at the top.
    await expect(item(page, 'Facet-a1f0c3d2-6b1e-4c1a-9d52-1e0c7a7b9001', 'region')).toHaveCount(0);
    expect(errors).toEqual([]);
  }
);

test(
  'flexipage renders a RecordPage with dynamic forms, tabs and field instances',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openFixture(page, 'Opportunity_Dynamic_Record_Page.flexipage-meta.xml');
    await expect(page.locator('.overview-main-title')).toHaveText(
      'Opportunity Dynamic Record Page'
    );
    // The root row is selected by default; its details list the page type.
    await expect(page.locator('.details-panel')).toContainText('RecordPage');
    await expect(page.locator('.overview-header-right')).toContainText('Opportunity');
    await expect(page.locator('.overview-header-right')).toContainText(
      'flexipage:recordHomeWithSubheaderTemplateDesktop'
    );
    // Header, subheader, main and sidebar regions.
    for (const name of ['header', 'subheader', 'main', 'sidebar']) {
      await expect(item(page, name, 'region')).toHaveAttribute('aria-level', '2');
    }
    await expect(page.locator(SUCCESS)).toHaveCount(10);
    await expandAll(page);
    await expect(page.locator(SUCCESS)).toHaveCount(50);
    // Three tabs; the detail tab holds four field sections.
    await expect(item(page, 'flexipage/tab', 'block')).toHaveCount(3);
    await expect(item(page, 'flexipage/fieldSection', 'block')).toHaveCount(4);
    await expect(item(page, 'columns', 'region')).toHaveCount(4);
    await expect(item(page, 'flexipage/column', 'block')).toHaveCount(4);
    // Native fieldInstance rows (14 fields) sit inside columns / sections.
    await expect(item(page, 'field', 'field')).toHaveCount(14);
    await expect(item(page, 'field', 'field').first()).toHaveAttribute('aria-level', '11');
    // Related lists and activity tabs hold plain components.
    await expect(item(page, 'force/relatedListContainer', 'block')).toHaveCount(1);
    await expect(item(page, 'runtime_sales_activities/activityPanel', 'block')).toHaveCount(2);
    // A field row shows its fieldItem and behavior in the details panel.
    await item(page, 'field', 'field').first().click();
    await expect(page.locator('.details-panel')).toContainText('Record.Name');
    await expect(page.locator('.details-panel')).toContainText('required');
    expect(errors).toEqual([]);
  }
);

test(
  'flexipage renders a UtilityBar page with a single region',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openFixture(page, 'Sales_Console_Utility_Bar.flexipage-meta.xml');
    await expect(page.locator('.overview-main-title')).toHaveText('Sales Console Utility Bar');
    // The root row is selected by default; its details list the page type.
    await expect(page.locator('.details-panel')).toContainText('UtilityBar');
    await expect(page.locator(SUCCESS)).toHaveCount(7);
    await expect(item(page, 'one/utilityBarTemplateDesktop', 'block')).toHaveAttribute(
      'aria-level',
      '1'
    );
    await expect(item(page, 'utilityItems', 'region')).toHaveAttribute('aria-level', '2');
    for (const name of [
      'runtime_sales_activities/todayTaskContainer',
      'forceChatter/feedUtility',
      'lightning/recentItems',
      'c/quickQuoteBuilder',
      'c/callScriptAssistant',
    ]) {
      await expect(item(page, name, 'block')).toHaveAttribute('aria-level', '3');
    }
    await item(page, 'c/quickQuoteBuilder', 'block').click();
    await expect(page.locator('.details-panel')).toContainText('panelWidth');
    await expect(page.locator('.details-panel')).toContainText('Standard');
    expect(errors).toEqual([]);
  }
);

test(
  'flexipage renders a CommAppPage with a single content region',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openFixture(page, 'Partner_Portal_Landing.flexipage-meta.xml');
    await expect(page.locator('.overview-main-title')).toHaveText('Partner Portal Landing');
    // The root row is selected by default; its details list the page type.
    await expect(page.locator('.details-panel')).toContainText('CommAppPage');
    await expect(page.locator(SUCCESS)).toHaveCount(5);
    await expect(item(page, 'siteforce/sldsOneColLayout', 'block')).toHaveAttribute(
      'aria-level',
      '1'
    );
    await expect(item(page, 'content', 'region')).toHaveAttribute('aria-level', '2');
    await expect(item(page, 'forceCommunity/richTextEditor', 'block')).toHaveAttribute(
      'aria-level',
      '3'
    );
    await expect(item(page, 'forceCommunity/searchBox', 'block')).toHaveAttribute(
      'aria-level',
      '3'
    );
    await expect(item(page, 'c/partnerDealRegistration', 'block')).toHaveAttribute(
      'aria-level',
      '3'
    );
    expect(errors).toEqual([]);
  }
);

bootstrapSuite(flexipage);
liveUpdateSuite(flexipage);
vibeEditSuite(flexipage, {
  idle: 'Select',
  active: 'Selecting',
  placeholder: 'Describe the change you want…',
});
