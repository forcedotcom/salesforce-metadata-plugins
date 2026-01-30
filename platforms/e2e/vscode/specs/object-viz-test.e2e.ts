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
const APP_COMMAND = 'Visualization: Show Visualizer';
const APP_TAB_NAME = 'Visualization';
const APP_ACTION_NAME = 'Show Visualizer';
const APP_SELECTORS = {
  visualizationElements: 'svg, .mermaidTooltip, [id^="entity-"], .er',
  clickableObjectElement: 'g[data-id="Test__c"]',
  fieldDetailsPanel: '#field-details-panel',
  fieldList: '#field-details-panel .field-list',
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

    // 2. Click the "Show Visualizer" button - test provides action name
    console.log('Clicking Show Visualizer button in editor title');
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
    console.log('Executing Show Visualizer command via command palette');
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

    // Verify the panel has the fields list
    console.log('Checking for field list');
    const isVisible = await WebviewUtils.isElementVisibleInWebview(APP_SELECTORS.fieldList);
    expect(isVisible).to.equal(true, 'Field list should be visible in panel');
  });
});
