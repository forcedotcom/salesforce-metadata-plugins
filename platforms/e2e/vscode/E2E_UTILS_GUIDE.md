# E2E Testing Utilities Developer Guide - VS Code Platform

This comprehensive guide covers the shared E2E testing utilities for Salesforce Metadata Plugins VS Code platform, providing reusable components to streamline test development and reduce code duplication.

## 📚 Table of Contents

- [Quick Start](#quick-start)
- [Architecture Overview](#architecture-overview)
- [Core Utilities](#core-utilities)
- [Usage Examples](#usage-examples)
- [Best Practices](#best-practices)
- [Advanced Patterns](#advanced-patterns)
- [Migration Guide](#migration-guide)
- [Troubleshooting](#troubleshooting)

## 🚀 Quick Start

### Installation & Setup

The E2E utilities are available in the VS Code platform directory at `platforms/e2e/vscode/utils/`. No additional installation required.

### Basic Usage

```typescript
// Import utilities in your VS Code E2E test file
import {
  EditorUtils,
  WebviewUtils,
  VisualizerUtils,
  TestHelpers,
  getTestAssetPaths,
} from '../utils/index.js';

describe('My Plugin E2E Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  afterEach(async () => {
    await TestHelpers.cleanupAfterTest();
  });

  it('should open file and launch visualizer', async () => {
    // Open file
    await EditorUtils.openFileAndWaitForEditor(testAssets.object, 'TestObject.object-meta.xml');

    // Launch visualizer
    await VisualizerUtils.launchVisualizerViaCommandPalette();

    // Verify content
    await WebviewUtils.verifyWebviewContent();
  });
});
```

## 🏗️ Architecture Overview

### Platform-Specific Structure

```
platforms/e2e/vscode/
├── utils/                    # VS Code E2E utilities
│   ├── index.ts              # Main exports and convenience helpers
│   ├── constants.ts          # VS Code-specific timeouts and selectors
│   ├── wait-utils.ts         # Common wait patterns
│   ├── editor-utils.ts       # VS Code editor operations
│   ├── webview-utils.ts      # VS Code webview interactions
│   └── visualizer-utils.ts   # VS Code visualizer operations
├── specs/                    # VS Code E2E test files
├── test-data/               # Platform-agnostic test assets
└── E2E_UTILS_GUIDE.md       # This guide
```

### Design Principles

1. **🎯 Platform-Specific**: Optimized for VS Code extension testing
2. **🔧 Utility-First**: Each class focuses on a specific VS Code domain
3. **🛡️ Robust Error Handling**: Comprehensive timeout and retry logic
4. **📖 Clear Documentation**: Every method has examples and JSDoc
5. **🔄 Reusable Patterns**: Common workflows encapsulated as helpers
6. **⚡ Performance Optimized**: Efficient wait strategies and batched operations

## 🛠️ Core Utilities

### EditorUtils

Handles VS Code editor operations, tab management, and editor actions.

```typescript
// Open file and wait for VS Code editor
await EditorUtils.openFileAndWaitForEditor(filePath, fileName);

// Check if tab is open in VS Code
const isOpen = await EditorUtils.isTabOpen('MyFile.xml');

// Click VS Code editor action button
await EditorUtils.clickEditorTitleAction('Show Visualizer');

// Get all open tabs in VS Code
const tabs = await EditorUtils.getOpenEditorTabs();

// Close all editors with cleanup
await EditorUtils.closeAllEditorsWithCleanup();
```

### WebviewUtils

Manages VS Code webview interactions and content verification.

```typescript
// Wait for VS Code visualization tab
await WebviewUtils.waitForVisualizationTab();

// Verify VS Code webview content loaded
await WebviewUtils.verifyWebviewContent();

// Execute within VS Code webview frame
const result = await WebviewUtils.withWebviewFrame(async () => {
  const driver = VSBrowser.instance.driver;
  return await driver.findElement({ css: '.my-element' });
});

// Access VS Code webview body
const body = await WebviewUtils.accessWebviewBody();

// Find elements in VS Code webview
const buttons = await WebviewUtils.findElementsInWebview('.btn');
```

### VisualizerUtils

Provides VS Code visualizer-specific operations and commands.

```typescript
// Launch via VS Code command palette
await VisualizerUtils.launchVisualizerViaCommandPalette();

// Launch via VS Code editor button
await VisualizerUtils.launchVisualizerViaEditorButton();

// Complete launch and content verification
await VisualizerUtils.launchAndWaitForContent('commandPalette');

// Click first visualization element
await VisualizerUtils.clickFirstVisualizationElement();

// Wait for VS Code details panel to open
await VisualizerUtils.waitForDetailsPanel();

// Get visualization info
const info = await VisualizerUtils.getVisualizationInfo();
console.log('Element count:', info.elementCount);
```

### WaitUtils

Common wait patterns with robust retry logic for VS Code environments.

```typescript
// Generic wait with retry
const element = await WaitUtils.waitWithRetry(
  async () => driver.findElement({ css: '.my-element' }),
  10000,
  'Element not found'
);

// Wait for condition in VS Code
await WaitUtils.waitForCondition(
  async () => await element.isDisplayed(),
  5000,
  'Element not visible'
);

// Dismiss VS Code dialogs
await WaitUtils.dismissDialogs(3, 200);

// Wait for VS Code element to be clickable
const button = await WaitUtils.waitForElementClickable('.submit-btn');
```

## 📖 Usage Examples

### Example 1: Basic VS Code File Opening and Visualization

```typescript
describe('VS Code Basic Visualization Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  it('should open flow file and show visualization in VS Code', async () => {
    // Open flow file in VS Code
    await EditorUtils.openFileAndWaitForEditor(testAssets.flow, 'TestFlow.flow-meta.xml');

    // Launch visualizer in VS Code
    await VisualizerUtils.launchVisualizerViaCommandPalette();

    // Verify visualization loaded in VS Code webview
    await WebviewUtils.verifyWebviewContent();
    const elements = await WebviewUtils.waitForVisualizationElements();

    expect(elements.length).to.be.greaterThan(0);
  });
});
```

### Example 2: VS Code Interactive Testing with Panel Verification

```typescript
describe('VS Code Interactive Visualization Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  it('should click element and open details panel in VS Code', async () => {
    // Use complete VS Code workflow helper
    await TestHelpers.openFileAndLaunchVisualizer(
      testAssets.object,
      'TestObject.object-meta.xml',
      'editorButton'
    );

    // Interact with visualization in VS Code
    await VisualizerUtils.clickFirstVisualizationElement();

    // Verify VS Code panel opens
    await VisualizerUtils.waitForDetailsPanel();

    const panel = await WebviewUtils.accessFieldDetailsPanel();
    const classes = await panel.getAttribute('class');
    expect(classes).to.include('open');
  });
});
```

### Example 3: VS Code-Specific Editor Actions

```typescript
describe('VS Code Editor Action Tests', () => {
  it('should access VS Code editor actions', async () => {
    // Setup file in VS Code
    await EditorUtils.openFileAndWaitForEditor(
      testAssets.permissionSet,
      'TestPermissionSet.permissionset-meta.xml'
    );

    // Access VS Code-specific "Show Visualizer" button
    const button = await VisualizerUtils.accessShowVisualizerButton();
    await button.click();

    // Verify VS Code visualization tab opens
    await WebviewUtils.waitForVisualizationTab();

    const tabs = await EditorUtils.getOpenEditorTabs();
    expect(tabs).to.include('Visualization');
  });
});
```

### Example 4: VS Code Platform Path Helpers

```typescript
describe('VS Code Platform Path Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  const testCases = [
    { file: testAssets.flow, name: 'TestFlow.flow-meta.xml', type: 'Flow' },
    { file: testAssets.object, name: 'TestObject.object-meta.xml', type: 'Object' },
    { file: testAssets.flexiPage, name: 'TestFlexiPage.flexipage-meta.xml', type: 'FlexiPage' },
  ];

  testCases.forEach(({ file, name, type }) => {
    it(`should visualize ${type} metadata in VS Code`, async () => {
      await EditorUtils.openFileAndWaitForEditor(file, name);
      await VisualizerUtils.launchAndWaitForContent('commandPalette');

      const info = await VisualizerUtils.getVisualizationInfo();
      expect(info.hasVisualizationContent).to.equal(true);
      expect(info.elementCount).to.be.greaterThan(0);
    });
  });
});
```

## 📋 VS Code Best Practices

### 1. Always Use VS Code Cleanup

```typescript
afterEach(async () => {
  await TestHelpers.cleanupAfterTest();
});
```

### 2. Use VS Code Asset Path Helpers

```typescript
// Good ✅ - Uses VS Code platform paths
const testAssets = getTestAssetPaths(__dirname);
await EditorUtils.openFileAndWaitForEditor(testAssets.object, 'TestObject.object-meta.xml');

// Avoid ❌ - Hardcoded paths
const hardcodedPath = '/path/to/TestObject.object-meta.xml';
```

### 3. Prefer VS Code High-Level Utilities

```typescript
// Good ✅ - VS Code-optimized utility
await VisualizerUtils.launchVisualizerViaCommandPalette();

// Avoid ❌ - Manual VS Code implementation
await executeQuickPick('Visualization: Show Visualizer', Duration.seconds(10));
await driver.wait(...); // manual wait logic
```

### 4. Handle VS Code Webview Operations Properly

```typescript
// Good ✅ - Proper VS Code webview handling
await WebviewUtils.withWebviewFrame(async () => {
  const element = await driver.findElement({ css: '.my-element' });
  return await element.click();
});

// Avoid ❌ - Manual VS Code webview handling
const webview = new WebView();
await webview.switchToFrame();
await element.click();
// Missing switchBack() - can cause VS Code issues
```

### 5. Use VS Code-Specific Selectors

```typescript
// VS Code constants are optimized for the platform
import { SELECTORS, TIMEOUTS } from '../utils/constants.js';

await WebviewUtils.waitForElementClass(
  SELECTORS.FIELD_DETAILS_PANEL,
  SELECTORS.SIDEBAR_OPEN_CLASS,
  TIMEOUTS.ELEMENT_APPEAR
);
```

## 🔧 VS Code Advanced Patterns

### VS Code Platform Extensions

```typescript
// Create VS Code-specific utilities
class VSCodeFlowTestUtils {
  static async verifyVSCodeFlowDecisionElements(): Promise<void> {
    return WebviewUtils.withWebviewFrame(async () => {
      const decisions = await WebviewUtils.findElementsInWebview('.flow-decision');
      expect(decisions.length).to.be.greaterThan(0, 'No decision elements found in VS Code');
    });
  }

  static async navigateToFlowElementInVSCode(elementId: string): Promise<void> {
    await WebviewUtils.clickElementInWebview(`[data-flow-id="${elementId}"]`);
  }
}
```

### VS Code Configuration Override

```typescript
import { TIMEOUTS } from '../utils/constants.js';

// Override timeouts for VS Code-specific scenarios
const vscodeTimeouts = {
  ...TIMEOUTS,
  WEBVIEW_LOAD: 30000, // Longer for VS Code webview loading
  CONTENT_LOAD: 20000,
};

await WebviewUtils.verifyWebviewContent(undefined, vscodeTimeouts.CONTENT_LOAD);
```

## 📦 Migration Guide - VS Code Platform

### From Manual VS Code Implementation

**Before:**

```typescript
// Old manual VS Code approach
await openFile(testFilePath);
const driver = VSBrowser.instance.driver;
await driver.wait(async () => {
  const workbench = getWorkbench();
  const editorView = workbench.getEditorView();
  const titles = await editorView.getOpenEditorTitles();
  return titles.includes(testFileName);
}, 30000);
```

**After:**

```typescript
// New VS Code utility approach
await EditorUtils.openFileAndWaitForEditor(testFilePath, testFileName);
```

### Updating VS Code Test Structure

**Before:**

```typescript
// Manual VS Code cleanup
afterEach(async () => {
  try {
    const driver = VSBrowser.instance.driver;
    for (let i = 0; i < 3; i++) {
      await driver.actions().sendKeys('\uE00C').perform();
      await pause(Duration.milliseconds(200));
    }
    const workbench = getWorkbench();
    const editorView = workbench.getEditorView();
    await editorView.closeAllEditors();
    await pause(Duration.seconds(2));
  } catch (error) {
    console.log('Cleanup warning:', error);
  }
});
```

**After:**

```typescript
// VS Code utility cleanup
afterEach(async () => {
  await TestHelpers.cleanupAfterTest();
});
```

## 🔍 VS Code Troubleshooting

### Common VS Code Issues

#### 1. VS Code Import Path Errors

```typescript
// ❌ Wrong - not relative to VS Code specs
import { EditorUtils } from '../../utils/index.js';

// ✅ Correct - relative to VS Code specs directory
import { EditorUtils } from '../utils/index.js';
```

#### 2. VS Code Webview Frame Issues

```typescript
// Always use withWebviewFrame for VS Code webview operations
const result = await WebviewUtils.withWebviewFrame(async () => {
  // Your VS Code webview operations here
  return await someOperation();
});

// Don't manually manage VS Code webview frames - it's error-prone
```

#### 3. VS Code Platform Asset Paths

```typescript
// Use the VS Code platform asset helper
const assets = getTestAssetPaths(__dirname);

// VS Code platform paths point to: platforms/e2e/test-data/sfdc-proj/...
console.log('VS Code Object path:', assets.object);
```

### VS Code Debug Helpers

```typescript
// Take VS Code webview screenshot
const screenshot = await WebviewUtils.takeWebviewScreenshot();
console.log('VS Code screenshot taken:', screenshot);

// Log VS Code editor state
const tabs = await EditorUtils.getOpenEditorTabs();
console.log('VS Code open tabs:', tabs);

const info = await VisualizerUtils.getVisualizationInfo();
console.log('VS Code visualization info:', info);
```

### VS Code Performance Tips

1. **Use TestHelpers for VS Code workflows** - Optimized for VS Code performance
2. **Batch VS Code webview operations** - Minimize frame switching overhead
3. **Reuse VS Code editor sessions** - Don't reopen files unnecessarily
4. **VS Code cleanup is critical** - Always use cleanup utilities

## 📊 VS Code Utility Coverage Matrix

| Feature                    | EditorUtils | WebviewUtils | VisualizerUtils | WaitUtils | TestHelpers |
| -------------------------- | ----------- | ------------ | --------------- | --------- | ----------- |
| VS Code File Opening       | ✅          | ❌           | ❌              | ❌        | ✅          |
| VS Code Tab Management     | ✅          | ❌           | ❌              | ❌        | ❌          |
| VS Code Webview Access     | ❌          | ✅           | ❌              | ❌        | ❌          |
| VS Code Frame Switching    | ❌          | ✅           | ❌              | ❌        | ❌          |
| VS Code Visualizer Launch  | ❌          | ❌           | ✅              | ❌        | ✅          |
| VS Code Element Clicking   | ❌          | ✅           | ✅              | ❌        | ❌          |
| VS Code Wait Patterns      | ❌          | ❌           | ❌              | ✅        | ❌          |
| VS Code Cleanup            | ✅          | ❌           | ❌              | ✅        | ✅          |
| VS Code Complete Workflows | ❌          | ❌           | ✅              | ❌        | ✅          |

## 🎯 Next Steps for VS Code Platform

1. **Start with TestHelpers** for common VS Code scenarios
2. **Use individual utilities** for specific VS Code operations
3. **Extend utilities** as needed for your plugin's VS Code requirements
4. **Contribute improvements** back to the shared VS Code utilities
5. **Follow VS Code best practices** for maintainable tests

## 🌐 Cross-Platform Notes

This is the **VS Code platform** implementation of the E2E utilities. Other platforms will have their own implementations:

- **Web Platform**: `platforms/e2e/web/utils/`
- **Slack Platform**: `platforms/e2e/slack/utils/`
- **CLI Platform**: `platforms/e2e/cli/utils/`

Each platform provides the same high-level API but with platform-specific implementations optimized for that environment.

## 📞 Support

For questions or issues with VS Code E2E utilities:

1. Check this VS Code guide first
2. Look at existing VS Code test examples in `platforms/e2e/vscode/specs/`
3. Review VS Code utility source code in `platforms/e2e/vscode/utils/`
4. Create an issue in the project repository

Happy VS Code testing! 🚀
