# E2E Testing for Salesforce Metadata Plugins

**Version:** 2.0.0 • **Framework:** Clean, Platform-Agnostic Architecture

This document describes the E2E testing architecture for Salesforce Metadata Plugins, designed with platform separation and scalability in mind.

## 🚀 Developer Quick Start

| Task                      | Command                  | Notes                                |
| ------------------------- | ------------------------ | ------------------------------------ |
| **Complete E2E workflow** | `npm run vs:e2e`         | Download VSIX + setup + run tests    |
| **Local plugin overlay**  | `npm run vs:e2e:local`   | Test local changes with release VSIX |
| **Compile tests only**    | `npm run vs:e2e:compile` | Fast compilation for test changes    |
| **Clean up artifacts**    | `npm run vs:clean`       | Remove generated files               |

## 📖 Table of Contents

- [Architecture Overview](#architecture-overview)
- [Directory Structure](#directory-structure)
- [Quick Start](#quick-start)
- [VSIX Download](#vsix-download)
- [Writing E2E Tests](#writing-e2e-tests)
- [Test Utilities](#test-utilities)
- [Troubleshooting](#troubleshooting)

## 🎨 Architecture Overview

### Framework Philosophy: Clean Separation

- **🎯 Platform-Agnostic Assets**: Test metadata files shared across all platforms
- **🔧 Platform-Specific Implementation**: VS Code utilities optimized for extension testing
- **🚀 Scalable Design**: Easy to add new platforms (web, CLI, Slack, etc.)
- **🧩 Clean Utilities**: Framework-level only, no content assumptions

### Current Implementation Status

✅ **VS Code Platform**: Fully implemented with clean framework utilities  
✅ **Web Platform**: Playwright lane in `platforms/e2e/playwright/` (host: the visualizer repo's web adapter via `E2E_HOST_DIR`; see its README)  
🚧 **CLI Platform**: Planned  
🚧 **Slack Platform**: Planned

## Directory Structure

```
platforms/
├── e2e/
│   ├── test-data/                   # Platform-agnostic test assets (shared)
│   │   └── sfdc-proj/               # Salesforce project structure
│   │       └── force-app/main/default/
│   │           ├── objects/         # Object metadata files
│   │           │   ├── Account/     # Object directory
│   │           │   │   ├── Account.object-meta.xml
│   │           │   │   └── fields/  # Field metadata files
│   │           │   │       └── CustomField__c.field-meta.xml
│   │           │   └── CustomObject__c/
│   │           │       └── ...
│   │           └── flexipages/      # FlexiPage metadata files
│   │               └── AccountRecordPage.flexipage-meta.xml
│   └── vscode/                      # VS Code platform-specific files
│       ├── specs/                   # VS Code E2E test specifications
│       │   ├── schema-viz-test.e2e.ts    # Schema visualization tests
│       │   └── flexipage-viz-test.e2e.ts # FlexiPage visualization tests
│       ├── utils/                   # VS Code-specific test utilities
│       │   ├── constants.ts         # Shared constants and timeouts
│       │   ├── editor-utils.ts      # File and editor operations
│       │   ├── webview-utils.ts     # Webview interactions
│       │   ├── command-utils.ts     # Command palette operations
│       │   ├── wait-utils.ts        # Wait patterns and retry logic
│       │   ├── timeout-utils.ts     # Configurable timeout helpers
│       │   ├── settings-utils.ts    # VS Code settings manipulation
│       │   ├── index.ts             # Main exports and helpers
│       │   └── API.md               # Utility API documentation
│       ├── specs-compiled/          # Compiled JavaScript (auto-generated)
│       ├── settings.json            # VS Code settings for E2E tests
│       ├── .mocharc.json            # Mocha configuration
│       └── tsconfig.json            # TypeScript config for E2E tests
└── user-dir/                        # Generated test environments and artifacts
    ├── packages/                    # Downloaded VSIX files (gitignored)
    ├── vscode/                      # VS Code test instance (gitignored)
    ├── test-resources/              # E2E test artifacts (gitignored)
    └── user-data/                   # VS Code user data (gitignored)
```

## Prerequisites

- **Node.js** (>= 18.0.0)
- **curl** (for downloading VSIX files) — or **gh CLI** for authenticated downloads
- **unzip** and **zip** (for repackaging VSIX with local plugins, used with `--local` flag)

## Quick Start

### Full E2E Test Run (Recommended)

```bash
# Complete workflow: download VSIX + setup + run tests
npm run vs:e2e
```

This command:

1. Cleans previous E2E artifacts
2. Downloads the latest release VSIX (automatic multi-strategy fallback)
3. Installs the VSIX in a test VS Code instance
4. Compiles E2E test specs
5. Runs E2E tests

### Testing Local Plugin Changes

```bash
# Test local plugin changes against release VSIX
npm run vs:e2e:local
```

This command:

1. Downloads the latest release VSIX
2. Builds local plugins from source (`npm run build`)
3. Extracts the VSIX, overlays local plugin `dist/` files, and repackages
4. Installs and tests the repackaged VSIX

### Development Workflow

```bash
# After making plugin changes:
npm run build                # Build plugins
npm run vs:e2e:local         # Test with local overlay

# After making test changes (no plugin changes):
npm run vs:e2e:compile       # Just recompile and run tests
```

## VSIX Download

The E2E workflow automatically downloads the latest extension VSIX using a multi-strategy fallback approach:

### Download Strategies (in order)

1. **gh CLI** (`gh release download`)
   - First choice if `gh` command is available
   - Uses `gh` CLI authentication (run `gh auth login` if not already authenticated)
   - Downloads from `forcedotcom/salesforce-metadata-visualizer` releases

2. **GitHub API** (`curl` with Authorization header)
   - Second choice if `curl` is available
   - Uses `GH_TOKEN` or `GITHUB_TOKEN` environment variable if set
   - Falls back to unauthenticated requests (subject to GitHub rate limits)

3. **OpenVSX Registry** (`curl` to `open-vsx.org`)
   - Final fallback
   - Public registry, no authentication required
   - Always available

### GitHub Authentication (Optional)

For private repo access or to avoid rate limits:

```bash
# Option 1: gh CLI (recommended)
gh auth login

# Option 2: Environment variable
export GH_TOKEN=your_personal_access_token
npm run vs:e2e

# Option 3: CI/CD
GH_TOKEN=${{ secrets.GITHUB_TOKEN }} npm run vs:e2e
```

## How It Works

### Platform-Agnostic Assets

Test metadata files are organized by Salesforce project structure under `platforms/e2e/test-data/sfdc-proj/force-app/main/default/`:

- **objects/**: Custom objects with fields, relationships, validation rules
- **flexipages/**: Lightning page layouts with components and regions

This structure mirrors real Salesforce project layouts and can be used by any platform (VS Code, web, Slack, etc.).

### VS Code Platform Implementation

#### VSIX Workflow

**Release Mode** (`npm run vs:e2e`):

1. Downloads latest release VSIX
2. Installs in test VS Code instance
3. Runs E2E tests

**Local Overlay Mode** (`npm run vs:e2e:local`):

1. Downloads latest release VSIX
2. Extracts VSIX to temporary directory
3. Overlays local `dist/plugins/` onto `extension/dist/plugins/` in extracted VSIX
4. Repackages as VSIX
5. Installs repackaged VSIX in test VS Code instance
6. Runs E2E tests

#### VS Code Test Execution

Uses `vscode-extension-tester` to run tests in real VS Code environment:

- Installs VSIX in test VS Code instance (`platforms/user-dir/vscode/`)
- Downloads VS Code binary and ChromeDriver to `platforms/user-dir/test-resources/`
- Opens test workspace with metadata files (`platforms/e2e/test-data/sfdc-proj/`)
- Executes test specifications that interact with the extension
- Validates visualization functionality

## Writing E2E Tests

### Test Structure

E2E tests are written in TypeScript and compiled to JavaScript before execution:

```typescript
import { expect } from 'chai';
import {
  openMetadataFile,
  runVisualizeCommand,
  getTestAssetPath,
  cleanupAfterTest,
} from '../utils';

describe('Schema Visualization E2E Tests', function () {
  this.timeout(60000); // E2E tests can be slow

  afterEach(async function () {
    await cleanupAfterTest();
  });

  it('should visualize a custom object', async function () {
    const objectFilePath = getTestAssetPath('objects', 'Account/Account.object-meta.xml');

    await openMetadataFile(objectFilePath);
    await runVisualizeCommand();

    // ... assertions ...
  });
});
```

### Helper: `getTestAssetPath(metadataFolder, filename)`

Resolves to a test metadata file path:

```typescript
// Returns absolute path to: platforms/e2e/test-data/sfdc-proj/force-app/main/default/{metadataFolder}/{filename}
const objectPath = getTestAssetPath('objects', 'Account/Account.object-meta.xml');
const fieldPath = getTestAssetPath('objects', 'Account/fields/CustomField__c.field-meta.xml');
const flexipagePath = getTestAssetPath('flexipages', 'AccountRecordPage.flexipage-meta.xml');
```

## Test Utilities

The VS Code E2E framework provides several utility modules under `platforms/e2e/vscode/utils/`:

- **editor-utils.ts**: File opening, tab management, editor title actions
- **webview-utils.ts**: Webview iframe switching, element queries, click helpers
- **command-utils.ts**: Command palette execution
- **wait-utils.ts**: Dialog dismissal, polling waits
- **timeout-utils.ts**: Configurable timeouts (`withTimeout`, `applyTimeout`)
- **settings-utils.ts**: VS Code settings manipulation
- **constants.ts**: `DEFAULT_TIMEOUTS`, `FRAMEWORK_SELECTORS`, `FRAMEWORK_COMMANDS`, `KEYBOARD_KEYS`

See `platforms/e2e/vscode/utils/API.md` for complete API documentation.

## Troubleshooting

### Common Issues

#### 1. No VSIX found

**Error:**

```
❌ No VSIX found in packages directory
```

**Cause:** VSIX download failed or was not triggered.

**Solution:**

```bash
# Manually download VSIX
npm run vs:e2e  # This will download automatically

# Or check download strategies
gh --version    # Is gh CLI installed?
curl --version  # Is curl available?
```

#### 2. Plugins not built

**Error:**

```
❌ dist/plugins/ not found
```

**Cause:** Local plugins not built before running `npm run vs:e2e:local`.

**Solution:**

```bash
npm run build
npm run vs:e2e:local
```

#### 3. Test timeouts

**Error:**

```
Error: Timeout of 30000ms exceeded
```

**Cause:** Default Mocha timeout (30s) is too short for E2E operations.

**Solution:**

- Increase timeout in test suite: `this.timeout(60000);`
- Or use `withTimeout()` utility for specific operations

#### 4. Extension not activating

**Error:**

```
Command 'sf.metadata.viz.visualize' not found
```

**Cause:** Extension didn't activate (requires `sfdx-project.json` in workspace).

**Solution:**

- Ensure test workspace is `platforms/e2e/test-data/sfdc-proj/` (contains `sfdx-project.json`)
- Check extension activation events in `package.json`

#### 5. Multiple VSIX files downloaded

**Warning:**

```
⚠️  Multiple VSIX files found: file1.vsix, file2.vsix. Using: file1.vsix
```

**Cause:** `gh release download --pattern '*.vsix'` downloaded multiple assets (e.g., platform-specific builds).

**Solution:**

- The framework automatically picks the first alphabetically
- Manually delete unwanted VSIX files from `platforms/user-dir/packages/` if needed

### Debug Mode

To debug E2E tests:

1. Add breakpoints in your test files (`.e2e.ts`)
2. Run VS Code debugger with "Debug E2E Tests" configuration
3. Or use `node --inspect` manually:
   ```bash
   node --inspect-brk node_modules/.bin/extest run-tests ...
   ```

### Clean Start

If tests are failing unexpectedly, clean all artifacts and retry:

```bash
npm run vs:clean
npm run vs:e2e
```

This removes:

- `platforms/user-dir/packages/` (downloaded VSIX files)
- `platforms/user-dir/vscode/` (installed extension)
- `platforms/user-dir/test-resources/` (VS Code binary, ChromeDriver)
- `platforms/user-dir/user-data/` (VS Code user data)
- `platforms/e2e/vscode/specs-compiled/` (compiled test files)

### Inspecting VSIX Contents

To verify what's inside a VSIX file:

```bash
unzip -l platforms/user-dir/packages/*.vsix | grep plugins
```

This shows the plugin structure inside the VSIX. In local overlay mode, you should see your local `dist/plugins/` contents.

## CI/CD Integration

Example GitHub Actions workflow:

```yaml
- name: Run E2E Tests
  env:
    GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
  run: npm run vs:e2e
```

The `GH_TOKEN` allows authenticated downloads from the private `salesforce-metadata-visualizer` repo.

## Related Documentation

- **CLAUDE.md**: High-level project overview and quick start
- **DEVELOPERS_GUIDE.md**: Detailed development guide and architecture
- **platforms/e2e/vscode/utils/API.md**: Complete E2E utility API reference
