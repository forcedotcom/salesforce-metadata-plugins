# Developers Guide

This comprehensive guide covers development workflows, testing, code quality automation, and best practices for the Salesforce Metadata Visualizer Plugins library.

## 🚀 Quick Start

### Prerequisites

```bash
# 1. Build SDK first (This is only needed till we have SDK lib published to registry)
cd ./salesforce-metadata-visualizer
npm run build:core-sdk

# 2. Install plugins dependencies
cd ./salesforce-metadata-plugins
npm install

# 3. Setup VS Code extension (one-time)
# Needs the `code` CLI on PATH (VS Code: Command Palette -> "Shell Command: Install 'code' command in PATH")
npm run vs:platform setup <path/to/extension.vsix>
```

### Daily Development Workflow

```bash
# Complete development workflow (build + sync + watchers + VS Code launch)
npm run vs:dev

# Or launch with specific workspace
npm run vs:dev ~/path/to/salesforce-project
```

### E2E Testing

```bash
# VS Code lane: real VS Code, needs a VSIX with your plugins (see E2E_TESTING.md)
E2E_VSIX=/path/to/extension.vsix npm run test:e2e:vscode
```

## 📖 Table of Contents

- [Development Workflows](#development-workflows)
- [VS Code Platform Integration](#vs-code-platform-integration)
- [Testing](#testing)
- [Code Quality & Automation](#code-quality--automation)
- [Available Commands](#available-commands)
- [Directory Structure](#directory-structure)
- [Best Practices](#best-practices)
- [Troubleshooting](#troubleshooting)

## Development Workflows

### Initial Setup

```bash
# One-time setup (installs the extension from a VSIX)
npm run vs:platform setup <path/to/extension.vsix>
```

### Daily Development

```bash
# Complete development workflow
npm run vs:dev
# This automatically:
# - Builds all plugins (TypeScript + React)
# - Syncs to VS Code extension
# - Starts TypeScript watcher
# - Starts React watcher
# - Starts plugin sync watcher
# - Launches VS Code with current directory
```

### Manual Commands

```bash
# Build plugins manually
npm run build

# Sync all plugins to extension
npm run vs:sync

# Sync specific plugins only
npm run vs:sync-plugin flow object

# Watch TypeScript compilation
npm run watch

# Watch React apps
npm run watch:react

# Clean all installations
npm run vs:clean
```

## VS Code Platform Integration

### Unified Architecture

The VS Code platform provides a unified development and testing environment:

- **Shared VSIX**: one VSIX you supply (build it in the visualizer repo with `npm run package:visualizer`, or download a release)
- **Direct Sync**: No VSIX repacking - plugins sync directly to installed extensions (10x faster)
- **Hot Reload**: Changes reflect in seconds, not minutes

### Development Experience

The `npm run vs:dev` command provides an integrated development experience:

1. **Builds all plugins** - TypeScript compilation + React apps
2. **Syncs to extension** - Direct file copy to installed extension
3. **Starts watchers** - Monitors changes and auto-syncs
4. **Launches VS Code** - Opens with development environment

### Hot Reload Features

- **TypeScript changes** - Auto-compiled and synced to extension
- **React changes** - Auto-built and synced to extension
- **Plugin changes** - Selective sync of only changed plugins

## Testing

### Unit Tests (Jest)

Unit tests use Jest and run in a Node.js environment with VSCode API mocked.

**Configuration:** `jest.config.js`

**Run tests:**

```bash
npm test                      # Run tests with coverage
npm run test:watch            # Watch mode
npm run test:unit             # Coverage with test pattern
npm test -- --verbose         # Verbose output

# Run specific plugin tests
npm run test:flexipage
npm run test:flow
npm run test:object
npm run test:permissionset
```

**Script tests:** `npm run test:scripts` runs the `node:test` tests for `.github/scripts` and the VS Code lane setup. It needs Node >= 22.6 locally, because it uses `node --experimental-strip-types`. CI uses the latest Node 22.

**Coverage reports:**

- Terminal: Summary after test run
- HTML: `coverage/index.html`
- LCOV: `coverage/lcov.info`

### E2E Testing

E2E tests run with Playwright. Full guide: [E2E_TESTING.md](./E2E_TESTING.md).

```bash
# Web lane (headless Chromium)
npm run build && npm run test:e2e:web

# VS Code lane: opens a real VS Code window locally (xvfb in CI)
E2E_VSIX=/path/to/extension.vsix npm run test:e2e:vscode
```

The VS Code lane needs a VSIX built with your plugins. Build one in the
visualizer repo (`npm run package:visualizer`) after packing this repo into it.
CI does it for you (`.github/workflows/vscodeE2E.yml`).

### Test Assets

Both e2e lanes use the metadata files in the SFDX project `platforms/e2e/shared/test-data/sfdx-project/` (`force-app/main/default/`):

- **Flows**: Complex flows with decisions, assignments, screens
- **Objects**: Custom objects with fields, validation rules
- **Permission Sets**: CRUD and field-level permissions
- **FlexiPages**: Lightning page layouts with components

## Code Quality & Automation

### Linting (ESLint)

**Configuration:** `eslint.config.js` (ESLint 9 flat config format)

**Run linting:**

```bash
npm run lint          # Check for issues
npm run lint:fix      # Auto-fix issues
```

### Code Formatting (Prettier)

Prettier is configured to automatically format code consistently.

**Configuration:** `.prettierrc.json`

**Run formatting:**

```bash
npm run format        # Format all files
npm run format:check  # Check if files are formatted
```

### Type Checking

TypeScript strict mode is enabled. Always run type checking before committing:

```bash
npm run typecheck
```

**Configuration:** `tsconfig.json`

### Pre-commit Hooks (lint-staged)

**Configuration:** `lint-staged.config.js`

Automatically runs before each commit:

1. ESLint with auto-fix on TypeScript files
2. Prettier formatting on TypeScript, JSON, and Markdown files

**Manual execution:**

```bash
npx lint-staged
```

### Pre-push Hooks

**Configuration:** `.husky/pre-push`

Automatically runs unit tests before pushing to prevent broken code from reaching remote.

**To bypass (use sparingly):**

```bash
git push --no-verify
```

### Commit Messages

Must follow [Conventional Commits](https://www.conventionalcommits.org/) format:

```bash
feat(flow): add new node type support
fix(object): resolve parsing error for custom fields
docs: update development guide
test: add unit tests for permission set parser
```

### Automated Checks

This repository uses Husky and lint-staged to automatically run checks on every commit:

- **Linter** (`eslint --fix`)
- **Prettier** (`prettier --write`)
- **Pre-push tests** (unit tests)

**Manual verification:**

To manually run all checks before committing:

```bash
npm run lint && npm run typecheck && npm test
```

Or use the pre-publish script:

```bash
npm run prepublishOnly
```

## Available Commands

### Primary Commands

| Command                                 | Description                       | Use Case          |
| --------------------------------------- | --------------------------------- | ----------------- |
| `npm run vs:dev [workspace]`            | Complete development workflow     | Daily development |
| `npm run vs:platform setup [file.vsix]` | Install the extension from a VSIX | One-time setup    |

### Build Commands

| Command                    | Description                            | Use Case              |
| -------------------------- | -------------------------------------- | --------------------- |
| `npm run build`            | Build all plugins (TypeScript + React) | Manual builds         |
| `npm run build:react-apps` | Build React applications only          | React-specific builds |
| `npm run watch`            | Watch TypeScript compilation           | Development           |
| `npm run watch:react`      | Watch React app compilation            | Development           |
| `npm run clean`            | Remove dist/ directory                 | Clean builds          |

### VS Code Platform Commands

| Command                            | Description                                     | Use Case                        |
| ---------------------------------- | ----------------------------------------------- | ------------------------------- |
| `npm run vs:sync`                  | Sync all plugins to extension                   | Manual sync after builds        |
| `npm run vs:sync-plugin <plugins>` | Sync specific plugins only                      | Efficient development iteration |
| `npm run vs:clean`                 | Clean all platform installations                | Reset environment               |
| `npm run vs:e2e`, `vs:e2e:local`   | Aliases of `test:e2e:vscode` (needs `E2E_VSIX`) | VS Code E2E, see E2E_TESTING.md |

### Testing Commands

| Command                      | Description                  | Use Case                |
| ---------------------------- | ---------------------------- | ----------------------- |
| `npm test`                   | Run Jest tests with coverage | CI/CD, verification     |
| `npm run test:watch`         | Run tests in watch mode      | Test development        |
| `npm run test:unit`          | Run unit tests with coverage | Focused testing         |
| `npm run test:flexipage`     | Test FlexiPage plugin        | Plugin-specific testing |
| `npm run test:flow`          | Test Flow plugin             | Plugin-specific testing |
| `npm run test:object`        | Test Object plugin           | Plugin-specific testing |
| `npm run test:permissionset` | Test PermissionSet plugin    | Plugin-specific testing |

### Code Quality Commands

| Command                  | Description                  | Use Case                 |
| ------------------------ | ---------------------------- | ------------------------ |
| `npm run lint`           | Run ESLint on source files   | Code quality checks      |
| `npm run lint:fix`       | Auto-fix linting issues      | Code cleanup             |
| `npm run format`         | Format code with Prettier    | Code formatting          |
| `npm run format:check`   | Check code formatting        | CI/CD verification       |
| `npm run typecheck`      | Run TypeScript type checking | Type safety verification |
| `npm run prepublishOnly` | Run lint + test + build      | Pre-publish verification |

## Directory Structure

```
salesforce-metadata-plugins/
├── platforms/                    # Platform-specific configurations and installations
│   ├── dev/vscode/               # Development environment settings
│   ├── e2e/                      # E2E testing environment
│   │   ├── shared/               # Read by both lanes: cases/, assertions/, payloads/, test-data/sfdx-project/
│   │   ├── playwright/           # Web lane only (browser + real web adapter): specs, helpers, mock-seam/
│   │   └── electron/             # VS Code lane only (Playwright + real VS Code)
│   └── user-dir/                 # Extension installations and user data
│       ├── packages/             # Downloaded VSIX files (gitignored)
│       ├── vscode/               # VS Code extension installation (gitignored)
│       └── user-data/            # VS Code user data (gitignored)
├── scripts/                      # Build and platform management scripts
│   ├── build-react-apps.js     # Build all React UIs
│   ├── watch-react-apps.js     # Watch React UIs for changes
│   ├── vscode-platform.js      # Main VS Code platform management
│   └── watch-plugins.js        # Watch and sync plugin changes
├── src/                          # Source code
│   ├── plugins/                  # Plugin implementations
│   │   ├── agent/                # Agent script plugin
│   │   ├── flexipage/            # FlexiPage (Lightning Page) plugin — UEM-based
│   │   ├── flow/                 # Flow metadata plugin
│   │   └── schema/               # Schema (Object/ERD) plugin
│   ├── shared/                   # Shared bootstrap, UEM types, components, utils
│   ├── __tests__/                # Architecture and index tests
│   └── __mocks__/                # Jest mocks (vscode, rawAsset)
├── dist/                         # Built plugins (gitignored)
├── coverage/                     # Test coverage reports (gitignored)
└── node_modules/                 # Dependencies (gitignored)
```

## Best Practices

### TypeScript Best Practices

```typescript
// ✅ Good: Clear types
interface FieldMetadata {
  fullName: string;
  type: string;
  label?: string;
  required?: boolean;
}

function parseField(fieldXml: any): FieldMetadata {
  return {
    fullName: fieldXml.fullName[0],
    type: fieldXml.type[0],
    label: fieldXml.label?.[0],
    required: fieldXml.required?.[0] === 'true',
  };
}

// ❌ Avoid: Unclear types
function parseField(fieldXml: any): any {
  return fieldXml;
}
```

### Error Handling

```typescript
// ✅ Good
async parse(xmlContent: string): Promise<ObjectMetadata> {
  try {
    const parsed = await parseXML(xmlContent);
    return this.transformToMetadata(parsed);
  } catch (error) {
    throw new ParserError(
      `Failed to parse object metadata: ${error.message}`,
      { cause: error }
    );
  }
}

// ❌ Avoid
async parse(xmlContent: string): Promise<ObjectMetadata> {
  const parsed = await parseXML(xmlContent);
  return this.transformToMetadata(parsed);
}
```

### Adding a New Plugin

1. Create directory structure:

```bash
src/plugins/mytype/
├── __tests__/
│   └── MyTypeParser.test.ts
├── types/
│   └── MyTypeMetadata.ts
├── MyTypeParser.ts
├── MyTypeRenderer.ts
└── MyTypePlugin.ts
```

2. Implement BaseParser, BaseRenderer, BasePlugin interfaces
3. Add comprehensive unit tests
4. Register in `src/index.ts`
5. Add React UI if needed in `src/plugins/mytype/ui/`
6. Test with `npm run vs:dev`

### Code Quality Workflow

1. **Setup once**: `npm run vs:platform setup <path/to/extension.vsix>`
2. **Daily development**: `npm run vs:dev`
3. **Test changes**: `npm run test:e2e:web` (and `npm run test:e2e:vscode` with a VSIX)
4. **Code quality**: `npm run lint && npm run typecheck && npm test`
5. **Format code**: `npm run format`

## Current Status: POC Phase

### ⚠️ Important: This is POC Code

This codebase is currently in **Proof of Concept (POC) phase**. The automation setup is intentionally lenient to allow for rapid development and experimentation.

### POC Linter Settings

**Relaxed Rules (currently WARN/OFF, not ERROR):**

- `@typescript-eslint/no-explicit-any` - Using `any` type
- `@typescript-eslint/no-unused-vars` - Unused variables (warnings only)
- `@typescript-eslint/no-floating-promises` - Unhandled promises
- `@typescript-eslint/ban-types` - Problematic types

**Note**: These would be enabled/made stricter as we move towards production

### POC Test Coverage

**Current state:**

- ⚠️ Some tests are placeholder stubs
- ⚠️ Coverage thresholds are lenient for rapid development

## Troubleshooting

### Common Issues

**1. Extension not installed**

```bash
# Error: No extension found
npm run vs:platform setup <path/to/extension.vsix>
```

**2. Changes not reflecting**

```bash
# Ensure build completed successfully
npm run build

# Manual sync if needed
npm run vs:sync

# For specific plugins
npm run vs:sync-plugin flow object
```

**3. Build errors**

```bash

# Then clean and rebuild plugins
cd ../salesforce-metadata-plugins
npm run clean
npm install
npm run build
```

**4. Test failures**

```bash
# Run in watch mode for debugging
npm run test:watch

# Run specific test file
npm test -- ObjectParser.test.ts
```

**5. No VSIX found**

```bash
# Build one in the visualizer repo (npm run package:visualizer) or download a release, then:
npm run vs:platform setup /path/to/extension.vsix
```

**6. Extension not installed for `vs:dev`**

```bash
# Clean and restart
npm run vs:clean
npm run vs:platform setup /path/to/extension.vsix
```

### Debug Mode

Check extension installation:

```bash
ls -la platforms/user-dir/vscode/
```

Check plugin sync:

```bash
ls -la platforms/user-dir/vscode/*/dist/plugins/
```

Check available plugins:

```bash
ls -la dist/plugins/
```

Check VSCode mock configuration:

```bash
cat src/__mocks__/vscode.ts
```

## Architecture Benefits

### What This Architecture Provides

- ✅ **Unified Infrastructure**: Single VS Code extension installation shared between dev/E2E
- ✅ **Fast Sync**: Direct file copy instead of VSIX repacking (10x faster)
- ✅ **Minimal Commands**: Reduced from 19 to 7 VS Code commands in package.json
- ✅ **Scalable Platform Support**: Ready for web/CLI/mobile platforms
- ✅ **Hot Reload**: TypeScript and React changes sync automatically
- ✅ **Selective Sync**: Only sync plugins that changed
- ✅ **Dynamic Discovery**: No hardcoded plugin names anywhere
- ✅ **Code Quality Automation**: Pre-commit hooks, linting, formatting
- ✅ **Comprehensive Testing**: Unit tests + E2E tests with coverage

The unified platform architecture provides fast feedback loops for both development and testing workflows while maintaining high code quality standards.
