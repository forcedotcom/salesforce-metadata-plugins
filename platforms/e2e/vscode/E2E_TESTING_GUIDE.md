# E2E Testing Guide for VS Code Platform

## Salesforce Metadata Visualizer

**Version:** 2.0.0 \u2022 **Platform:** VS Code \u2022 **Framework:** Clean, Content-Agnostic Utilities

This guide provides comprehensive documentation for writing, running, and understanding E2E tests for the VS Code platform of the Salesforce Metadata Visualizer.

---

## Table of Contents

1. [Overview](#overview)
2. [Setup and Installation](#setup-and-installation)
3. [Framework Utilities](#framework-utilities)
4. [Writing Tests](#writing-tests)
5. [Running Tests](#running-tests)
6. [Test Structure](#test-structure)
7. [Best Practices](#best-practices)
8. [Troubleshooting](#troubleshooting)

---

## Overview

The E2E testing framework provides **clean, framework-level utilities** for testing metadata visualization features in VS Code. The utilities are designed to be **content-agnostic** and stop at the VS Code editor and webview iframe document level.

### Key Principles

\u2705 **Framework-Level Only**: Utilities handle VS Code UI and webview access
\u2705 **No Content Assumptions**: All selectors and names must be provided by tests
\u2705 **Clean Separation**: Framework utilities vs. application-specific test logic
\u2705 **Parameter-Driven**: Required parameters ensure explicit test requirements

### Architecture

```
platforms/e2e/
├── test-data/              # Platform-agnostic test metadata (shared)
│   └── sfdc-proj/
│       └── force-app/main/default/
│           ├── objects/     # Object metadata files
│           ├── flows/       # Flow metadata files
│           ├── permissionsets/  # Permission Set files
│           └── flexipages/  # FlexiPage files
└── vscode/                 # VS Code platform implementation
    ├── utils/              # Clean framework utilities
    │   ├── index.ts        # Main exports and helpers
    │   ├── editor-utils.ts # VS Code editor operations
    │   ├── webview-utils.ts# VS Code webview interactions
    │   ├── command-utils.ts# Command execution
    │   ├── wait-utils.ts   # Wait patterns and retry logic
    │   └── constants.ts    # Framework constants only
    ├── specs/              # Test specifications (.e2e.ts)
    └── specs-compiled/     # Compiled JavaScript (auto-generated)
```

---

## Setup and Installation

### Prerequisites

- Node.js >= 18.0.0 (22.x recommended for ExTester compatibility)
- VS Code Extension installed
- Chrome browser for Selenium WebDriver

### Quick Start

```bash
# 1. Build the plugins
npm run build

# 2. Run complete E2E workflow
npm run vs:e2e
```

### Development Setup

```bash
# Debug mode with Node.js debugger
npm run vs:e2e:debug

# Debug with breakpoint on start
npm run vs:e2e:debug-break

# Clean up artifacts and start fresh
npm run vs:clean && npm run vs:e2e
```

---

## Framework Utilities

### EditorUtils - VS Code Editor Operations

```typescript
import { EditorUtils } from '../utils';

// File operations (names required)
await EditorUtils.openFileAndWaitForEditor(filePath, 'TestObject.object-meta.xml');
await EditorUtils.openFileViaQuickOpen('TestFlow.flow-meta.xml');

// Tab management (tab names required)
const isOpen = await EditorUtils.isTabOpen('Visualization');
const tabs = await EditorUtils.getOpenEditorTabs();
await EditorUtils.waitForEditorTab('My Custom Tab', 15000);
await EditorUtils.switchToTab('TestObject.object-meta.xml');

// Editor actions (action names required)
await EditorUtils.clickEditorTitleAction('Show Visualizer', 30000);

// Cleanup
await EditorUtils.closeAllEditorsWithCleanup();
```

### WebviewUtils - VS Code Webview Interactions

```typescript
import { WebviewUtils } from '../utils';

// Frame management (automatic cleanup)
const result = await WebviewUtils.withWebviewFrame(async () => {
  // Your webview operations here
  const driver = VSBrowser.instance.driver;
  return await driver.findElement({ css: '.my-app-root' });
});

// Content verification (selectors required)
await WebviewUtils.waitForWebviewTab('Visualization');
await WebviewUtils.verifyWebviewContent('.app-container');

// Element operations (selectors required)
const element = await WebviewUtils.findElementInWebview('.entity-node');
const elements = await WebviewUtils.findElementsInWebview('.field-item');
await WebviewUtils.clickElementInWebview('.interactive-button');

// State checking (parameters required)
const exists = await WebviewUtils.elementExists('.details-panel');
await WebviewUtils.waitForElementClass('.sidebar', 'open', 10000);

// Advanced operations
const screenshot = await WebviewUtils.takeWebviewScreenshot();
const text = await WebviewUtils.getElementText('.title');
```

### CommandUtils - VS Code Command Execution

```typescript
import { CommandUtils } from '../utils';

// Execute commands (command names required)
await CommandUtils.executeCommand('MyApp: Show Visualization');

// Execute and wait for result (both names required)
await CommandUtils.executeCommandAndWaitForTab('MyApp: Show Visualization', 'Visualization');
```

### WaitUtils - Wait Patterns and Retry Logic

```typescript
import { WaitUtils } from '../utils';

// Generic waiting
const element = await WaitUtils.waitForElementVisible('.my-element');
const button = await WaitUtils.waitForElementClickable('.submit-btn');

// Condition waiting
await WaitUtils.waitForCondition(async () => await someCondition(), 10000, 'Custom error message');

// Utility functions
await WaitUtils.dismissDialogs(3);
await WaitUtils.sleep(2000);
```

### Helper Functions

```typescript
import { getTestAssetPaths, cleanupAfterTest } from '../utils';

// Get test asset paths (platform-agnostic)
const testAssets = getTestAssetPaths(__dirname);
// Returns: { flow: string, object: string, permissionSet: string, flexiPage: string }

// Cleanup (use in afterEach)
await cleanupAfterTest();
```

---

## Writing Tests

### Basic Test Structure

```typescript
import { expect } from 'chai';
import {
  EditorUtils,
  WebviewUtils,
  CommandUtils,
  getTestAssetPath,
  cleanupAfterTest,
  withTimeout,
  TEST_TIMEOUTS,
} from '../utils';

describe('My Plugin E2E Tests', function () {
  // Default timeout (60s) is set in .mocharc.json
  // Override only if needed: withTimeout(this).long(); // 120s

  const testFilePath = getTestAssetPath('objects', 'TestObject.object-meta.xml');

  afterEach(async () => {
    await cleanupAfterTest();
  });

  it('should perform visualization workflow', async () => {
    // Test implementation
  });

  it('slow operation requiring more time', async function () {
    // Override timeout for this specific test
    withTimeout(this).long(); // 120 seconds
    // Test implementation
  });
});
```

### Complete Test Example

```typescript
it('should open file and launch visualizer', async () => {
  // 1. Open test file (framework level - no assumptions)
  await EditorUtils.openFileAndWaitForEditor(testAssets.object, 'TestObject.object-meta.xml');

  // 2. Verify file is open (tab name provided)
  const isOpen = await EditorUtils.isTabOpen('TestObject.object-meta.xml');
  expect(isOpen).to.equal(true);

  // 3. Execute command (command name provided by test)
  await CommandUtils.executeCommandAndWaitForTab(
    'Metadata Visualizer: Show Visualization',
    'Visualization'
  );

  // 4. Verify webview content (selector provided by test)
  await WebviewUtils.verifyWebviewContent('.metadata-visualizer-app');

  // 5. Test interactions (selectors provided by test)
  const elements = await WebviewUtils.findElementsInWebview('.entity-node');
  expect(elements.length).to.be.greaterThan(0);

  await WebviewUtils.clickElementInWebview('.entity-node:first-child');
  await WebviewUtils.waitForElementClass('.details-panel', 'open');
});
```

### Testing Different Metadata Types

```typescript
describe('Multi-Type Visualization Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  const testCases = [
    {
      file: testAssets.flow,
      name: 'TestFlow.flow-meta.xml',
      expectedElements: '.flow-element',
    },
    {
      file: testAssets.object,
      name: 'TestObject.object-meta.xml',
      expectedElements: '.field-node',
    },
    {
      file: testAssets.permissionSet,
      name: 'TestPermissionSet.permissionset-meta.xml',
      expectedElements: '.permission-item',
    },
  ];

  testCases.forEach(({ file, name, expectedElements }) => {
    it(`should visualize ${name}`, async () => {
      await EditorUtils.openFileAndWaitForEditor(file, name);

      await CommandUtils.executeCommandAndWaitForTab(
        'Metadata Visualizer: Show Visualization',
        'Visualization'
      );

      await WebviewUtils.verifyWebviewContent('.metadata-visualizer-app');

      const elements = await WebviewUtils.findElementsInWebview(expectedElements);
      expect(elements.length).to.be.greaterThan(0);
    });
  });
});
```

---

## Running Tests

### Available Commands

```bash
# Complete E2E workflow (build, sync, compile, run)
npm run vs:e2e

# Compile E2E test specs only (useful for development)
npm run vs:e2e:compile

# Debug mode with Node.js debugger
npm run vs:e2e:debug

# Debug with breakpoint on start
npm run vs:e2e:debug-break

# Clean up generated artifacts
npm run vs:clean
```

### Quick Development Workflow

When actively developing tests, you can use the compile-only command for faster iteration:

```bash
# 1. Full setup (first time only)
npm run vs:e2e

# 2. Make changes to test files in platforms/e2e/vscode/specs/*.e2e.ts

# 3. Recompile tests only (much faster - skips build, sync, setup)
npm run vs:e2e:compile

# 4. Run tests again (will use newly compiled specs)
npm run vs:e2e
```

**When to use `vs:e2e:compile`:**

- ✅ You're actively developing/debugging test files
- ✅ You only changed test code (`.e2e.ts` files)
- ✅ You want faster feedback during test development
- ✅ Plugins and extension are already built and synced

**When to use full `vs:e2e`:**

- ✅ First time running tests
- ✅ After changing plugin code
- ✅ After pulling latest changes
- ✅ For CI/CD pipelines

### Test Execution Process

1. **Build plugins**: Compiles plugin TypeScript and React components
2. **Setup E2E environment**: Configures VS Code and test tools
3. **Compile tests**: TypeScript test files → JavaScript
4. **Run tests**: Execute with Selenium WebDriver in VS Code
5. **Generate reports**: Test results and failure screenshots

### Test Output

- **Console logs**: Real-time test progress and debugging info
- **Screenshots**: Failure screenshots in `platforms/user-dir/test-resources/screenshots/`
- **Test results**: Detailed pass/fail status with error messages

---

## Test Structure

### File Organization

```
platforms/e2e/vscode/specs/
├── *.e2e.ts                   # Test specification files
└── specs-compiled/            # Auto-generated JavaScript files
```

### Naming Conventions

- **Test files**: `*.e2e.ts`
- **Test suites**: `describe('Feature Name E2E Tests', ...)`
- **Test cases**: `it('should perform specific action', ...)`

### Test Data

Platform-agnostic test metadata files:

```
platforms/e2e/test-data/sfdc-proj/force-app/main/default/
├── objects/TestObject.object-meta.xml          # Object with fields, relationships
├── flows/TestFlow.flow-meta.xml                # Flow with decisions, assignments
├── permissionsets/TestPermissionSet.permissionset-meta.xml  # Permission set
└── flexipages/TestFlexiPage.flexipage-meta.xml # FlexiPage layout
```

---

## Timeout Configuration

### Overview

E2E tests have a default timeout of **60 seconds** configured in `.mocharc.json`. This is sufficient for most E2E operations. Tests can override this timeout when needed using the timeout utilities.

### Default Timeout Values

```typescript
import { TEST_TIMEOUTS } from '../utils';

TEST_TIMEOUTS.QUICK; // 15 seconds - quick operations
TEST_TIMEOUTS.STANDARD; // 30 seconds - standard operations
TEST_TIMEOUTS.EXTENDED; // 60 seconds - default for E2E tests
TEST_TIMEOUTS.LONG; // 120 seconds - slow operations
```

### Setting Timeouts

**Most tests don't need explicit timeout configuration** - they inherit the 60s default.

**For slow operations, override in individual tests:**

```typescript
import { withTimeout } from '../utils';

describe('My Tests', function () {
  // No timeout needed - uses default 60s

  it('standard test', async () => {
    // Inherits 60s timeout
  });

  it('slow operation', async function () {
    // Override for this test only
    withTimeout(this).long(); // 120 seconds
    // ... test implementation
  });

  it('custom timeout', async function () {
    // Use custom timeout value
    withTimeout(this).custom(90000); // 90 seconds
    // ... test implementation
  });
});
```

**For entire test suites:**

```typescript
describe('Slow Test Suite', function () {
  // Set timeout for all tests in this suite
  withTimeout(this).long(); // 120s for all tests

  it('test 1', async () => { ... });
  it('test 2', async () => { ... });
});
```

### Best Practices

✅ **Use default timeout** - 60s is sufficient for most E2E operations
✅ **Override only when needed** - Use `withTimeout()` for genuinely slow tests
✅ **Use constants** - Use `TEST_TIMEOUTS` instead of magic numbers
✅ **Document why** - Add comments explaining why custom timeouts are needed

❌ **Avoid hardcoded values** - Don't use `this.timeout(120000)` directly
❌ **Don't set unnecessarily high** - Only increase when tests actually need it

---

## Best Practices

### 1. Framework-Level Testing

```typescript
// \u2705 Good: Framework-level with required parameters
await EditorUtils.openFileAndWaitForEditor(filePath, 'MyFile.xml');
await WebviewUtils.verifyWebviewContent('.my-app-root');
await CommandUtils.executeCommand('My Plugin: Show Visualization');

// \u274c Avoid: Making assumptions about content
// Utilities don't know about specific selectors or commands
```

### 2. Proper Error Handling

```typescript
// \u2705 Good: Handle potential failures
try {
  await WebviewUtils.clickElementInWebview('.primary-button');
} catch (error) {
  // Fallback strategy or detailed error reporting
  console.log('Primary button not found, trying alternative');
  await WebviewUtils.clickElementInWebview('.alternative-button');
}
```

### 3. Use Appropriate Timeouts

```typescript
// \u2705 Good: Different timeouts for different operations
await EditorUtils.openFileAndWaitForEditor(filePath, fileName, 30000); // File operations
await WebviewUtils.verifyWebviewContent('.app', 10000); // Content loading
await WaitUtils.waitForElementClickable('.btn', 5000); // UI interactions
```

### 4. Comprehensive Cleanup

```typescript
afterEach(async () => {
  // Always cleanup to prevent test interference
  await cleanupAfterTest();
});
```

### 5. Descriptive Test Names

```typescript
// \u2705 Good: Clear, specific test names
it('should open object metadata and display entity relationship diagram');
it('should click field node and show field details panel');

// \u274c Avoid: Vague test names
it('should work');
it('should test visualization');
```

---

## Troubleshooting

### Common Issues

#### 1. Element Not Found Errors

```typescript
// \u2705 Solution: Use proper wait conditions
await WaitUtils.waitForElementVisible('.my-element');
const element = await WebviewUtils.findElementInWebview('.my-element');

// \u274c Problem: Immediate access without waiting
const element = await WebviewUtils.findElementInWebview('.my-element'); // May fail
```

#### 2. Webview Frame Issues

```typescript
// \u2705 Solution: Always use withWebviewFrame for webview operations
const result = await WebviewUtils.withWebviewFrame(async () => {
  // All webview operations here
  return await driver.findElement({ css: '.content' });
});

// \u274c Problem: Manual frame management (error-prone)
```

#### 3. Timing Issues

```typescript
// \u2705 Solution: Strategic waits between operations
await CommandUtils.executeCommand('Show Visualization');
await WebviewUtils.waitForWebviewTab('Visualization'); // Wait for tab
await WebviewUtils.verifyWebviewContent('.app'); // Wait for content

// \u274c Problem: No waits between operations
```

#### 4. Chrome/ChromeDriver Problems

```bash
# \u2705 Solution: Set Chrome path explicitly if needed
export CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
npm run vs:e2e
```

### Debugging Tips

1. **Check console output** for detailed error messages
2. **Review failure screenshots** in `test-resources/screenshots/`
3. **Use debug mode** with breakpoints: `npm run vs:e2e:debug-break`
4. **Add logging** to understand test flow
5. **Verify file paths** using `getTestAssetPaths()`

### Environment Issues

#### Node.js Version Compatibility

- **Recommended**: Node.js 22.x (ExTester compatibility)
- **Minimum**: Node.js 18.x
- **Note**: Node.js 24.x works but may show warnings

#### VS Code Extension Requirements

- Extension must be installed and active
- Use platform scripts to ensure proper setup
- Extension ID: `salesforce.salesforce-metadata-visualizer-vscode-1.0.0`

---

## Advanced Usage

### Custom Wait Conditions

```typescript
// Wait for complex application state
await WaitUtils.waitForCondition(
  async () => {
    const hasContent = await WebviewUtils.elementExists('.visualization-content');
    const hasElements = await WebviewUtils.elementExists('.interactive-elements');
    return hasContent && hasElements;
  },
  15000,
  'Visualization not fully loaded'
);
```

### Webview JavaScript Execution

```typescript
// Execute custom JavaScript in webview context
const elementCount = await WebviewUtils.executeScript(
  'return document.querySelectorAll(".entity").length;'
);

const customData = await WebviewUtils.executeScript(`
  return Array.from(document.querySelectorAll('.field'))
    .map(el => ({ id: el.id, text: el.textContent }));
`);
```

### Error Recovery Patterns

```typescript
// Implement retry logic for flaky operations
async function reliableVisualizationLaunch(retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      await CommandUtils.executeCommandAndWaitForTab(
        'Metadata Visualizer: Show Visualization',
        'Visualization'
      );
      return; // Success
    } catch (error) {
      if (i === retries - 1) throw error; // Last attempt failed
      console.log(`Attempt ${i + 1} failed, retrying...`);
      await WaitUtils.sleep(2000);
    }
  }
}
```

This guide provides everything needed to write reliable, maintainable E2E tests for the Salesforce Metadata Visualizer VS Code platform using the clean, framework-level utilities.
