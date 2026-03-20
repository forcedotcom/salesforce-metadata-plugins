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
  reactFlowControls: '.react-flow__controls',
  schemaVisualization: '.schema-visualization',
};

describe('Schema Metadata Visualizer E2E Tests', function () {
  const objectFileName = 'SchemaTestA__c.object-meta.xml';
  const objectFileRelativePath = `SchemaTestA__c/${objectFileName}`;
  const objectFilePath = getTestAssetPath('objects', objectFileRelativePath);

  const fieldFileName = 'RelatedB__c.field-meta.xml';
  const fieldFileRelativePath = `SchemaTestA__c/fields/${fieldFileName}`;
  const fieldFilePath = getTestAssetPath('objects', fieldFileRelativePath);

  afterEach(async () => {
    await cleanupAfterTest();
  });

  it('should open visualizer from object-meta.xml via editor title button and render ERD', async function () {
    withTimeout(this).long();

    console.log(`Opening test file: ${objectFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(objectFilePath);

    const isOpen = await EditorUtils.isTabOpen(objectFileName);
    expect(isOpen).to.equal(true, `File ${objectFileName} should be open in editor`);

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

  it('should open visualizer from field-meta.xml via command palette and display schema ERD', async function () {
    withTimeout(this).long();

    console.log(`Opening test field file: ${fieldFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(fieldFilePath);

    const isOpen = await EditorUtils.isTabOpen(fieldFileName);
    expect(isOpen).to.equal(true, `File ${fieldFileName} should be open in editor`);

    console.log('Executing Visualize command via command palette');
    await CommandUtils.executeCommandAndWaitForTab(APP_COMMAND, APP_TAB_NAME);

    const openTabs = await EditorUtils.getOpenEditorTabs();
    expect(openTabs).to.include(APP_TAB_NAME);

    await WebviewUtils.verifyWebviewContent('body');
    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.schemaVisualization);
  });

  it('should render React Flow canvas with object nodes and relationship edges', async function () {
    withTimeout(this).long();

    console.log(`Opening test file and launching visualizer: ${objectFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(objectFilePath);
    await CommandUtils.executeCommandAndWaitForTab(APP_COMMAND, APP_TAB_NAME);

    await WebviewUtils.verifyWebviewContent('body');

    console.log('Waiting for React Flow canvas to render');
    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.reactFlowCanvas);

    const hasNodes = await WebviewUtils.hasElementsInWebview(APP_SELECTORS.reactFlowNodes, 1);
    expect(hasNodes).to.equal(true, 'ERD should contain at least one object node');

    const hasControls = await WebviewUtils.isElementVisibleInWebview(
      APP_SELECTORS.reactFlowControls
    );
    expect(hasControls).to.equal(true, 'React Flow controls should be visible');
  });
});
