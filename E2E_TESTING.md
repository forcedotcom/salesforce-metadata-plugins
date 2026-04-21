# E2E Testing for Salesforce Metadata Plugins

**Version:** 2.0.0 • **Framework:** Clean, Platform-Agnostic Architecture

This document describes the E2E testing architecture for Salesforce Metadata Plugins, designed with platform separation and scalability in mind.

## 🚀 Developer Quick Start

| Task                      | Command                      | Notes                             |
| ------------------------- | ---------------------------- | --------------------------------- |
| **Complete E2E workflow** | `npm run vs:e2e`             | Build plugins + setup + run tests |
| **Compile tests only**    | `npm run vs:e2e:compile`     | Fast compilation for test changes |
| **Debug mode**            | `npm run vs:e2e:debug`       | Run with Node.js debugger         |
| **Debug with breakpoint** | `npm run vs:e2e:debug-break` | Break on start for debugging      |
| **Clean up artifacts**    | `npm run vs:clean`           | Remove generated files            |

## 📖 Table of Contents

- [Architecture Overview](#architecture-overview)
- [Directory Structure](#directory-structure)
- [Quick Start](#quick-start)
- [Available Commands](#available-commands)
- [Writing E2E Tests](#writing-e2e-tests)
- [Troubleshooting](#troubleshooting)

## 🎨 Architecture Overview

### Framework Philosophy: Clean Separation

- **🎯 Platform-Agnostic Assets**: Test metadata files shared across all platforms
- **🔧 Platform-Specific Implementation**: VS Code utilities optimized for extension testing
- **🚀 Scalable Design**: Easy to add new platforms (web, CLI, Slack, etc.)
- **🧩 Clean Utilities**: Framework-level only, no content assumptions

### Current Implementation Status

✅ **VS Code Platform**: Fully implemented with clean framework utilities
🚧 **Web Platform**: Planned
🚧 **CLI Platform**: Planned
🚧 **Slack Platform**: Planned

## Directory Structure

```
platforms/
├── e2e/
│   ├── test-data/                   # Platform-agnostic test assets (shared)
│   │   └── sfdc-proj/               # Salesforce project structure
│   │       └── force-app/main/default/
│   │           ├── flows/           # Flow metadata files
│   │           │   └── TestFlow.flow-meta.xml
│   │           ├── objects/         # Object metadata files
│   │           │   └── TestObject.object-meta.xml
│   │           ├── permissionsets/  # Permission Set metadata files
│   │           │   └── TestPermissionSet.permissionset-meta.xml
│   │           └── flexipages/      # FlexiPage metadata files
│   │               └── TestFlexiPage.flexipage-meta.xml
│   └── vscode/                      # VS Code platform-specific files
│       ├── specs/                   # VS Code E2E test specifications
│       │   └── object-viz-test.e2e.ts # Visualization tests
│       ├── utils/                   # VS Code-specific test utilities
│       │   ├── constants.ts         # Shared constants and timeouts
│       │   ├── editor-utils.ts      # File and editor operations
│       │   ├── webview-utils.ts     # Webview interactions
│       │   ├── visualizer-utils.ts  # Visualizer-specific operations
│       │   ├── wait-utils.ts        # Wait patterns and retry logic
│       │   └── index.ts             # Main exports and helpers
│       └── specs-compiled/          # Compiled JavaScript (auto-generated)
└── user-dir/                        # Generated test environments and artifacts
    ├── vscode/                      # VS Code test instance
    ├── test-resources/              # E2E test artifacts and screenshots
    └── packages/                    # Extension packages
```

## Prerequisites

- **Node.js** (>= 18.0.0)
- **curl** (for downloading VSIX files)
- **jq** (for parsing GitHub API responses)

  ```bash
  # macOS
  brew install jq

  # Ubuntu/Debian
  apt-get install jq

  # Windows
  choco install jq
  ```

## Quick Start

### Full E2E Test Run (Recommended)

```bash
# Complete workflow: build plugins + setup + run tests
npm run vs:e2e
```

### Step-by-Step Setup

1. **Download Base VSIX** (if needed):

   ```bash
   npm run vs:e2e:download
   ```

2. **Build Plugins**:

   ```bash
   npm run build
   ```

3. **Setup Test Environment**:
   ```bash
   npm run vs:e2e:full
   ```

### Development Workflow

```bash
# After making plugin changes:
npm run build
npm run vs:e2e:repack        # Repack VSIX with new builds
npm run vs:e2e:run:compile   # Compile tests and run
```

## How It Works

### Platform-Agnostic Assets

Test metadata files are organized by Salesforce project structure under `platforms/e2e/test-data/sfdc-proj/force-app/main/default/`:

- **flows/**: Flow definitions with decisions, assignments, screens
- **objects/**: Custom objects with fields, relationships, validation rules
- **permissionsets/**: Permission sets with object/field permissions
- **flexipages/**: Lightning page layouts with components and regions

This structure mirrors real Salesforce project layouts and can be used by any platform (VS Code, web, Slack, etc.).

### VS Code Platform Implementation

#### VSIX Repacking Process

1. **Extract E2E VSIX**: Framework VSIX extracted to temporary directory
2. **Replace Plugin UI**: Built plugin UI folders copied from `dist/plugins/<name>/ui/` to `extension/dist/plugins/<name>/ui/`
3. **Repackage In-Place**: E2E VSIX updated directly with latest plugin changes
4. **Install & Test**: Modified E2E VSIX used for testing in VS Code

#### VS Code Test Execution

Uses `vscode-extension-tester` to run tests in real VS Code environment:

- Installs repacked VSIX in test VS Code instance
- Opens test workspace with metadata files
- Executes test specifications that interact with the extension
- Validates visualization functionality

## Available Commands

### Quick Reference

| Command                      | Description                           | Use Case                   |
| ---------------------------- | ------------------------------------- | -------------------------- |
| `npm run vs:e2e`             | Complete E2E workflow (build + test)  | CI/CD, first-time setup    |
| `npm run vs:e2e:compile`     | Compile test specs only               | Fast test development      |
| `npm run vs:e2e:debug`       | E2E workflow with Node.js debugger    | Debugging test failures    |
| `npm run vs:e2e:debug-break` | E2E workflow with debugger breakpoint | Step-through debugging     |
| `npm run vs:clean`           | Clean up generated artifacts          | Reset test environment     |
| `npm run vs:platform <cmd>`  | Platform management commands          | Setup, sync, maintenance   |
| `npm run vs:dev`             | Development mode with file watching   | Active development         |
| `npm run vs:sync`            | Sync plugin changes to VS Code        | After plugin modifications |

### Core Commands

#### Setup Commands

```bash
# Download latest framework VSIX from GitHub releases
npm run vs:e2e:download

# Setup VS Code and ChromeDriver
npm run vs:e2e:setup

# Repack VSIX with plugins and auto-install
npm run vs:e2e:repack
```

#### Development Commands

```bash
# Compile TypeScript test files
npm run vs:e2e:compile

# Run tests without compilation
npm run vs:e2e:test
```

#### Smart Workflow Commands

```bash
# Compile and run tests (main development command)
npm run vs:e2e:run

# Update plugins after code changes (build + repack with auto-install)
npm run vs:e2e:update

# Complete E2E workflow (build + setup + repack + run)
npm run vs:e2e
```

#### Utility Commands

```bash
# Clean up generated files
npm run vs:e2e:clean
```

### Command Architecture Improvements

The E2E commands have been redesigned with developer workflows in mind:

**✅ Smart Auto-Installation:**

- `vs:e2e:repack` now automatically installs the updated extension
- No need to manually run install commands
- Repacking completes its logical workflow

**✅ Intuitive Command Names:**

- `vs:e2e:run` - Smart compile + test (main development command)
- `vs:e2e:update` - Complete plugin update workflow
- Removed confusing variants like `run:compile`, `run:install`

**✅ Streamlined Workflows:**

- Fewer commands to remember
- Each command completes its logical purpose
- Optimized for common development scenarios

**✅ Developer-Centric Design:**

- Commands match how developers actually work
- Reduced cognitive load and command chaining
- Clear separation between setup, development, and testing

### GitHub Authentication

The VSIX download automatically handles authentication through:

1. **gh CLI** (recommended) - If installed and authenticated (`gh auth login`), downloads use your GitHub credentials automatically
2. **GITHUB_TOKEN env var** - Set this if `gh` is not available or for CI environments
3. **Unauthenticated** - Falls back to public API (subject to 60 req/hour rate limit)

```bash
# Install and authenticate gh CLI (recommended for local development)
brew install gh  # or other package manager
gh auth login

# OR use environment variable
GITHUB_TOKEN=your_token_here npm run vs:platform setup
```

### Command Workflow Examples

#### First Time Setup

```bash
# Complete setup from scratch
npm run vs:e2e:download    # Download base VSIX
npm run build              # Build plugins
npm run vs:e2e:full        # Setup + repack + install + test
```

#### Development Iteration

```bash
# After making plugin changes (streamlined!)
npm run vs:e2e:update      # Build + repack (auto-installs)
npm run vs:e2e:run         # Compile and run tests
```

#### After Clean

```bash
# After running vs:e2e:clean (extension needs reinstalling)
npm run vs:e2e:repack      # Repack and auto-install
npm run vs:e2e:run         # Compile and run tests
```

#### Test-Only Changes

```bash
# When only test files (.e2e.ts) changed
npm run vs:e2e:run         # Just compile and run tests
```

#### Quick Test Run

```bash
# If everything is already set up
npm run vs:e2e:run         # Run tests with existing setup
```

#### Clean Start

```bash
npm run vs:e2e:clean       # Clean up previous artifacts
npm run vs:e2e             # Complete fresh workflow
```

### ⚠️ Important: Streamlined Workflows

**Extension automatically reinstalls when:**

1. **After `vs:e2e:repack`** - Now includes auto-install!

   ```bash
   npm run vs:e2e:repack      # Repacks AND installs
   ```

2. **After plugin code changes** - Use the update workflow

   ```bash
   npm run vs:e2e:update      # Build + repack (with auto-install)
   ```

3. **After downloading new base VSIX** - Repack includes install
   ```bash
   npm run vs:e2e:download
   npm run vs:e2e:repack      # Updates and auto-installs
   ```

**No reinstallation needed when:**

- Only test code changes (`.e2e.ts` files)
- Just compilation is needed
- Running existing tests

```bash
# Test-only changes (no reinstall needed)
npm run vs:e2e:run         # Just compile and run
```

## Writing E2E Tests

### Using Platform-Agnostic Assets

E2E tests reference assets using relative paths from the platform directory:

```typescript
// platforms/e2e/vscode/specs/object-viz-test.e2e.ts
import { getTestAssetPaths } from '../utils/index.js';

describe('Object Visualization Tests', () => {
  const testAssets = getTestAssetPaths(__dirname);

  it('should visualize object metadata', async () => {
    const objectFile = testAssets.object; // Points to platforms/e2e/test-data/sfdc-proj/force-app/main/default/objects/TestObject.object-meta.xml

    // Test implementation using VS Code extension tester
    // - Open object file
    // - Trigger visualization
    // - Verify UI elements
  });
});
```

### Test Asset Structure

Each metadata type has comprehensive test files with realistic complexity:

**Flow Assets** (`platforms/e2e/test-data/sfdc-proj/force-app/main/default/flows/TestFlow.flow-meta.xml`):

- Decision elements with conditions
- Assignment elements
- Screen elements with fields
- Variable definitions
- Connector flows between elements

**Object Assets** (`platforms/e2e/test-data/sfdc-proj/force-app/main/default/objects/TestObject.object-meta.xml`):

- Text, number, and lookup fields
- Validation rules with formulas
- Relationship definitions
- Object-level metadata

**Permission Set Assets** (`platforms/e2e/test-data/sfdc-proj/force-app/main/default/permissionsets/TestPermissionSet.permissionset-meta.xml`):

- Object permissions (CRUD)
- Field-level security
- User permissions
- Application visibility

**FlexiPage Assets** (`platforms/e2e/test-data/sfdc-proj/force-app/main/default/flexipages/TestFlexiPage.flexipage-meta.xml`):

- Multiple regions and components
- Tab-based layouts
- Component instance properties
- Template configurations

## Platform Scalability

### Adding New Platforms

To add support for a new platform (e.g., web browser, CLI):

1. **Create platform directory**:

   ```
   platforms/e2e/web/          # or platforms/e2e/cli/
   ├── utils/                  # Platform-specific utilities
   └── specs/                  # Platform-specific tests
   ```

2. **Reuse assets**: All platforms use the same `platforms/e2e/test-data/` structure

3. **Platform-specific implementation**: Each platform handles:
   - Environment setup (browser, CLI tools, etc.)
   - Asset loading and processing
   - Test execution framework
   - Cleanup procedures

### Cross-Platform Benefits

✅ **Consistent Test Data**: All platforms test against identical metadata
✅ **Reduced Maintenance**: Single source of truth for test assets
✅ **Easy Migration**: Tests can be ported between platforms
✅ **Comprehensive Coverage**: Real-world complexity in test metadata

## Troubleshooting

### Common Issues

1. **No E2E VSIX found**

   ```
   Error: No e2e VSIX found at: e2e/vscode/setup/vsix/e2e-salesforce-metadata-visualizer-vscode-1.0.0.vsix
   ```

   **Solution**: Download VSIX with `npm run vs:e2e:download` or place manually at `e2e/vscode/setup/vsix/e2e-salesforce-metadata-visualizer-vscode-1.0.0.vsix`

2. **Plugins not built**

   ```
   Error: Plugins not built. Run 'npm run build' first
   ```

   **Solution**: Run `npm run build` to build plugin UI folders

3. **Path resolution issues**
   ```
   Error: Cannot find asset files
   ```
   **Solution**: Use the `getTestAssetPaths(__dirname)` utility function for correct asset path resolution

### Debug Mode

Check asset paths in tests:

```typescript
import fs from 'fs';
import { getTestAssetPaths } from '../utils/index.js';

const testAssets = getTestAssetPaths(__dirname);
console.log('Test assets:', testAssets);

console.log('Object file exists:', fs.existsSync(testAssets.object));
console.log('Flow file exists:', fs.existsSync(testAssets.flow));
```

Verify VSIX structure:

```bash
unzip -l e2e/vscode/setup/vsix/e2e-salesforce-metadata-visualizer-vscode-1.0.0.vsix | grep plugins
```

## Future Platform Support

### Planned Platforms

- **Web Browser**: Direct HTML/JS testing without VS Code
- **CLI Tools**: Command-line visualization and analysis
- **CI/CD Integration**: Automated metadata validation in pipelines
- **Salesforce DX**: Native integration with SFDX toolchain

### Cross-Platform Features

- **Unified Test Reports**: Aggregate results across all platforms
- **Parallel Execution**: Run tests on multiple platforms simultaneously
- **Asset Validation**: Verify metadata files before platform-specific testing
- **Performance Benchmarking**: Compare visualization performance across platforms

## Benefits

✅ **Platform Agnostic**: Test assets work across all platforms
✅ **Scalable Architecture**: Easy to add new platforms and test types
✅ **Real-World Testing**: Comprehensive metadata files mirror production complexity
✅ **Maintainable**: Single source of truth for test data
✅ **Developer Friendly**: Clear separation between assets and platform logic
✅ **CI/CD Ready**: Supports automated testing across environments
