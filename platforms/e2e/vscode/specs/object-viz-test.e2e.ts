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
  getTestAssetPaths,
  cleanupAfterTest,
} from '../utils/index.js';

// Application-specific constants (test knows these, utils don't)
const APP_COMMAND = 'Visualization: Show Visualizer';
const APP_TAB_NAME = 'Visualization';
const APP_ACTION_NAME = 'Show Visualizer';
const APP_SELECTORS = {
  visualizationElements: 'svg, .mermaidTooltip, [id^="entity-"], .er',
  clickableElements: 'g[id^="entity-"], rect.er.entityBox, .er.entityLabel',
  fieldDetailsPanel: '#field-details-panel',
};

describe('Object Metadata Visualizer E2E Tests', function () {
  this.timeout(120000);

  // Get test asset paths using the new helper
  const testAssets = getTestAssetPaths(__dirname);
  const testFileName = 'TestObject.object-meta.xml';
  const testFilePath = testAssets.object;

  afterEach(async () => {
    await cleanupAfterTest();
  });

  it('should open visualizer by clicking the editor title button and show webview to the right', async () => {
    console.log('Test 1: Opening visualizer via editor title button');

    // 1. Open the test object metadata file using utility
    console.log(`Opening test file: ${testFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(testFilePath, testFileName);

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
    console.log('✅ Webview opened successfully to the right');

    // 4. Verify webview content loads - test provides selector
    await WebviewUtils.verifyWebviewContent('body');

    const body = await WebviewUtils.accessWebviewDocument();
    expect(await body.isDisplayed()).to.equal(true);
    console.log('✅ Webview content loaded successfully');
  });

  it('should open visualizer through command palette and display object visualization', async () => {
    console.log('Test 2: Opening visualizer via command palette');

    // 1. Open the test object metadata file using utility
    console.log(`Opening test file: ${testFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(testFilePath, testFileName);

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
    const visualizationElements = await WebviewUtils.findElementsInWebview(
      APP_SELECTORS.visualizationElements
    );
    expect(visualizationElements.length).to.be.greaterThan(
      0,
      'Visualization elements should be present'
    );

    console.log('✅ Object visualization loaded successfully via command palette');
  });

  it('should open visualizer and show sidebar when clicking on object in visualization', async () => {
    console.log('Test 3: Interactive test - clicking on object in visualization');

    // 1. Open file and launch visualizer - test provides all names/selectors
    console.log(`Opening test file and launching visualizer: ${testFilePath}`);
    await EditorUtils.openFileAndWaitForEditor(testFilePath, testFileName);
    await CommandUtils.executeCommandAndWaitForTab(APP_COMMAND, APP_TAB_NAME);

    // 2. Verify content loaded and get clickable elements - test provides selectors
    await WebviewUtils.verifyWebviewContent('body');

    console.log('Waiting for visualization to fully load');
    const clickableElements = await WebviewUtils.findElementsInWebview(
      APP_SELECTORS.clickableElements
    );

    expect(clickableElements.length).to.be.greaterThan(
      0,
      'No clickable elements found in visualization'
    );

    // 3. Click on the first visualization element - test provides selector
    console.log(`Found ${clickableElements.length} clickable elements, clicking on the first one`);
    await WebviewUtils.clickElementInWebview(APP_SELECTORS.clickableElements);

    // 4. Verify sidebar opens - test provides panel selector and class
    console.log('Waiting for field details panel to open');
    await WebviewUtils.waitForElementClass(APP_SELECTORS.fieldDetailsPanel, 'open');

    // Verify the panel has the "open" class
    const panel = await WebviewUtils.findElementInWebview(APP_SELECTORS.fieldDetailsPanel);
    const classes = await panel.getAttribute('class');
    expect(classes).to.include('open', 'Field details panel does not have "open" class');

    console.log('✅ Field details panel opened successfully with "open" class');
  });

  it('should complete full interaction workflow', async () => {
    console.log('Test 4: Complete workflow');

    // 1. Open file and launch via editor button - test provides all specifics
    await EditorUtils.openFileAndWaitForEditor(testFilePath, testFileName);
    await EditorUtils.clickEditorTitleAction(APP_ACTION_NAME);
    await WebviewUtils.waitForWebviewTab(APP_TAB_NAME);

    // 2. Verify content and interaction - test provides selectors
    await WebviewUtils.verifyWebviewContent('body');
    const visualizationElements = await WebviewUtils.findElementsInWebview(
      APP_SELECTORS.visualizationElements
    );
    const clickableElements = await WebviewUtils.findElementsInWebview(
      APP_SELECTORS.clickableElements
    );

    // 3. Verify visualization loaded properly
    expect(visualizationElements.length).to.be.greaterThan(0, 'No visualization elements found');
    expect(clickableElements.length).to.be.greaterThan(0, 'No clickable elements found');

    // 4. Test interaction
    await WebviewUtils.clickElementInWebview(APP_SELECTORS.clickableElements);
    await WebviewUtils.waitForElementClass(APP_SELECTORS.fieldDetailsPanel, 'open');

    console.log('✅ Complete interaction workflow completed successfully');
  });
});
