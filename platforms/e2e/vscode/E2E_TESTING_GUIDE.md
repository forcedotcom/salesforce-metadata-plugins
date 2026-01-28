# E2E Testing Guide for Salesforce Metadata Visualizer

This guide provides comprehensive documentation for writing, running, and understanding E2E tests for the VS Code platform of the Salesforce Metadata Visualizer.

## Table of Contents

1. [Overview](#overview)
2. [Setup and Installation](#setup-and-installation)
3. [Available Utilities](#available-utilities)
4. [Writing Tests](#writing-tests)
5. [Running Tests](#running-tests)
6. [Test Structure](#test-structure)
7. [Best Practices](#best-practices)
8. [Troubleshooting](#troubleshooting)

## Overview

The E2E testing framework provides utilities for testing metadata visualization features in VS Code. Tests simulate real user interactions like opening files, launching visualizers, and interacting with webview content.

### Architecture

```
platforms/
├── e2e/
│   ├── test-data/             # Shared test metadata files (platform-independent)
│   │   └── sfdc-proj/
│   │       └── force-app/main/default/
│   │           ├── objects/
│   │           ├── flows/
│   │           ├── permissionsets/
│   │           └── flexipages/
│   └── vscode/                # VS Code platform-specific tests
│       ├── specs/             # Test files (.e2e.ts)
│       ├── utils/             # Utility classes and helpers
│       │   ├── constants.ts   # Shared constants and timeouts
│       │   ├── editor-utils.ts# File and editor operations
│       │   ├── webview-utils.ts# Webview interactions
│       │   ├── visualizer-utils.ts# Visualizer-specific operations
│       │   ├── wait-utils.ts  # Wait patterns and retry logic
│       │   └── index.ts       # Main exports and helpers
│       └── specs-compiled/    # Compiled JavaScript (auto-generated)
└── user-dir/                  # Generated test environments and artifacts
```

## Setup and Installation

### Prerequisites

- Node.js 18+ (22.x recommended for ExTester compatibility)
- VS Code Extension installed
- Chrome browser for Selenium WebDriver

### Quick Start

```bash
# 1. Build the plugins
npm run build

# 2. Set up VS Code platform
npm run vs:platform setup

# 3. Run E2E tests
npm run vs:e2e
```

## Available Utilities

### EditorUtils

Handles file operations and VS Code editor interactions.

#### Key Methods:

```typescript
import { EditorUtils } from '../utils/index.js';

// Open a file and wait for editor to load
await EditorUtils.openFileAndWaitForEditor(filePath, fileName, timeout);

// Check if a specific tab is open
const isOpen = await EditorUtils.isTabOpen('MyFile.xml');

// Get all open editor tabs
const tabs = await EditorUtils.getOpenEditorTabs();

// Wait for a specific tab to appear
await EditorUtils.waitForEditorTab('Visualization', timeout);

// Click editor title action buttons
await EditorUtils.clickEditorTitleAction('Show Visualizer', timeout);

// Close all editors with cleanup
await EditorUtils.closeAllEditorsWithCleanup();
```

### WebviewUtils

Manages webview interactions and content verification.

#### Key Methods:

```typescript
import { WebviewUtils } from '../utils/index.js';

// Wait for visualization tab to appear
await WebviewUtils.waitForVisualizationTab();

// Verify webview content has loaded
await WebviewUtils.verifyWebviewContent();

// Access webview body element
const body = await WebviewUtils.accessWebviewBody();

// Execute code within webview frame
await WebviewUtils.withWebviewFrame(async () => {
  // Your webview operations here
});

// Find elements in webview
const element = await WebviewUtils.findElementInWebview('.my-selector');

// Wait for visualization elements to appear
const elements = await WebviewUtils.waitForVisualizationElements();

// Wait for clickable elements
const clickableElements = await WebviewUtils.waitForClickableElements();

// Access field details panel
const panel = await WebviewUtils.accessFieldDetailsPanel();

// Wait for panel to open
await WebviewUtils.waitForFieldDetailsPanelOpen();
```

### VisualizerUtils

Handles visualizer-specific operations and commands.

#### Key Methods:

```typescript
import { VisualizerUtils } from '../utils/index.js';

// Launch visualizer via command palette
await VisualizerUtils.launchVisualizerViaCommandPalette();

// Launch visualizer via editor button
await VisualizerUtils.launchVisualizerViaEditorButton();

// Access the "Show Visualizer" button
const button = await VisualizerUtils.accessShowVisualizerButton();

// Launch and wait for content to load
await VisualizerUtils.launchAndWaitForContent('commandPalette');

// Click first visualization element
await VisualizerUtils.clickFirstVisualizationElement();

// Wait for details panel to open
await VisualizerUtils.waitForDetailsPanel();

// Check if visualization has loaded
const isLoaded = await VisualizerUtils.isVisualizationLoaded();

// Get visualization information
const info = await VisualizerUtils.getVisualizationInfo();
```

### WaitUtils

Provides common wait patterns and retry logic.

#### Key Methods:

```typescript
import { WaitUtils } from '../utils/index.js';

// Generic wait with retry
const result = await WaitUtils.waitWithRetry(
  async () => await someOperation(),
  timeout,
  'Operation failed',
  retryInterval
);

// Wait for condition to be true
await WaitUtils.waitForCondition(
  async () => await element.isDisplayed(),
  timeout,
  'Element not visible'
);

// Wait for element to be visible
const element = await WaitUtils.waitForElementVisible('.my-selector');

// Wait for element to be clickable
const button = await WaitUtils.waitForElementClickable('.my-button');

// Simple pause
await WaitUtils.sleep(2000);

// Dismiss dialogs
await WaitUtils.dismissDialogs(3);
```

### TestHelpers

Pre-configured workflows for common test scenarios.

#### Key Methods:

```typescript
import { TestHelpers } from '../utils/index.js';

// Complete file opening and visualizer launch
await TestHelpers.openFileAndLaunchVisualizer(
  filePath,
  fileName,
  'commandPalette' // or 'editorButton'
);

// Cleanup after test
await TestHelpers.cleanupAfterTest();

// Complete interaction test workflow
await TestHelpers.completeInteractionTest(filePath, fileName);
```

### Utility Helpers

#### getTestAssetPaths()

Get paths to test metadata files:

```typescript
import { getTestAssetPaths } from '../utils/index.js';

const testAssets = getTestAssetPaths(__dirname);
// Returns:
// {
//   object: '/path/to/TestObject.object-meta.xml',
//   flow: '/path/to/TestFlow.flow-meta.xml',
//   permissionSet: '/path/to/TestPermissionSet.permissionset-meta.xml',
//   flexiPage: '/path/to/TestFlexiPage.flexipage-meta.xml'
// }
```

#### E2EUtils Object

Convenience object for accessing all utilities:

```typescript
import { E2EUtils } from '../utils/index.js';

await E2EUtils.Editor.openFileAndWaitForEditor(filePath, fileName);
await E2EUtils.Visualizer.launchVisualizerViaCommandPalette();
await E2EUtils.Webview.verifyWebviewContent();
```

## Writing Tests

### Basic Test Structure

```typescript
import { expect } from 'chai';
import {
  EditorUtils,
  WebviewUtils,
  VisualizerUtils,
  TestHelpers,
  getTestAssetPaths,
} from '../utils/index.js';

describe('My Visualizer Feature Tests', function () {
  // Increased timeout for E2E operations
  this.timeout(120000);

  // Get test asset paths
  const testAssets = getTestAssetPaths(__dirname);

  afterEach(async () => {
    // Cleanup after each test
    await TestHelpers.cleanupAfterTest();
  });

  it('should perform visualization workflow', async () => {
    // Test implementation
  });
});
```

### Complete Test Example

```typescript
it('should open file and launch visualizer via command palette', async () => {
  // 1. Open test file
  const testFilePath = testAssets.object;
  const testFileName = 'TestObject.object-meta.xml';

  await EditorUtils.openFileAndWaitForEditor(testFilePath, testFileName);

  // 2. Verify file is open
  const isOpen = await EditorUtils.isTabOpen(testFileName);
  expect(isOpen).to.equal(true, `File ${testFileName} should be open`);

  // 3. Launch visualizer
  await VisualizerUtils.launchVisualizerViaCommandPalette();

  // 4. Verify visualization tab appears
  await WebviewUtils.waitForVisualizationTab();
  const openTabs = await EditorUtils.getOpenEditorTabs();
  expect(openTabs).to.include('Visualization');

  // 5. Verify webview content loads
  await WebviewUtils.verifyWebviewContent();
  await WebviewUtils.waitForVisualizationElements();

  // 6. Test interaction
  await VisualizerUtils.clickFirstVisualizationElement();
  await VisualizerUtils.waitForDetailsPanel();

  console.log('✅ Test completed successfully');
});
```

### Using Helper Methods

```typescript
it('should complete interaction workflow using helpers', async () => {
  // Use pre-configured helper for common workflow
  await TestHelpers.completeInteractionTest(testAssets.object, 'TestObject.object-meta.xml');

  // Verify final state
  const info = await VisualizerUtils.getVisualizationInfo();
  expect(info.hasVisualizationContent).to.equal(true);
  expect(info.hasClickableElements).to.equal(true);
});
```

## Running Tests

### Available npm Scripts

```bash
# Run all E2E tests
npm run vs:e2e

# Clean up generated files
npm run vs:clean

# Set up VS Code platform (first time only)
npm run vs:platform setup

# Sync plugins during development
npm run vs:sync

# Development workflow with auto-sync
npm run vs:dev
```

### Test Execution Process

1. **Build plugins**: `npm run build`
2. **Sync plugins**: Copies plugins to VS Code extension
3. **Setup E2E tools**: Downloads VS Code and ChromeDriver
4. **Compile tests**: TypeScript → JavaScript
5. **Run tests**: Execute with Selenium WebDriver

### Test Output

- **Console logs**: Real-time test progress and debugging
- **Screenshots**: Failure screenshots in `platforms/user-dir/test-resources/screenshots/`
- **Test results**: Pass/fail status with detailed error messages

## Test Structure

### File Organization

```
platforms/e2e/vscode/specs/
├── object-viz-test.e2e.ts     # Object metadata tests
├── flow-viz-test.e2e.ts       # Flow metadata tests (future)
└── common-test.e2e.ts         # Shared functionality tests
```

### Naming Conventions

- Test files: `*.e2e.ts`
- Test suites: `describe('Feature Name E2E Tests', ...)`
- Test cases: `it('should perform specific action', ...)`

### Test Data

Test metadata files are located in the platform-independent directory:

```
platforms/e2e/test-data/sfdc-proj/force-app/main/default/
├── objects/TestObject.object-meta.xml
├── flows/TestFlow.flow-meta.xml
├── permissionsets/TestPermissionSet.permissionset-meta.xml
└── flexipages/TestFlexiPage.flexipage-meta.xml
```

**Note**: Test data is shared across all platforms (VS Code, web, Slack) and located outside platform-specific directories to enable reuse.

## Best Practices

### 1. Use Appropriate Timeouts

```typescript
// Use specific timeouts for different operations
await EditorUtils.openFileAndWaitForEditor(filePath, fileName, 30000); // File operations need longer timeout
await WebviewUtils.waitForVisualizationElements(10000); // Content loading
await WaitUtils.waitForElementClickable('.button', 5000); // UI interactions
```

### 2. Handle Cleanup Properly

```typescript
afterEach(async () => {
  // Always cleanup after each test
  await TestHelpers.cleanupAfterTest();
});
```

### 3. Use Descriptive Test Names

```typescript
// Good
it('should open object metadata file and display entity relationship diagram');

// Bad
it('should work');
```

### 4. Verify State at Each Step

```typescript
// Verify each operation succeeds before proceeding
await EditorUtils.openFileAndWaitForEditor(filePath, fileName);
const isOpen = await EditorUtils.isTabOpen(fileName);
expect(isOpen).to.equal(true, 'File should be open before launching visualizer');
```

### 5. Use Helper Methods for Common Workflows

```typescript
// Use helpers for repetitive operations
await TestHelpers.openFileAndLaunchVisualizer(filePath, fileName);

// Instead of repeating the same steps in every test
```

### 6. Test Different Launch Methods

```typescript
// Test both command palette and button approaches
it('should launch via command palette', async () => {
  await VisualizerUtils.launchVisualizerViaCommandPalette();
});

it('should launch via editor button', async () => {
  await VisualizerUtils.launchVisualizerViaEditorButton();
});
```

## Troubleshooting

### Common Issues

#### 1. Chrome/ChromeDriver Problems

```bash
# Error: Chrome instance exited
# Solution: Set Chrome path explicitly
export CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
npm run vs:e2e
```

#### 2. Element Not Found Errors

```typescript
// Use proper wait conditions
await WaitUtils.waitForElementVisible('.my-element');
// Instead of immediate element access
```

#### 3. Webview Frame Issues

```typescript
// Always use webview frame wrapper
await WebviewUtils.withWebviewFrame(async () => {
  // Your webview operations here
});
```

#### 4. Timing Issues

```typescript
// Add appropriate waits between operations
await VisualizerUtils.launchVisualizerViaCommandPalette();
await WebviewUtils.waitForVisualizationTab(); // Wait for tab
await WebviewUtils.verifyWebviewContent(); // Wait for content
```

### Debugging Tips

1. **Check console output**: Look for error messages and operation logs
2. **Review screenshots**: Check failure screenshots in test-resources/screenshots/
3. **Add console.log statements**: Debug intermediate states
4. **Use longer timeouts**: Increase timeouts if operations are slow
5. **Verify file paths**: Ensure test data files exist and paths are correct

### Environment Setup

#### Node.js Version

- **Recommended**: Node.js 22.x (latest supported by ExTester)
- **Minimum**: Node.js 18.x
- **Warning**: Node.js 24.x works but shows compatibility warnings

#### VS Code Extension

- Extension must be installed before running tests
- Use `npm run vs:platform setup` to ensure proper installation
- Extension ID: `salesforce.salesforce-metadata-visualizer-vscode-1.0.0`

## Advanced Usage

### Custom Wait Conditions

```typescript
// Wait for specific application state
await WaitUtils.waitForCondition(
  async () => {
    const info = await VisualizerUtils.getVisualizationInfo();
    return info.elementCount > 0 && info.hasClickableElements;
  },
  15000,
  'Visualization should be fully loaded with clickable elements'
);
```

### Webview DOM Inspection

```typescript
// Execute custom JavaScript in webview
const elementCount = await WebviewUtils.withWebviewFrame(async () => {
  const driver = VSBrowser.instance.driver;
  return await driver.executeScript('return document.querySelectorAll(".entity").length;');
});
```

### Error Handling

```typescript
try {
  await VisualizerUtils.launchVisualizerViaEditorButton();
} catch (error) {
  console.log('Editor button failed, trying command palette');
  await VisualizerUtils.launchVisualizerViaCommandPalette();
}
```

This guide provides everything needed to write, run, and debug E2E tests for the Salesforce Metadata Visualizer VS Code platform. Follow the patterns and best practices outlined here for reliable and maintainable tests.
