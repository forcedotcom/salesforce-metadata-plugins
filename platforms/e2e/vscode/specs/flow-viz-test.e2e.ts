/**
 * Copyright (c) 2025, Salesforce, Inc.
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
  withTimeout,
} from '../utils/index.js';

const APP_COMMAND = 'Visualization: Visualize';
const APP_TAB_NAME = 'Visualization';
const APP_ACTION_NAME = 'Visualize';

const APP_SELECTORS = {
  reactFlowCanvas: '.react-flow',
  reactFlowNodes: '.react-flow__node',
  reactFlowEdges: '.react-flow__edge',
  zoomBar: '.mv-zoom-bar',
  flowApp: '.flow-app',
  flowNode: '.flow-node',
};

describe('Flow Metadata Visualizer E2E Tests', function () {
  const flowFileName = 'Route_Support_Case.flow-meta.xml';
  const flowFilePath = getTestAssetPath('flows', flowFileName);

  afterEach(async () => {
    await cleanupAfterTest();
  });

  it('should open visualizer from flow-meta.xml via editor title button and render the diagram', async function () {
    withTimeout(this).long();

    console.log(`Opening test file: ${flowFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(flowFilePath);

    const isOpen = await EditorUtils.isTabOpen(flowFileName);
    expect(isOpen).to.equal(true, `File ${flowFileName} should be open in editor`);

    console.log('Clicking Visualize button in editor title');
    await EditorUtils.clickEditorTitleAction(APP_ACTION_NAME);

    await WebviewUtils.waitForWebviewTab(APP_TAB_NAME);
    const openTabs = await EditorUtils.getOpenEditorTabs();
    expect(openTabs).to.include(APP_TAB_NAME);
    console.log('Webview opened successfully');

    await WebviewUtils.verifyWebviewContent('body');
    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.flowApp);
  });

  it('should open visualizer via command palette and render React Flow canvas with nodes and edges', async function () {
    withTimeout(this).long();

    console.log(`Opening test file and launching visualizer: ${flowFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(flowFilePath);
    await CommandUtils.executeCommandAndWaitForTab(APP_COMMAND, APP_TAB_NAME);

    const openTabs = await EditorUtils.getOpenEditorTabs();
    expect(openTabs).to.include(APP_TAB_NAME);

    await WebviewUtils.verifyWebviewContent('body');

    console.log('Waiting for React Flow canvas to render');
    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.reactFlowCanvas);

    const hasNodes = await WebviewUtils.hasElementsInWebview(APP_SELECTORS.reactFlowNodes, 1);
    expect(hasNodes).to.equal(true, 'Flow diagram should contain at least one node');

    const hasFlowNodes = await WebviewUtils.hasElementsInWebview(APP_SELECTORS.flowNode, 1);
    expect(hasFlowNodes).to.equal(true, 'Flow diagram should render flow-node elements');

    const hasEdges = await WebviewUtils.hasElementsInWebview(APP_SELECTORS.reactFlowEdges, 1);
    expect(hasEdges).to.equal(true, 'Flow diagram should contain at least one connector edge');

    const hasControls = await WebviewUtils.isElementVisibleInWebview(APP_SELECTORS.zoomBar);
    expect(hasControls).to.equal(true, 'Flow zoom bar should be visible');
  });
});
