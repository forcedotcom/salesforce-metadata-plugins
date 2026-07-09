/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { expect } from 'chai';
import {
  EditorUtils,
  WebviewUtils,
  CommandUtils,
  getTestAssetPath,
  cleanupAfterTest,
} from '../utils/index.js';

// Application-specific constants (test knows these, utils don't)
const APP_COMMAND = 'Visualization: Visualize';
const APP_TAB_NAME = 'Visualization';
const APP_ACTION_NAME = 'Visualize';
const APP_SELECTORS = {
  visualizer: '.uem-visualizer',
  overviewPanel: '.overview-panel',
  structureTree: '.structure-tree',
  detailsPanel: '.details-panel',
  treeNode: '.tree-node',
  treeContent: '.tree-content',
  overviewTitle: '.overview-main-title',
  overviewSubtitle: '.overview-subtitle',
  overviewBadge: '.overview-badge',
  detailsContent: '.details-content-filled',
  detailsEmptyState: '.details-content',
  detailsPanelHeader: '.details-panel-header',
  nodeLabel: '.node-label',
  propertyRenderer: '.property-renderer',
  propertyName: '.property-name',
};

// Expected content derived from the Account_Record_Page.flexipage-meta.xml test fixture
const EXPECTED = {
  masterLabel: 'Account Record Page',
  apiName: 'Account_Record_Page',
  pageType: 'RecordPage',
  sobjectType: 'Account',
  templateName: 'flexipage:recordHomeTemplateDesktop',
  // Top-level regions expected in the structure tree
  topLevelRegions: ['header', 'main', 'sidebar'],
  // Minimum number of tree nodes (regions + components + fields)
  minTreeNodeCount: 5,
};

/**
 * Helper: open the test flexipage and launch the visualizer via command palette
 */
async function openFlexipageVisualizer(testFilePath: string): Promise<void> {
  await EditorUtils.openFileAndWaitForEditor(testFilePath);
  await CommandUtils.executeCommandAndWaitForTab(APP_COMMAND, APP_TAB_NAME);
  await WebviewUtils.verifyWebviewContent(APP_SELECTORS.visualizer);
}

