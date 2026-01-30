# E2E Utils API Reference

**Version:** 2.0.0 (Clean Framework-Level Utilities)
**Platform:** VS Code
**Framework Philosophy:** Utilities stop at VS Code editor and webview iframe document. All content-specific selectors must be provided by tests.

---

## Core Principles

✅ **Framework-Level Only**: Utilities handle VS Code UI and webview iframe access
✅ **Content-Agnostic**: No assumptions about React apps or specific selectors
✅ **Parameter-Driven**: All content-specific names and selectors must be provided
✅ **Clean Separation**: Framework utilities vs. application-specific test logic

---

## WebviewUtils

### Frame Management

- `withWebviewFrame<T>(callback)` - Execute within webview iframe with auto cleanup

### Tab & Content Verification

- `waitForWebviewTab(tabName, timeout?)` - Wait for tab (**tabName required**)
- `verifyWebviewContent(contentSelector, timeout?)` - Verify content (**selector required**)

### Element Access

- `accessWebviewDocument()` - Access webview document body
- `findElementInWebview(selector, timeout?)` - Find element (**selector required**)
- `findElementsInWebview(selector, timeout?)` - Find elements (**selector required**)
- `waitForElements(selectors[], timeout?)` - Wait for multiple elements (**selectors required**)

### Interactions

- `clickElementInWebview(selector, timeout?)` - Click element (**selector required**)
- `getElementText(selector, timeout?)` - Get text (**selector required**)
- `scrollToElement(selector, behavior?, block?)` - Scroll to element (**selector required**)

### State Checking

- `elementExists(selector, timeout?)` - Check exists (**selector required**)
- `waitForElementClass(selector, className, timeout?)` - Wait for class (**both required**)

### Advanced Operations

- `executeScript<T>(script, ...args)` - Execute JavaScript in webview
- `takeWebviewScreenshot()` - Capture webview screenshot
- `debugWebviewContent()` - Debug all elements (returns element tree)

---

## EditorUtils

### File Operations

- `openFileAndWaitForEditor(filePath, expectedFileName, timeout?)` - Open file
- `openFileViaQuickOpen(fileName)` - Open using Ctrl+P/Cmd+P

### Tab Management

- `waitForEditorTab(tabName, timeout?)` - Wait for tab (**tabName required**)
- `getOpenEditorTabs()` - Get all open tab names
- `isTabOpen(tabName)` - Check if tab is open (**tabName required**)
- `switchToTab(tabName)` - Switch to specific tab (**tabName required**)
- `getActiveTab()` - Get currently active tab name
- `closeEditorTab(tabName)` - Close specific tab (**tabName required**)
- `closeAllEditorsWithCleanup()` - Close all editors with cleanup

### Editor Actions

- `clickEditorTitleAction(actionName, timeout?)` - Click action (**actionName required**)
- `waitForEditorReady(fileName, timeout?)` - Wait for editor to be fully loaded

---

## CommandUtils

### Command Execution

- `executeCommand(commandName, timeout?)` - Execute command (**commandName required**)
- `executeCommandAndWaitForTab(commandName, expectedTabName, commandTimeout?, tabTimeout?)` - Execute and wait (**both names required**)

---

## WaitUtils

### Generic Waiting

- `waitWithRetry<T>(condition, timeout?, errorMessage?)` - Generic wait with retry
- `waitForCondition(condition, timeout?, errorMessage?)` - Wait for boolean condition
- `retryWithBackoff<T>(operation, maxRetries?, initialDelay?)` - Retry with exponential backoff

### Element Waiting

- `waitForElementVisible(selector, timeout?)` - Wait for element to be visible
- `waitForElementClickable(selector, timeout?)` - Wait for element to be clickable
- `waitForElements(selectors[], timeout?)` - Wait for multiple elements
- `waitForElementToDisappear(selector, timeout?)` - Wait for element to disappear

### Utility Functions

- `dismissDialogs(count?, interval?)` - Dismiss dialogs with Escape key
- `sleep(milliseconds)` - Simple pause

---

## Helper Functions

### Test Asset Management

- `getTestAssetPaths(currentDir)` - Get platform-agnostic test file paths
  ```typescript
  // Returns:
  {
    flow: string,           // TestFlow.flow-meta.xml
    object: string,         // TestObject.object-meta.xml
    permissionSet: string,  // TestPermissionSet.permissionset-meta.xml
    flexiPage: string       // TestFlexiPage.flexipage-meta.xml
  }
  ```

### Cleanup

- `cleanupAfterTest()` - Complete framework-level cleanup

---

## Constants & Configuration

### Timeouts (DEFAULT_TIMEOUTS)

```typescript
EDITOR_OPEN: 30000; // File opening operations
TAB_APPEAR: 15000; // Tab appearance
ACTION_CLICK: 30000; // Editor action clicks
WEBVIEW_LOAD: 15000; // Webview loading
CONTENT_LOAD: 10000; // Content verification
ELEMENT_APPEAR: 10000; // Element visibility
ELEMENT_CLICKABLE: 15000; // Element interactivity
COMMAND_EXECUTION: 10000; // Command execution
```

### Framework Selectors (FRAMEWORK_SELECTORS)

```typescript
EDITOR_TAB: '[role="tab"]';
EDITOR_ACTION: '[aria-label*="action"]';
WEBVIEW_IFRAME: 'iframe';
WEBVIEW_DOCUMENT_BODY: 'body';
```

### Framework Commands (FRAMEWORK_COMMANDS)

```typescript
CLOSE_ALL_EDITORS: 'View: Close All Editors';
OPEN_FILE: 'File: Open File';
COMMAND_PALETTE: 'View: Show Command Palette';
QUICK_OPEN: 'Go to File';
```

---

## Usage Examples

### Basic File Opening & Webview Access

```typescript
import { EditorUtils, WebviewUtils, getTestAssetPaths } from '../utils';

const testAssets = getTestAssetPaths(__dirname);

// Open file (framework level)
await EditorUtils.openFileAndWaitForEditor(testAssets.object, 'TestObject.object-meta.xml');

// Access webview content (content selector required by test)
await WebviewUtils.verifyWebviewContent('.my-app-root');
const elements = await WebviewUtils.findElementsInWebview('.entity-node');
```

### Command Execution

```typescript
import { CommandUtils } from '../utils';

// Execute command and wait for result (names required by test)
await CommandUtils.executeCommandAndWaitForTab('MyApp: Show Visualization', 'Visualization');
```

### Advanced Webview Interactions

```typescript
import { WebviewUtils } from '../utils';

// Execute within webview frame
const result = await WebviewUtils.withWebviewFrame(async () => {
  const driver = VSBrowser.instance.driver;
  return await driver.findElements({ css: '.interactive-element' });
});

// Click and verify (selectors provided by test)
await WebviewUtils.clickElementInWebview('.entity-node:first-child');
await WebviewUtils.waitForElementClass('.details-panel', 'open');
```

---

## Best Practices

### Framework-Level Usage

1. **Always provide required parameters** - No assumptions about content
2. **Use proper error handling** - Framework utilities throw descriptive errors
3. **Leverage webview frame management** - Use `withWebviewFrame()` for all webview operations
4. **Clean up properly** - Always call `cleanupAfterTest()` in test teardown

### Performance Tips

1. **Batch webview operations** - Minimize frame switching overhead
2. **Use appropriate timeouts** - Different operations have different timing requirements
3. **Reuse test assets** - Use `getTestAssetPaths()` for consistent file paths
4. **Wait strategically** - Use specific wait conditions instead of arbitrary delays
