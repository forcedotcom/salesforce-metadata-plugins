# E2E Tests for Salesforce Metadata Plugins

This directory contains end-to-end tests for the Salesforce Metadata Visualizer plugins. These tests run against a real VS Code instance with the complete visualizer extension installed.

## 🏗️ Architecture

The E2E testing system uses the **E2E Testing SDK** from `@salesforce/metadata-core-sdk` to:

1. **Download & Build Framework**: Automatically downloads the latest framework and builds it with your plugins
2. **Package Extension**: Creates a VSIX file containing the framework + your plugins
3. **Setup Test Environment**: Installs VS Code test instance and the packaged extension
4. **Run Tests**: Executes your E2E test specifications against the real extension

## 📁 Directory Structure

```
e2e/
├── specs/                          # Test specifications
│   ├── object-visualization.e2e.ts # Tests for Object plugin
│   ├── flow-visualization.e2e.ts   # Tests for Flow plugin
│   └── *.e2e.ts                    # Add more test files here
├── assets/                         # Test metadata files
│   ├── objects/                    # Custom object metadata
│   ├── flows/                      # Flow metadata
│   ├── flexipages/                 # FlexiPage metadata
│   ├── permissionsets/             # Permission set metadata
│   └── README.md                   # Asset documentation
├── run-e2e.ts                      # Test runner entry point
├── tsconfig.json                   # TypeScript config for E2E tests
└── README.md                       # This file
```

## 🚀 Running Tests

### Quick Start

```bash
# Run all E2E tests
npm run test:e2e

# Clean up test artifacts
npm run test:e2e:clean
```

### Individual Commands

```bash
# Build plugins first
npm run build

# Compile E2E test files
npm run test:e2e:compile

# Run the tests
npm run test:e2e:run
```

## 📝 Writing Tests

### Basic Test Structure

```typescript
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

describe('My Plugin E2E Tests', function () {
  this.timeout(60000);

  const testFile = 'MyMetadata.object-meta.xml';
  const testFilePath = path.resolve(
    process.cwd(),
    'tmp',
    'test-env',
    'workspace',
    'metadata',
    'objects',
    testFile
  );

  it('should visualize my metadata', async () => {
    // Open metadata file
    await openFile(testFilePath);

    // Open visualizer
    await executeQuickPick('Visualization: Show Visualizer', Duration.seconds(10));

    // Verify visualization
    const webview = new WebView();
    await webview.switchToFrame();

    try {
      const diagram = await driver.findElement({ css: '.my-visualization' });
      expect(await diagram.isDisplayed()).to.equal(true);
    } finally {
      await webview.switchBack();
    }
  });
});
```

### Test File Naming

- Use `.e2e.ts` suffix for test files
- Place test files in `e2e/specs/` directory
- Use descriptive names like `object-visualization.e2e.ts`

## 🧪 Test Assets

Place your test metadata files in the `e2e/assets/` directory:

```
e2e/assets/
├── objects/MyObject__c.object-meta.xml
├── flows/MyFlow.flow-meta.xml
├── flexipages/MyPage.flexipage-meta.xml
└── permissionsets/MyPermSet.permissionset-meta.xml
```

These files are automatically copied to the test workspace during test execution.

## 🔧 Configuration

### Environment Variables

Configure E2E tests using environment variables:

```bash
# Framework source (defaults to auto-detection or remote repo)
export FRAMEWORK_REPO_URL="https://git.soma.salesforce.com/es-platform-ai/salesforce-metadata-visualizer.git"
export FRAMEWORK_REF="main"

# Test execution settings
export E2E_HEADLESS="true"
export E2E_TIMEOUT="60000"
export E2E_USE_CACHE="true"

# Run tests
npm run test:e2e
```

### Programmatic Configuration

Customize E2E test behavior by modifying `e2e/run-e2e.ts`:

```typescript
const config: E2ETestConfig = {
  pluginRepoPath: process.cwd(),
  frameworkRef: 'main', // Use specific framework branch/tag
  testTimeout: 60000, // Test timeout in milliseconds
  headless: true, // Run in headless mode
  useCachedBuild: true, // Use cached framework build
  testEnvironment: {
    // Custom environment variables
    NODE_ENV: 'test',
  },
};
```

### Auto-Detection

The system automatically detects:

- **Monorepo Setup**: If `../salesforce-metadata-visualizer` exists, uses local framework
- **Plugin Repository**: Validates current directory is a valid plugin repository
- **Test Files**: Finds compiled test files in `e2e/dist/specs/`

## 🚨 Troubleshooting

### Common Issues

1. **Tests timeout**: Increase `testTimeout` in configuration
2. **Framework build fails**: Check network connection and repository access
3. **VS Code doesn't start**: Ensure you have the required system dependencies
4. **Tests can't find elements**: Check CSS selectors match your plugin's actual output

### Debug Mode

For debugging, you can run tests in non-headless mode:

```typescript
const config: E2ETestConfig = {
  // ...other config
  headless: false, // Shows VS Code UI during tests
};
```

### Logs and Artifacts

- Test logs are printed to console during execution
- VSIX files are saved to `tmp/` directory
- VS Code test instance is in `tmp/test-env/`
- Screenshots (if enabled) are saved with test results

## 🔄 CI/CD Integration

### GitHub Actions Example

```yaml
name: E2E Tests
on: [push, pull_request]

jobs:
  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'

      # Install dependencies
      - run: npm ci

      # Run E2E tests
      - run: npm run test:e2e
        env:
          DISPLAY: ':99.0'

      # Upload artifacts on failure
      - uses: actions/upload-artifact@v3
        if: failure()
        with:
          name: e2e-artifacts
          path: tmp/
```

### Jenkins Pipeline

```groovy
pipeline {
  agent any

  stages {
    stage('E2E Tests') {
      steps {
        sh 'npm ci'
        sh 'npm run test:e2e'
      }
      post {
        always {
          archiveArtifacts artifacts: 'tmp/**/*', allowEmptyArchive: true
        }
      }
    }
  }
}
```

## 📚 Additional Resources

- [VS Code Extension Testing Guide](https://code.visualstudio.com/api/working-with-extensions/testing-extension)
- [Extension Test Runner (ExTest)](https://github.com/redhat-developer/vscode-extension-tester)
- [Salesforce DX Test Tools](https://github.com/forcedotcom/salesforcedx-vscode/tree/develop/packages/salesforcedx-vscode-test-tools)

---

Happy testing! 🎉
