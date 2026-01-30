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

### Element Operations with Callbacks

- `withElement(selector, callback, timeout?)` - Execute operations on a single element (**selector and callback required**)
  - Callback receives the WebElement and must return a value
  - All operations must be done inside the callback (element becomes stale after)
- `withElements(selector, callback, timeout?)` - Execute operations on multiple elements (**selector and callback required**)
  - Callback receives array of WebElements and must return a value
  - All operations must be done inside the callback (elements become stale after)

### Interactions

- `clickElementInWebview(selector, timeout?)` - Click element (**selector required**)
- `getElementText(selector, timeout?)` - Get text (**selector required**)
- `scrollToElement(selector, behavior?, block?)` - Scroll to element (**selector required**)

### State Checking & Validation

- `elementExists(selector, timeout?)` - Check exists (**selector required**)
- `waitForElementClass(selector, className, timeout?)` - Wait for class (**both required**)

### Validation Methods

These methods perform validation **inside** the webview frame context and return boolean results:

- `validateWebviewCondition(validator)` - Execute custom validation function (**validator function required**)
  - Validator receives WebDriver and returns boolean
  - Automatically handles frame context switching
  - Returns false on any errors
- `isElementVisibleInWebview(selector)` - Check if element is visible (**selector required**)
  - Returns `true` if element exists and is displayed
  - Returns `false` if element not found or not visible
- `hasElementWithText(selector, expectedText)` - Check element text (**both required**)
  - Returns `true` if element exists with matching text
  - Returns `false` if element not found or text doesn't match
- `hasElementsInWebview(selector, minCount?)` - Check element count (**selector required**)
  - Returns `true` if at least `minCount` elements exist (default: 1)
  - Returns `false` if fewer elements found

**Usage Examples:**

```typescript
// Simple visibility check
const isBodyVisible = await WebviewUtils.isElementVisibleInWebview('body');
expect(isBodyVisible).to.equal(true);

// Check element text
const hasCorrectTitle = await WebviewUtils.hasElementWithText('h1', 'Dashboard');
expect(hasCorrectTitle).to.equal(true);

// Check element count
const hasMultipleItems = await WebviewUtils.hasElementsInWebview('.list-item', 5);
expect(hasMultipleItems).to.equal(true);

// Custom validation logic
const isValidState = await WebviewUtils.validateWebviewCondition(async (driver) => {
  const button = await driver.findElement({ css: '.submit-btn' });
  const isEnabled = await button.isEnabled();
  const isVisible = await button.isDisplayed();
  return isEnabled && isVisible;
});
expect(isValidState).to.equal(true);
```

### Advanced Operations

- `executeScript<T>(script, ...args)` - Execute JavaScript in webview
- `takeWebviewScreenshot()` - Capture webview screenshot

**Element Callback Examples:**

```typescript
// Get element text using withElement
const titleText = await WebviewUtils.withElement('h1', async (element) => {
  return await element.getText();
});

// Get multiple element texts using withElements
const itemTexts = await WebviewUtils.withElements('.item', async (elements) => {
  return await Promise.all(elements.map((el) => el.getText()));
});

// Check element attribute
const dataId = await WebviewUtils.withElement('.entity', async (element) => {
  return await element.getAttribute('data-id');
});

// Validate all elements meet criteria
const allValid = await WebviewUtils.withElements('.field', async (elements) => {
  const checks = await Promise.all(
    elements.map(async (el) => {
      const isVisible = await el.isDisplayed();
      const hasClass = (await el.getAttribute('class')).includes('valid');
      return isVisible && hasClass;
    })
  );
  return checks.every((check) => check);
});
```

---

## EditorUtils

### File Operations

- `openFileAndWaitForEditor(filePath, timeout?)` - Open file and wait for editor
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

## SettingsUtils

### Settings Management

Programmatic setting control via VS Code API (no UI interaction).

- `toggleSetting(settingName, value, settingsType?)` - Generic method to toggle any boolean setting (**settingName and value required**, settingsType defaults to 'workspace')
- `toggleAutoLoadVisualizationSetting(enabled, settingsType?)` - Toggle autoload visualization setting (**enabled required**, settingsType defaults to 'workspace')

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

