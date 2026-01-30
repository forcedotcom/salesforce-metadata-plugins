# Debugging E2E Tests Guide

This guide explains how to debug E2E tests for the VS Code extension platform, allowing you to set breakpoints directly in `.e2e.ts` files.

## Prerequisites

- VS Code with debugging capabilities
- Node.js with inspector support
- Extension properly built and installed

## Debugging Configuration

The project includes a pre-configured debug setting in `.vscode/launch.json`:

### Debug E2E Tests

- **Type**: Launch configuration (directly launches extest with debugging)
- **Program**: Directly runs extest with debug enabled
- **Behavior**: Launches test execution with full debugging support

## How to Debug

### Simple One-Step Process

1. **Set Breakpoints First**:
   - Open your `.e2e.ts` test file in VS Code
   - Click in the gutter next to the line number where you want to stop
   - A red dot will appear indicating the breakpoint

2. **Start Debugging**:
   - Open VS Code's Run and Debug panel (`Ctrl/Cmd + Shift + D`)
   - Select "Debug E2E Tests" from the dropdown
   - Press F5 or click the green play button

3. **Debugging Flow**:
   - VS Code will compile TypeScript files first
   - Tests will launch with debugging enabled
   - Breakpoints will become active (filled red dots)
   - Test execution will stop at your breakpoints
   - Use standard debugging controls (Continue, Step Over, Step Into, etc.)
   - Inspect variables in the Variables panel or Debug Console

## Available Debug Scripts

| Script                 | Purpose                           |
| ---------------------- | --------------------------------- |
| `npm run vs:e2e:debug` | Start tests with debugger enabled |
| `npm run vs:e2e`       | Run tests normally (no debugging) |

## TypeScript Source Map Configuration

The debugging setup uses TypeScript source maps to map compiled JavaScript back to your original `.e2e.ts` files:

- **Source Maps**: Enabled in `platforms/e2e/vscode/tsconfig.json`
- **Inline Sources**: Included for complete debugging experience
- **Output Directory**: `platforms/e2e/vscode/specs-compiled/`

## Debugging Tips

### Breakpoint Best Practices

- Set breakpoints in test logic, not in import statements
- Use conditional breakpoints for specific test conditions
- Place breakpoints in utility functions to debug shared code

### Common Debugging Scenarios

1. **Test Setup Issues**: Set breakpoints in `before()` or `beforeEach()` hooks
2. **Element Selection**: Debug WebDriver element finding in utility functions
3. **Timing Issues**: Step through wait conditions and timeouts
4. **WebView Content**: Debug webview frame switching and content access

### Debugging Utility Functions

Since tests use shared utilities from `platforms/e2e/vscode/utils/`, you can set breakpoints in:

- `webview-utils.ts` - WebView interactions
- `editor-utils.ts` - File and editor operations
- `command-utils.ts` - VS Code command execution
- `wait-utils.ts` - Wait conditions and retry logic

### Debug Console Usage

- Inspect variables: `console.log()` or use the Variables panel
- Evaluate expressions: Use the Debug Console to run code snippets
- Check WebDriver state: Inspect `driver` object and WebElement states

## Troubleshooting

### Debug Session Won't Start

- Ensure no other Node.js debug sessions are running on port 9229
- Check that TypeScript compilation succeeded
- Verify VS Code extension is properly installed

### Breakpoints Not Hitting

- Confirm source maps are generated (check `specs-compiled/` directory)
- Verify breakpoints are set in the original `.e2e.ts` files, not compiled `.js` files
- Check that the test path matches your breakpoint location

### Performance During Debugging

- Tests run slower in debug mode due to inspection overhead
- Timeouts are automatically disabled in debug mode to prevent premature test failures
- Use "Continue" to skip over unimportant sections

## Example Debugging Session

```typescript
// In your test file: platforms/e2e/vscode/specs/object.e2e.ts

describe('Object Visualization E2E Tests', () => {
  it('should display object fields in webview', async () => {
    // Set breakpoint here to debug file opening
    await EditorUtils.openFileAndWaitForEditor(testPaths.object, 'TestObject.object-meta.xml');

    // Set breakpoint here to debug webview access
    const webviewBody = await WebviewUtils.accessWebviewBody();

    // Set breakpoint here to debug element selection
    const visualizationElements = await WebviewUtils.waitForVisualizationElements();

    // Debug assertions
    expect(visualizationElements.length).to.be.greaterThan(0);
  });
});
```

This debugging setup provides full source-level debugging capabilities for E2E tests, making it easy to troubleshoot test failures and develop new test scenarios.
