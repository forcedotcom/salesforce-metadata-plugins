/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { expect } from 'chai';
import * as path from 'path';
// Minimal imports from vscode-extension-tester - only what's not provided by test-tools
import { VSBrowser, WebElement, WebView } from 'vscode-extension-tester';
// Higher-level utilities from Salesforce test-tools
import {
  Duration,
  pause,
  openFile,
} from '@salesforce/salesforcedx-vscode-test-tools/lib/src/core/index.js';
import {
  executeQuickPick,
  getWorkbench,
} from '@salesforce/salesforcedx-vscode-test-tools/lib/src/ui-interaction/index.js';

describe('Object Metadata Visualizer E2E Tests', function () {
  this.timeout(120000); // Increased timeout for E2E operations with webview interactions

  // The test file - TestObject.object-meta.xml contains fields, relationships, and validation rules
  const testFileName = 'TestObject.object-meta.xml';
  const testFilePath = path.resolve(
    __dirname,
    '../../../../assets/sfdc-proj/force-app/main/default/objects',
    testFileName
  );

  afterEach(async () => {
    // Cleanup after each test: Close all editors using getWorkbench() helper
    // Wrap in try-catch to prevent cleanup failures from failing the test suite
    try {
      // Press Escape multiple times to dismiss any dialogs that might be blocking
      const driver = VSBrowser.instance.driver;
      for (let i = 0; i < 3; i++) {
        await driver.actions().sendKeys('\uE00C').perform(); // Escape key
        await pause(Duration.milliseconds(200));
      }

      const workbench = getWorkbench();
      const editorView = workbench.getEditorView();
      await editorView.closeAllEditors();

      // Wait for cleanup to complete
      await pause(Duration.seconds(2));
    } catch (error) {
      console.log('Cleanup warning (non-fatal):', error);
    }
  });

  it('should open visualizer by clicking the editor title button and show webview to the right', async () => {
    console.log('Test 1: Opening visualizer via editor title button');

    // 1. Open the test object metadata file
    console.log(`Opening test file: ${testFilePath}`);
    await openFile(testFilePath);

    // Wait for editor to open and settle
    const driver = VSBrowser.instance.driver;
    await driver.wait(
      async () => {
        const workbench = getWorkbench();
        const editorView = workbench.getEditorView();
        const titles = await editorView.getOpenEditorTitles();
        return titles.includes(testFileName);
      },
      30000,
      `Editor for ${testFileName} did not open in time`
    );

    // Verify file is open
    const workbench = getWorkbench();
    const editorView = workbench.getEditorView();
    const titles = await editorView.getOpenEditorTitles();
    expect(titles).to.include(testFileName);

    await pause(Duration.seconds(2));

    // 2. Click the "Show Visualizer" button in the editor title area
    console.log('Clicking Show Visualizer button in editor title');
    let action;
    await driver.wait(
      async () => {
        try {
          const currentEditorView = getWorkbench().getEditorView();
          action = await currentEditorView.getAction('Show Visualizer');
          return action !== undefined;
        } catch {
          return false;
        }
      },
      30000,
      'Could not find "Show Visualizer" action button'
    );

    expect(action).to.not.equal(undefined);
    await action!.click();

    // 3. Wait for the Webview to load and verify it opens to the right
    console.log('Waiting for Visualization tab to appear');
    await driver.wait(
      async () => {
        try {
          const currentEditorView = getWorkbench().getEditorView();
          const tabs = await currentEditorView.getOpenEditorTitles();
          return tabs.includes('Visualization');
        } catch {
          return false;
        }
      },
      15000,
      'Visualization tab did not appear after clicking button'
    );

    // Verify the visualization tab is open
    const finalEditorView = getWorkbench().getEditorView();
    const openTabs = await finalEditorView.getOpenEditorTitles();
    expect(openTabs).to.include('Visualization');
    console.log('✅ Webview opened successfully to the right');

    // 4. Verify webview content loads
    const webview = new WebView();
    await webview.switchToFrame();

    try {
      // Wait for content to load and verify basic structure
      await driver.wait(
        async () => {
          try {
            const body = await driver.findElement({ css: 'body' });
            return await body.isDisplayed();
          } catch {
            return false;
          }
        },
        10000,
        'Webview body did not load'
      );

      const body = await driver.findElement({ css: 'body' });
      expect(await body.isDisplayed()).to.equal(true);
      console.log('✅ Webview content loaded successfully');
    } finally {
      await webview.switchBack();
    }
  });

  it('should open visualizer through command palette and display object visualization', async () => {
    console.log('Test 2: Opening visualizer via command palette');

    // 1. Open the test object metadata file
    console.log(`Opening test file: ${testFilePath}`);
    await openFile(testFilePath);

    // Wait for editor to open
    const driver = VSBrowser.instance.driver;
    await driver.wait(
      async () => {
        const workbench = getWorkbench();
        const editorView = workbench.getEditorView();
        const titles = await editorView.getOpenEditorTitles();
        return titles.includes(testFileName);
      },
      30000,
      `Editor for ${testFileName} did not open in time`
    );

    // Verify file is open
    const workbench = getWorkbench();
    const editorView = workbench.getEditorView();
    const titles = await editorView.getOpenEditorTitles();
    expect(titles).to.include(testFileName);

    await pause(Duration.seconds(2));

    // 2. Use command palette to execute "Visualization: Show Visualizer"
    console.log('Executing Show Visualizer command via command palette');
    await executeQuickPick('Visualization: Show Visualizer', Duration.seconds(10));

    // 3. Wait for the Webview to load
    console.log('Waiting for Visualization tab to appear');
    await driver.wait(
      async () => {
        try {
          const currentEditorView = getWorkbench().getEditorView();
          const tabs = await currentEditorView.getOpenEditorTitles();
          return tabs.includes('Visualization');
        } catch {
          return false;
        }
      },
      15000,
      'Visualization tab did not appear after command palette execution'
    );

    const finalEditorView = getWorkbench().getEditorView();
    const openTabs = await finalEditorView.getOpenEditorTitles();
    expect(openTabs).to.include('Visualization');

    // 4. Verify webview content and visualization elements
    const webview = new WebView();
    await webview.switchToFrame();

    try {
      // Wait for visualization content to load
      await driver.wait(
        async () => {
          try {
            const body = await driver.findElement({ css: 'body' });
            return await body.isDisplayed();
          } catch {
            return false;
          }
        },
        10000,
        'Webview content did not load'
      );

      // Look for visualization elements (Mermaid diagram or object visualization components)
      await driver.wait(
        async () => {
          try {
            // Look for common visualization elements
            const elements = await driver.findElements({
              css: 'svg, canvas, .mermaid, .object-visualization, .diagram-container',
            });
            return elements.length > 0;
          } catch {
            return false;
          }
        },
        10000,
        'Visualization elements did not appear'
      );

      console.log('✅ Object visualization loaded successfully via command palette');
    } finally {
      await webview.switchBack();
    }
  });

  it('should open visualizer and show sidebar when clicking on object in visualization', async () => {
    console.log('Test 3: Interactive test - clicking on object in visualization');

    // 1. Open the test object metadata file and launch visualizer
    console.log(`Opening test file and launching visualizer: ${testFilePath}`);
    await openFile(testFilePath);

    const driver = VSBrowser.instance.driver;

    // Wait for editor to open
    await driver.wait(
      async () => {
        const workbench = getWorkbench();
        const editorView = workbench.getEditorView();
        const titles = await editorView.getOpenEditorTitles();
        return titles.includes(testFileName);
      },
      30000,
      `Editor for ${testFileName} did not open in time`
    );

    await pause(Duration.seconds(2));

    // Launch visualizer via command palette
    console.log('Launching visualizer via command palette');
    await executeQuickPick('Visualization: Show Visualizer', Duration.seconds(10));

    // Wait for visualization tab
    await driver.wait(
      async () => {
        try {
          const editorView = getWorkbench().getEditorView();
          const tabs = await editorView.getOpenEditorTitles();
          return tabs.includes('Visualization');
        } catch {
          return false;
        }
      },
      15000,
      'Visualization tab did not appear'
    );

    // 2. Switch to webview and interact with visualization
    const webview = new WebView();
    await webview.switchToFrame();

    try {
      // Wait for visualization to fully load
      console.log('Waiting for visualization to fully load');
      await driver.wait(
        async () => {
          try {
            // Look for clickable elements in the visualization
            const clickableElements = await driver.findElements({
              css: 'svg g, .node, .object-node, .clickable, [data-testid*="object"], rect, circle',
            });
            return clickableElements.length > 0;
          } catch {
            return false;
          }
        },
        15000,
        'Visualization elements did not become clickable'
      );

      // 3. Find and click on an object/node in the visualization
      console.log('Looking for clickable object in visualization');
      const clickableElements = await driver.findElements({
        css: 'svg g, .node, .object-node, .clickable, [data-testid*="object"], rect, circle',
      });

      expect(clickableElements.length).to.be.greaterThan(
        0,
        'No clickable elements found in visualization'
      );

      // Click on the first available clickable element
      console.log(
        `Found ${clickableElements.length} clickable elements, clicking on the first one`
      );
      await clickableElements[0].click();

      // Wait a moment for the interaction to process
      await pause(Duration.seconds(2));

      // 4. Verify sidebar appears and has "open" class
      console.log('Checking for sidebar with "open" class');
      let fieldDetailsPanel: WebElement;
      await driver.wait(
        async () => {
          try {
            const elements = await driver.findElements({
              css: '#field-details-panel',
            });
            if (elements.length > 0) {
              fieldDetailsPanel = elements[0];
              const classes = await fieldDetailsPanel.getAttribute('class');
              return classes && classes.includes('open');
            }
            return false;
          } catch {
            return false;
          }
        },
        10000,
        'Field details panel did not open after clicking object'
      );

      // Verify the panel has the "open" class
      const classes = await fieldDetailsPanel!.getAttribute('class');
      expect(classes).to.include('open', 'Field details panel does not have "open" class');

      console.log('✅ Field details panel opened successfully with "open" class');
    } finally {
      await webview.switchBack();
    }
  });
});
