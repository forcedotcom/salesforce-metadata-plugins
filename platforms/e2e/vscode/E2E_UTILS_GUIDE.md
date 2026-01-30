# E2E Testing Utilities Developer Guide - VS Code Platform

**Version:** 2.0.0 \u2022 **Platform:** VS Code \u2022 **Framework:** Clean, Content-Agnostic Utilities

This comprehensive guide covers the clean framework-level E2E testing utilities for the Salesforce Metadata Plugins VS Code platform, designed with zero content assumptions and maximum reusability.

---

## 📚 Table of Contents

- [Quick Start](#quick-start)
- [Architecture Philosophy](#architecture-philosophy)
- [Core Utilities](#core-utilities)
- [Usage Examples](#usage-examples)
- [Best Practices](#best-practices)
- [Advanced Patterns](#advanced-patterns)
- [Troubleshooting](#troubleshooting)

---

## 🚀 Quick Start

### Installation & Setup

The E2E utilities are available in the VS Code platform directory at `platforms/e2e/vscode/utils/`. No additional installation required.

### Basic Usage

```typescript
// Import clean framework utilities
import {
  EditorUtils,
  WebviewUtils,
  CommandUtils,
  WaitUtils,
  getTestAssetPaths,
  cleanupAfterTest,
} from '../utils';

describe('My Plugin E2E Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  afterEach(async () => {
    await cleanupAfterTest();
  });

  it('should open file and launch visualizer', async () => {
    // Open file (framework level - file names required)
    await EditorUtils.openFileAndWaitForEditor(testAssets.object, 'TestObject.object-meta.xml');

    // Execute command (command names required)
    await CommandUtils.executeCommandAndWaitForTab('MyApp: Show Visualization', 'Visualization');

    // Verify content (selectors required)
    await WebviewUtils.verifyWebviewContent('.my-app-root');
  });
});
```

---

## 🏗️ Architecture Philosophy

### Clean Framework Design

The utilities follow a **clean, framework-level approach**:

\u2705 **Framework-Level Only**: Stop at VS Code UI and webview iframe document
\u2705 **Zero Content Assumptions**: No hardcoded selectors, commands, or names
\u2705 **Parameter-Driven**: All content-specific values must be provided by tests
\u2705 **Clean Separation**: Framework utilities vs. application test logic

### Directory Structure

```
platforms/e2e/vscode/
├── utils/                    # Clean framework utilities
│   ├── index.ts              # Main exports and helper functions
│   ├── constants.ts          # Framework constants only
│   ├── editor-utils.ts       # VS Code editor operations
│   ├── webview-utils.ts      # VS Code webview interactions
│   ├── command-utils.ts      # Command execution
│   └── wait-utils.ts         # Wait patterns and retry logic
├── specs/                    # Test specification files
└── test-data/               # Platform-agnostic test assets (shared)
```

### Design Principles

1. **🎯 Content-Agnostic**: Make zero assumptions about webview content or React apps
2. **🔧 Parameter-Required**: All selectors, command names, and tab names must be provided
3. **🛡️ Robust Error Handling**: Clear error messages when parameters are missing
4. **📖 Explicit Documentation**: Every method requires explicit parameters
5. **🔄 Clean Abstractions**: Framework utilities handle only VS Code concerns
6. **⚡ Performance Optimized**: Efficient wait strategies and minimal overhead

---

## 🛠️ Core Utilities

### EditorUtils - VS Code Editor Operations

Handles VS Code editor operations, tab management, and editor actions.

```typescript
// File operations (file names required)
await EditorUtils.openFileAndWaitForEditor('/path/to/file.xml', 'file.xml');
await EditorUtils.openFileViaQuickOpen('TestObject.object-meta.xml');

// Tab management (tab names required)
const isOpen = await EditorUtils.isTabOpen('MyFile.xml');
const tabs = await EditorUtils.getOpenEditorTabs();
await EditorUtils.waitForEditorTab('Visualization', 15000);
await EditorUtils.switchToTab('TestObject.object-meta.xml');
const activeTab = await EditorUtils.getActiveTab();

// Editor actions (action names required)
await EditorUtils.clickEditorTitleAction('Show Visualizer', 30000);

// Editor state
await EditorUtils.waitForEditorReady('TestFlow.flow-meta.xml');

// Cleanup
await EditorUtils.closeEditorTab('Visualization');
await EditorUtils.closeAllEditorsWithCleanup();
```

### WebviewUtils - VS Code Webview Interactions

Manages VS Code webview interactions and content verification.

```typescript
// Frame management (automatic cleanup)
const result = await WebviewUtils.withWebviewFrame(async () => {
  // All webview operations here - framework handles frame switching
  const driver = VSBrowser.instance.driver;
  return await driver.findElement({ css: '.my-selector' });
});

// Tab and content verification (names/selectors required)
await WebviewUtils.waitForWebviewTab('Visualization');
await WebviewUtils.verifyWebviewContent('.app-container');

// Element access (selectors required)
const body = await WebviewUtils.accessWebviewDocument();
const element = await WebviewUtils.findElementInWebview('.my-element');
const elements = await WebviewUtils.findElementsInWebview('.item');
const multipleElements = await WebviewUtils.waitForElements(['.btn', '.panel']);

// Interactions (selectors required)
await WebviewUtils.clickElementInWebview('.interactive-element');
const text = await WebviewUtils.getElementText('.title');
await WebviewUtils.scrollToElement('.target-element');

// State checking (selectors required)
const exists = await WebviewUtils.elementExists('.optional-element');
await WebviewUtils.waitForElementClass('.panel', 'open', 10000);

// Advanced operations
const screenshot = await WebviewUtils.takeWebviewScreenshot();
const result = await WebviewUtils.executeScript('return document.title;');
```

### CommandUtils - VS Code Command Execution

Provides VS Code command execution utilities.

```typescript
// Command execution (command names required)
await CommandUtils.executeCommand('MyApp: Show Visualization');

// Execute and wait for result (both names required)
await CommandUtils.executeCommandAndWaitForTab(
  'MyApp: Show Visualization',
  'Visualization',
  10000, // command timeout
  15000 // tab timeout
);
```

### WaitUtils - Wait Patterns and Retry Logic

Common wait and retry patterns for E2E tests.

```typescript
// Generic waiting with custom conditions
const element = await WaitUtils.waitWithRetry(
  async () => driver.findElement({ css: '.my-element' }),
  10000,
  'Element not found'
);

// Boolean condition waiting
await WaitUtils.waitForCondition(
  async () => await element.isDisplayed(),
  5000,
  'Element not visible'
);

// Element-specific waiting
const visibleElement = await WaitUtils.waitForElementVisible('.selector');
const clickableElement = await WaitUtils.waitForElementClickable('.button');
const elements = await WaitUtils.waitForElements(['.item1', '.item2']);

// Disappearance waiting
await WaitUtils.waitForElementToDisappear('.loading-spinner');

// Retry with backoff
const result = await WaitUtils.retryWithBackoff(
  async () => await someFlakeyOperation(),
  3, // max retries
  1000 // initial delay
);

// Utility functions
await WaitUtils.dismissDialogs(3, 200);
await WaitUtils.sleep(2000);
```

### Helper Functions

```typescript
// Test asset path management (platform-agnostic)
const testAssets = getTestAssetPaths(__dirname);
// Returns: {
//   flow: string,           // TestFlow.flow-meta.xml
//   object: string,         // TestObject.object-meta.xml
//   permissionSet: string,  // TestPermissionSet.permissionset-meta.xml
//   flexiPage: string       // TestFlexiPage.flexipage-meta.xml
// }

// Framework-level cleanup
await cleanupAfterTest(); // Dismisses dialogs and closes editors
```

---

## 📖 Usage Examples

### Example 1: Basic File Opening and Visualization

```typescript
describe('Basic Visualization Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  it('should open object file and show visualization', async () => {
    // Framework level: Open file (names required)
    await EditorUtils.openFileAndWaitForEditor(testAssets.object, 'TestObject.object-meta.xml');

    // Framework level: Execute command (command name required)
    await CommandUtils.executeCommandAndWaitForTab(
      'Metadata Visualizer: Show Visualization',
      'Visualization'
    );

    // Framework level: Verify webview content (selector required)
    await WebviewUtils.verifyWebviewContent('.metadata-visualizer-app');

    // Application level: Check for specific elements (selectors required)
    const entities = await WebviewUtils.findElementsInWebview('.entity-node');
    expect(entities.length).to.be.greaterThan(0);
  });
});
```

### Example 2: Interactive Testing with Detailed Verification

```typescript
describe('Interactive Visualization Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  it('should click entity and open details panel', async () => {
    // Setup: Open file and launch visualizer
    await EditorUtils.openFileAndWaitForEditor(testAssets.flow, 'TestFlow.flow-meta.xml');

    await CommandUtils.executeCommand('Flow Visualizer: Show Diagram');
    await WebviewUtils.waitForWebviewTab('Flow Visualization');

    // Verify content loaded (selector required)
    await WebviewUtils.verifyWebviewContent('.flow-diagram-container');

    // Test interaction (selectors required)
    await WebviewUtils.clickElementInWebview('.flow-element:first-child');

    // Verify response (selectors required)
    await WebviewUtils.waitForElementClass('.details-panel', 'open');

    const panelTitle = await WebviewUtils.getElementText('.panel-header .title');
    expect(panelTitle).to.not.be.empty;
  });
});
```

### Example 3: Multi-Platform Test Pattern

```typescript
describe('Cross-Metadata Type Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  const testCases = [
    {
      file: testAssets.object,
      name: 'TestObject.object-meta.xml',
      command: 'Object Visualizer: Show ERD',
      tabName: 'Object ERD',
      contentSelector: '.erd-container',
      elementSelector: '.entity-box',
    },
    {
      file: testAssets.flow,
      name: 'TestFlow.flow-meta.xml',
      command: 'Flow Visualizer: Show Diagram',
      tabName: 'Flow Diagram',
      contentSelector: '.flow-container',
      elementSelector: '.flow-node',
    },
  ];

  testCases.forEach(({ file, name, command, tabName, contentSelector, elementSelector }) => {
    it(`should visualize ${name}`, async () => {
      // Framework operations (parameters required)
      await EditorUtils.openFileAndWaitForEditor(file, name);
      await CommandUtils.executeCommandAndWaitForTab(command, tabName);
      await WebviewUtils.verifyWebviewContent(contentSelector);

      // Application verification (selectors required)
      const elements = await WebviewUtils.findElementsInWebview(elementSelector);
      expect(elements.length).to.be.greaterThan(0);
    });
  });
});
```

### Example 4: Advanced Webview Operations

```typescript
describe('Advanced Webview Tests', () => {
  it('should handle complex webview interactions', async () => {
    // Setup visualization
    await EditorUtils.openFileAndWaitForEditor(
      testAssets.permissionSet,
      'TestPS.permissionset-meta.xml'
    );
    await CommandUtils.executeCommand('Permission Set Visualizer: Show Matrix');

    // Complex webview operations
    const interactionResult = await WebviewUtils.withWebviewFrame(async () => {
      const driver = VSBrowser.instance.driver;

      // Find all permission rows
      const rows = await driver.findElements({ css: '.permission-row' });

      // Click each row and collect data
      const results = [];
      for (const row of rows) {
        await row.click();
        await driver.wait(async () => {
          const details = await driver.findElements({ css: '.row-details.expanded' });
          return details.length > 0;
        }, 5000);

        const detailText = await driver.findElement({ css: '.row-details .content' });
        results.push(await detailText.getText());
      }

      return results;
    });

    expect(interactionResult.length).to.be.greaterThan(0);
  });
});
```

---

## 📋 Best Practices

### 1. Always Provide Required Parameters

```typescript
// ✅ Good: Framework-level with explicit parameters
await EditorUtils.openFileAndWaitForEditor('/path/to/file.xml', 'MyFile.xml');
await WebviewUtils.verifyWebviewContent('.my-app-root');
await CommandUtils.executeCommand('My Plugin: Show Visualization');

// ❌ Avoid: The utilities cannot assume content specifics
// await EditorUtils.openFile(); // Missing required parameters
```

### 2. Use Proper Webview Frame Management

```typescript
// ✅ Good: Use withWebviewFrame for all webview operations
const result = await WebviewUtils.withWebviewFrame(async () => {
  // All webview operations here - automatic frame management
  return await driver.findElement({ css: '.content' });
});

// ❌ Avoid: Manual frame management (error-prone)
const webview = new WebView();
await webview.switchToFrame();
// ... operations ...
// Missing switchBack() can cause issues
```

### 3. Handle Framework Errors Appropriately

```typescript
// ✅ Good: Handle framework-level errors
try {
  await WebviewUtils.clickElementInWebview('.optional-button');
} catch (error) {
  if (error.message.includes('Selector must be provided')) {
    throw new Error('Test configuration error: Missing selector');
  }
  // Handle other errors appropriately
}
```

### 4. Use Appropriate Timeouts for Different Operations

**Global Test Timeout:**
All E2E tests have a default 60-second timeout configured in `.mocharc.json`. This is automatically applied by the test runner. Most tests don't need any timeout configuration.

**Per-Test Timeout Overrides:**

```typescript
import { withTimeout } from '../utils';

it('slow operation', async function () {
  withTimeout(this).long(); // 120 seconds for this test
  // ... test implementation
});
```

**Operation-Level Timeouts:**

```typescript
// ✅ Good: Different timeouts for different VS Code operations
await EditorUtils.openFileAndWaitForEditor(filePath, 30000); // File operations
await WebviewUtils.verifyWebviewContent('.app', 10000); // Content loading
await WaitUtils.waitForElementClickable('.btn', 5000); // UI interactions
```

### 5. Always Clean Up After Tests

```typescript
afterEach(async () => {
  // Framework-level cleanup is essential
  await cleanupAfterTest();
});
```

---

## 🔧 Advanced Patterns

### Custom Framework Extensions

```typescript
// Extend framework utilities for your specific needs
class MyPluginTestUtils {
  static async openAndVerifyMyPlugin(filePath: string, fileName: string): Promise<void> {
    await EditorUtils.openFileAndWaitForEditor(filePath, fileName);

    await CommandUtils.executeCommandAndWaitForTab(
      'My Plugin: Show Visualization',
      'My Visualization'
    );

    await WebviewUtils.verifyWebviewContent('.my-plugin-root');
  }

  static async interactWithMyPluginElements(selector: string): Promise<number> {
    return WebviewUtils.withWebviewFrame(async () => {
      const elements = await WebviewUtils.findElementsInWebview(selector);

      for (const element of elements) {
        await element.click();
        await WaitUtils.sleep(100); // Brief pause between clicks
      }

      return elements.length;
    });
  }
}
```

### Complex Wait Conditions

```typescript
// Wait for application-specific complex states
async function waitForVisualizationReady(
  containerSelector: string,
  elementSelector: string,
  minElements: number = 1
): Promise<void> {
  await WaitUtils.waitForCondition(
    async () => {
      const hasContainer = await WebviewUtils.elementExists(containerSelector);
      if (!hasContainer) return false;

      const elements = await WebviewUtils.findElementsInWebview(elementSelector);
      return elements.length >= minElements;
    },
    15000,
    `Visualization not ready: container=${containerSelector}, elements=${elementSelector}`
  );
}
```

### Error Recovery Patterns

```typescript
// Implement robust error recovery
async function robustVisualizationLaunch(
  command: string,
  tabName: string,
  contentSelector: string,
  retries: number = 3
): Promise<void> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      await CommandUtils.executeCommandAndWaitForTab(command, tabName);
      await WebviewUtils.verifyWebviewContent(contentSelector);
      return; // Success
    } catch (error) {
      lastError = error as Error;

      if (attempt < retries - 1) {
        console.log(`Visualization launch attempt ${attempt + 1} failed, retrying...`);

        // Cleanup before retry
        await cleanupAfterTest();
        await WaitUtils.sleep(2000);
      }
    }
  }

  throw new Error(`Visualization launch failed after ${retries} attempts: ${lastError?.message}`);
}
```

---

## 🔍 Troubleshooting

### Common Framework Issues

#### 1. Missing Required Parameters

```typescript
// ❌ Problem: Framework utilities require explicit parameters
await WebviewUtils.verifyWebviewContent(); // Error: contentSelector required

// ✅ Solution: Always provide required parameters
await WebviewUtils.verifyWebviewContent('.my-app-root');
```

#### 2. Webview Frame Management

```typescript
// ❌ Problem: Manual frame management
const webview = new WebView();
await webview.switchToFrame();
// ... operations ...
// Missing switchBack() causes issues

// ✅ Solution: Use framework's withWebviewFrame
await WebviewUtils.withWebviewFrame(async () => {
  // Framework handles frame switching automatically
});
```

#### 3. Incorrect Test Asset Paths

```typescript
// ❌ Problem: Hardcoded paths won't work across environments
const filePath = '/hardcoded/path/TestObject.object-meta.xml';

// ✅ Solution: Use framework's path helper
const testAssets = getTestAssetPaths(__dirname);
const filePath = testAssets.object;
```

#### 4. Timing Issues

```typescript
// ❌ Problem: Not waiting for operations to complete
await CommandUtils.executeCommand('Show Visualization');
await WebviewUtils.verifyWebviewContent('.app'); // May fail - tab not ready

// ✅ Solution: Use proper sequencing
await CommandUtils.executeCommandAndWaitForTab('Show Visualization', 'Visualization');
await WebviewUtils.verifyWebviewContent('.app');
```

### Debug Helpers

```typescript
// Take screenshot for visual debugging
const screenshot = await WebviewUtils.takeWebviewScreenshot();
console.log('Screenshot captured:', screenshot.length, 'bytes');

// Check editor state
const tabs = await EditorUtils.getOpenEditorTabs();
console.log('Open tabs:', tabs);

const activeTab = await EditorUtils.getActiveTab();
console.log('Active tab:', activeTab);
```

### Performance Tips

1. **Batch webview operations** - Use `withWebviewFrame()` for multiple operations
2. **Use appropriate timeouts** - Match timeouts to operation complexity
3. **Minimize frame switching** - Group webview operations together
4. **Clean up properly** - Always use `cleanupAfterTest()` to prevent interference

---

## 🌐 Framework Capabilities Summary

| Capability         | EditorUtils | WebviewUtils | CommandUtils | WaitUtils |
| ------------------ | ----------- | ------------ | ------------ | --------- |
| File Operations    | ✅          | ❌           | ❌           | ❌        |
| Tab Management     | ✅          | ❌           | ❌           | ❌        |
| Webview Access     | ❌          | ✅           | ❌           | ❌        |
| Frame Management   | ❌          | ✅           | ❌           | ❌        |
| Command Execution  | ❌          | ❌           | ✅           | ❌        |
| Wait Patterns      | ❌          | ❌           | ❌           | ✅        |
| Element Finding    | ❌          | ✅           | ❌           | ✅        |
| Cleanup Operations | ✅          | ❌           | ❌           | ✅        |

---

## 🎯 Next Steps

1. **Start with framework utilities** - Use the clean, parameter-driven approach
2. **Build application-specific helpers** - Layer your test logic on top of framework utilities
3. **Follow best practices** - Always provide required parameters and clean up properly
4. **Extend as needed** - Create custom utilities that use the framework utilities as building blocks
5. **Contribute improvements** - Help improve the framework utilities for everyone

This framework provides the clean foundation needed for reliable, maintainable E2E tests while keeping content concerns separate from framework concerns.
