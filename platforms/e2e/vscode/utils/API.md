# E2E Utils API

Framework-level utilities that stop at VS Code editor and webview iframe document. All content-specific selectors must be provided by tests.

## WebviewUtils

- `withWebviewFrame<T>(callback)` - Execute within webview iframe
- `waitForWebviewTab(tabName, timeout?)` - Wait for tab (tabName required)
- `verifyWebviewContent(contentSelector, timeout?)` - Verify content (selector required)
- `accessWebviewDocument()` - Access webview body
- `findElementInWebview(selector, timeout?)` - Find element (selector required)
- `findElementsInWebview(selector, timeout?)` - Find elements (selector required)
- `clickElementInWebview(selector, timeout?)` - Click element (selector required)
- `getElementText(selector, timeout?)` - Get text (selector required)
- `elementExists(selector, timeout?)` - Check exists (selector required)
- `waitForElementClass(selector, className, timeout?)` - Wait for class (both required)
- `executeScript<T>(script, ...args)` - Execute JavaScript
- `debugWebviewContent()` - Debug all elements
- `takeWebviewScreenshot()` - Screenshot

## EditorUtils

- `openFileAndWaitForEditor(filePath, expectedFileName, timeout?)` - Open file
- `waitForEditorTab(tabName, timeout?)` - Wait for tab (tabName required)
- `clickEditorTitleAction(actionName, timeout?)` - Click action (actionName required)
- `getOpenEditorTabs()` - Get tab names
- `isTabOpen(tabName)` - Check if open (tabName required)
- `closeAllEditorsWithCleanup()` - Close all editors

## CommandUtils

- `executeCommand(commandName, timeout?)` - Execute command (commandName required)
- `executeCommandAndWaitForTab(commandName, expectedTabName, ...)` - Execute and wait (both required)

## WaitUtils

- `waitWithRetry<T>(condition, timeout?, errorMessage?, retryInterval?)` - Generic wait
- `waitForCondition(condition, timeout?, errorMessage?)` - Wait for boolean
- `waitForElementVisible(selector, timeout?)` - Wait visible
- `waitForElementClickable(selector, timeout?)` - Wait clickable
- `dismissDialogs(count?, interval?)` - Dismiss dialogs

## Helpers

- `getTestAssetPaths(currentDir)` - Get test file paths
- `cleanupAfterTest()` - Framework cleanup
