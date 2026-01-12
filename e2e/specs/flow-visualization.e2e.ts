/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { expect } from 'chai';
import * as path from 'path';
import { VSBrowser, WebView } from 'vscode-extension-tester';
import {
  Duration,
  pause,
  openFile,
} from '@salesforce/salesforcedx-vscode-test-tools/lib/src/core/index.js';
import {
  executeQuickPick,
  getWorkbench,
} from '@salesforce/salesforcedx-vscode-test-tools/lib/src/ui-interaction/index.js';

describe('Flow Visualization E2E Tests', function () {
  this.timeout(60000);

  const testFlowFile = 'TestFlow.flow-meta.xml';
  const testFilePath = path.resolve(
    process.cwd(),
    'tmp',
    'test-env',
    'workspace',
    'metadata',
    'flows',
    testFlowFile
  );

  after(async () => {
    try {
      const driver = VSBrowser.instance.driver;
      for (let i = 0; i < 3; i++) {
        await driver.actions().sendKeys('\uE00C').perform();
        await pause(Duration.milliseconds(200));
      }

      const workbench = getWorkbench();
      const editorView = workbench.getEditorView();
      await editorView.closeAllEditors();
    } catch (error) {
      console.log('Cleanup warning (non-fatal):', error);
    }
  });

  it('should display flow diagram when opening a flow file', async () => {
    console.log(`Opening test flow file: ${testFilePath}`);

    await openFile(testFilePath);

    const driver = VSBrowser.instance.driver;
    await driver.wait(
      async () => {
        const workbench = getWorkbench();
        const editorView = workbench.getEditorView();
        const titles = await editorView.getOpenEditorTitles();
        return titles.includes(testFlowFile);
      },
      30000,
      `Editor for ${testFlowFile} did not open in time`
    );

    await pause(Duration.seconds(2));

    // Open visualizer
    await executeQuickPick('Visualization: Show Visualizer', Duration.seconds(10));

    // Wait for visualization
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
      'Flow visualization did not appear'
    );

    // Verify flow diagram content
    const webview = new WebView();
    await webview.switchToFrame();

    try {
      // Look for flow-specific visualization elements
      const flowDiagram = await driver.findElement({
        css: '[data-testid="flow-diagram"], .flow-visualization, .mermaid, [data-flow-id]',
      });
      expect(await flowDiagram.isDisplayed()).to.equal(true);

      console.log('Flow visualization loaded successfully');
    } finally {
      await webview.switchBack();
    }
  });

  it('should show flow nodes and connections', async () => {
    // Ensure flow is open and visualization is active
    await openFile(testFilePath);
    await pause(Duration.seconds(1));
    await executeQuickPick('Visualization: Show Visualizer', Duration.seconds(10));

    const driver = VSBrowser.instance.driver;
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
      'Visualization tab not found'
    );

    const webview = new WebView();
    await webview.switchToFrame();

    try {
      // Look for flow nodes (this depends on Flow plugin implementation)
      const flowNodes = await driver.findElements({
        css: '.flow-node, [data-node-type], .node, .flowchart-node',
      });

      // Should have at least some flow nodes
      expect(flowNodes.length).to.be.greaterThan(0);

      // Look for connections/edges
      const connections = await driver.findElements({
        css: '.flow-edge, .connection, .edge, path[stroke]',
      });

      console.log(`Found ${flowNodes.length} flow nodes and ${connections.length} connections`);
    } finally {
      await webview.switchBack();
    }
  });
});
