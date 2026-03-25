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
} from '../utils/index.js';

// Application-specific constants (test knows these, utils don't)
const APP_COMMAND = 'Visualization: Visualize';
const APP_TAB_NAME = 'Visualization';
const APP_ACTION_NAME = 'Visualize';
const APP_SELECTORS = {
  visualizationElements: '.react-flow',
  clickableObjectElement: '.react-flow__node',
  objectCard: '.object-card',
  fieldRow: '.field-row',
};

describe('Object Metadata Visualizer E2E Tests', function () {
  // Get test asset path
  const testFileName = 'Test__c.object-meta.xml';
  const testFileRelativePath = `Test__c/${testFileName}`;
  const testFilePath = getTestAssetPath('objects', testFileRelativePath);

  afterEach(async () => {
    await cleanupAfterTest();
  });

  it('should open visualizer by clicking the editor title button and show webview to the right', async () => {
    // 1. Open the test object metadata file using utility
    console.log(`Opening test file: ${testFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(testFilePath);

    // Verify file is open using utility
    const isOpen = await EditorUtils.isTabOpen(testFileName);
    expect(isOpen).to.equal(true, `File ${testFileName} should be open in editor`);

    // 2. Click the "Visualize" button - test provides action name
    console.log('Clicking Visualize button in editor title');
    await EditorUtils.clickEditorTitleAction(APP_ACTION_NAME);

    // 3. Verify the visualization tab is open - test provides tab name
    await WebviewUtils.waitForWebviewTab(APP_TAB_NAME);
    const openTabs = await EditorUtils.getOpenEditorTabs();
    expect(openTabs).to.include(APP_TAB_NAME);
    console.log('Webview opened successfully to the right');

    // 4. Verify webview content loads - test provides selector
    await WebviewUtils.verifyWebviewContent('body');

    // Additional validation using the new validation method
    const isBodyVisible = await WebviewUtils.isElementVisibleInWebview('body');
    expect(isBodyVisible).to.equal(true, 'Body element should be visible in webview');
  });

  it('should open visualizer through command palette and display object visualization', async () => {
    // 1. Open the test object metadata file using utility
    console.log(`Opening test file: ${testFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(testFilePath);

    // Verify file is open using utility
    const isOpen = await EditorUtils.isTabOpen(testFileName);
    expect(isOpen).to.equal(true, `File ${testFileName} should be open in editor`);

    // 2. Use command palette to launch visualizer - test provides command name
    console.log('Executing Visualize command via command palette');
    await CommandUtils.executeCommandAndWaitForTab(APP_COMMAND, APP_TAB_NAME);

    // 3. Verify visualization tab and content
    const openTabs = await EditorUtils.getOpenEditorTabs();
    expect(openTabs).to.include(APP_TAB_NAME);

    // 4. Verify webview content and visualization elements - test provides selectors
    await WebviewUtils.verifyWebviewContent('body');

    // Wait for visualization elements to load - test provides selectors
    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.visualizationElements);
  });

  it('should open visualizer and show sidebar when clicking on object in visualization', async () => {
    // 1. Open file and launch visualizer - test provides all names/selectors
    console.log(`Opening test file and launching visualizer: ${testFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(testFilePath);
    await CommandUtils.executeCommandAndWaitForTab(APP_COMMAND, APP_TAB_NAME);

    // 2. Verify content loaded and get clickable elements - test provides selectors
    await WebviewUtils.verifyWebviewContent('body');

    console.log('Waiting for visualization to fully load');
    await WebviewUtils.verifyWebviewContent(APP_SELECTORS.clickableObjectElement);

    // 3. Click on the first visualization element - test provides selector
    console.log('Found clickable element');
    await WebviewUtils.clickElementInWebview(APP_SELECTORS.clickableObjectElement);

    // Verify the object card and field rows are visible in the node
    console.log('Checking for object card and field rows');
    const isObjectCardVisible = await WebviewUtils.isElementVisibleInWebview(
      APP_SELECTORS.objectCard
    );
    expect(isObjectCardVisible).to.equal(true, 'Object card should be visible in node');

    const isFieldRowVisible = await WebviewUtils.isElementVisibleInWebview(APP_SELECTORS.fieldRow);
    expect(isFieldRowVisible).to.equal(true, 'Field rows should be visible in object card');
  });
});