describe('FlexiPage Visualizer E2E Tests', function () {
  const testFileName = 'Account_Record_Page.flexipage-meta.xml';
  const testFilePath = getTestAssetPath('flexipages', testFileName);

  afterEach(async () => {
    await cleanupAfterTest();
  });

  it('should open visualizer by clicking the editor title button and show webview', async () => {
    console.log(`Opening test file: ${testFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(testFilePath);

    const isOpen = await EditorUtils.isTabOpen(testFileName);
    expect(isOpen).to.equal(true, `File ${testFileName} should be open in editor`);

    console.log('Clicking Visualize button in editor title');
    await EditorUtils.clickEditorTitleAction(APP_ACTION_NAME);

    await WebviewUtils.waitForWebviewTab(APP_TAB_NAME);
    const openTabs = await EditorUtils.getOpenEditorTabs();
    expect(openTabs).to.include(APP_TAB_NAME);
    console.log('Webview opened successfully');

    await WebviewUtils.verifyWebviewContent('body');
    const isBodyVisible = await WebviewUtils.isElementVisibleInWebview('body');
    expect(isBodyVisible).to.equal(true, 'Body element should be visible in webview');
  });

  it('should open visualizer through command palette and display flexipage visualization', async () => {
    console.log(`Opening test file: ${testFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(testFilePath);

    const isOpen = await EditorUtils.isTabOpen(testFileName);
    expect(isOpen).to.equal(true, `File ${testFileName} should be open in editor`);

    console.log('Executing Visualize command via command palette');
    await CommandUtils.executeCommandAndWaitForTab(APP_COMMAND, APP_TAB_NAME);

    const openTabs = await EditorUtils.getOpenEditorTabs();
    expect(openTabs).to.include(APP_TAB_NAME);

    await WebviewUtils.verifyWebviewContent('body');
    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.visualizer);
  });

  it('should display overview panel, structure tree, and details panel', async () => {
    console.log(`Opening test file and launching visualizer: ${testFilePath}`);
    await openFlexipageVisualizer(testFilePath);

    const isOverviewVisible = await WebviewUtils.isElementVisibleInWebview(
      APP_SELECTORS.overviewPanel
    );
    expect(isOverviewVisible).to.equal(true, 'Overview panel should be visible');

    const isTreeVisible = await WebviewUtils.isElementVisibleInWebview(APP_SELECTORS.structureTree);
    expect(isTreeVisible).to.equal(true, 'Structure tree should be visible');

    const isDetailsVisible = await WebviewUtils.isElementVisibleInWebview(
      APP_SELECTORS.detailsPanel
    );
    expect(isDetailsVisible).to.equal(true, 'Details panel should be visible');
  });

  it('should show tree nodes and display details when a node is clicked', async () => {
    console.log(`Opening test file and launching visualizer: ${testFilePath}`);
    await openFlexipageVisualizer(testFilePath);

    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.treeNode);
    const hasNodes = await WebviewUtils.hasElementsInWebview(APP_SELECTORS.treeNode);
    expect(hasNodes).to.equal(true, 'Should have at least one tree node');

    await WebviewUtils.clickElementInWebview(APP_SELECTORS.treeNode);
    const hasDetails = await WebviewUtils.isElementVisibleInWebview(APP_SELECTORS.detailsContent);
    expect(hasDetails).to.equal(true, 'Details content should be visible after clicking a node');
  });

  it('should display the correct flexipage title and metadata in the overview panel', async () => {
    console.log(`Opening test file and launching visualizer: ${testFilePath}`);
    await openFlexipageVisualizer(testFilePath);

    // Verify overview title shows the flexipage masterLabel
    const title = await WebviewUtils.getElementText(APP_SELECTORS.overviewTitle);
    expect(title).to.include(
      EXPECTED.masterLabel,
      `Overview title should contain "${EXPECTED.masterLabel}"`
    );

    // Verify overview badges contain key metadata (badges display as "LABEL:\nvalue")
    const badgeTexts = await WebviewUtils.withElements(
      APP_SELECTORS.overviewBadge,
      async (elements) => {
        return Promise.all(elements.map((el) => el.getText()));
      }
    );
    const allBadgeText = badgeTexts.join(' ');
    expect(allBadgeText.toLowerCase()).to.include(
      EXPECTED.sobjectType.toLowerCase(),
      `Badges should show sobject type "${EXPECTED.sobjectType}"`
    );
    expect(allBadgeText.toLowerCase()).to.include(
      'template',
      'Badges should show a template label'
    );
  });

  it('should render a tree with the expected number of nodes and region labels', async () => {
    console.log(`Opening test file and launching visualizer: ${testFilePath}`);
    await openFlexipageVisualizer(testFilePath);

    // Verify minimum node count — the Account Record Page has many components and fields
    const hasMinNodes = await WebviewUtils.hasElementsInWebview(
      APP_SELECTORS.treeNode,
      EXPECTED.minTreeNodeCount
    );
    expect(hasMinNodes).to.equal(
      true,
      `Tree should have at least ${EXPECTED.minTreeNodeCount} nodes`
    );

    // Collect all visible node labels
    const nodeLabels = await WebviewUtils.withElements(
      APP_SELECTORS.nodeLabel,
      async (elements) => {
        return Promise.all(elements.map((el) => el.getText()));
      }
    );

    // Verify top-level region names appear in the tree
    for (const regionName of EXPECTED.topLevelRegions) {
      const found = nodeLabels.some((label) =>
        label.toLowerCase().includes(regionName.toLowerCase())
      );
      expect(found).to.equal(true, `Tree should contain a node for the "${regionName}" region`);
    }
  });

  it('should show attribute details with property names when a tree node is clicked', async () => {
    console.log(`Opening test file and launching visualizer: ${testFilePath}`);
    await openFlexipageVisualizer(testFilePath);

    // Click the first tree node (root block)
    await WebviewUtils.clickElementInWebview(APP_SELECTORS.treeNode);
    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.detailsContent);

    // Verify the details panel header badge shows the selected node's definition
    const headerVisible = await WebviewUtils.isElementVisibleInWebview(
      APP_SELECTORS.detailsPanelHeader
    );
    expect(headerVisible).to.equal(true, 'Details panel header should be visible');

    // Verify properties are rendered
    const hasProperties = await WebviewUtils.hasElementsInWebview(APP_SELECTORS.propertyRenderer);
    expect(hasProperties).to.equal(true, 'Details panel should show at least one property');

    // Verify property names are displayed
    const propertyNames = await WebviewUtils.withElements(
      APP_SELECTORS.propertyName,
      async (elements) => {
        return Promise.all(elements.map((el) => el.getText()));
      }
    );
    expect(propertyNames.length).to.be.greaterThan(0, 'Should display property name labels');
  });
});