- `getTestAssetPath(metadataFolder, filename)` - Get path to test metadata file
  ```typescript
  // Examples:
  const objectPath = getTestAssetPath('objects', 'TestObject.object-meta.xml');
  const flowPath = getTestAssetPath('flow', 'TestFlow.flow-meta.xml');
  const permSetPath = getTestAssetPath(
    'permissionsets',
    'TestPermissionSet.permissionset-meta.xml'
  );
  const flexiPagePath = getTestAssetPath('flexipages', 'TestFlexiPage.flexipage-meta.xml');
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
import { EditorUtils, WebviewUtils, getTestAssetPath } from '../utils';

// Get test file path
const testFilePath = getTestAssetPath('objects', 'TestObject.object-meta.xml');

// Open file (framework level)
await EditorUtils.openFileAndWaitForEditor(testFilePath);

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

### Settings Management

```typescript
import { SettingsUtils } from '../utils';

// Use the convenience method for known settings (recommended)
await SettingsUtils.toggleAutoLoadVisualizationSetting(false);
await SettingsUtils.toggleAutoLoadVisualizationSetting(true);

// Use generic method for any other boolean setting
await SettingsUtils.toggleSetting('editor.formatOnSave', true);
await SettingsUtils.toggleSetting('files.autoSave', false, 'user');
```

---

## Timeout Management

### TimeoutUtils

Centralized timeout configuration for E2E tests with sensible defaults and per-test overrides.

#### Default Timeouts

```typescript
import { TEST_TIMEOUTS } from '../utils';

TEST_TIMEOUTS.QUICK; // 15 seconds - quick operations
TEST_TIMEOUTS.STANDARD; // 30 seconds - standard operations
TEST_TIMEOUTS.EXTENDED; // 60 seconds - default for E2E tests
TEST_TIMEOUTS.LONG; // 120 seconds - slow operations
```

#### Configuration Methods

**Suite-level timeout (applies to all tests):**

```typescript
describe('My Tests', function () {
  withTimeout(this).extended(); // 60s for all tests

  it('test 1', async () => { ... });
  it('test 2', async () => { ... });
});
```

**Individual test timeout (overrides suite):**

```typescript
it('slow operation', async function () {
  withTimeout(this).long(); // 120s for this test only
  // ... test implementation
});

it('custom timeout', async function () {
  withTimeout(this).custom(90000); // 90s custom timeout
  // ... test implementation
});
```

**Alternative syntax:**

```typescript
import { setSuiteTimeout, setTestTimeout, TEST_TIMEOUTS } from '../utils';

describe('My Tests', function () {
  setSuiteTimeout(this, TEST_TIMEOUTS.EXTENDED);

  it('slow test', async function () {
    setTestTimeout(this, TEST_TIMEOUTS.LONG);
    // ... test implementation
  });
});
```

#### Global Configuration

Default timeout is set in `.mocharc.json` (60 seconds). Tests inherit this unless explicitly overridden.

---

## Best Practices

### Framework-Level Usage

1. **Always provide required parameters** - No assumptions about content
2. **Use proper error handling** - Framework utilities throw descriptive errors
3. **Leverage webview frame management** - Use `withWebviewFrame()` for all webview operations
4. **Clean up properly** - Always call `cleanupAfterTest()` in test teardown

### Timeout Management

1. **Use default timeout for most tests** - 60s is sufficient for typical E2E operations
2. **Override only when needed** - Use `withTimeout(this).long()` for slow operations
3. **Be specific** - Use `TEST_TIMEOUTS` constants instead of magic numbers
4. **Document why** - Add comments when using custom timeouts

### Performance Tips

1. **Batch webview operations** - Minimize frame switching overhead
2. **Use appropriate timeouts** - Different operations have different timing requirements
3. **Reuse test assets** - Use `getTestAssetPath()` for consistent file paths
4. **Wait strategically** - Use specific wait conditions instead of arbitrary delays
