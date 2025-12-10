# Development Guide

This document provides guidance on development workflows, automation tools, and best practices for the Salesforce Metadata Visualizer Plugins library.

### Installation

**Important:** Build order is critical - SDK must be built first!

```bash
# 1. Build SDK first (required dependency)
cd ../salesforce-metadata-visualizer
npm run build:core-sdk

# 2. Install plugins dependencies
cd ../salesforce-metadata-plugins
npm install

# 3. Build the plugins library
npm run build

# Watch mode for development
npm run watch
```

### Development Workflow

1. **Build SDK first**: `cd ../salesforce-metadata-visualizer && npm run build:core-sdk`
2. Make code changes in the `src/` directory
3. The TypeScript compiler will automatically recompile (if using `npm run watch`)
4. Run `npm run build` to create distributable files in `dist/`
5. **Rebuild framework and extension** to test changes:
   ```bash
   cd ../salesforce-metadata-visualizer
   npm run build:framework
   npm run build:visualizer
   ```
6. Test changes using the parent extension (press F5 in VS Code)

---

## Development Automation

### Automation & Best Practices

To ensure code quality and consistency, this repository employs several automated checks:

- **Commit Messages**: Must follow [Conventional Commits](https://www.conventionalcommits.org/) (e.g., `feat(flow): new node type`, `fix: parsing error`).
- **Pre-commit**: Automatically runs `eslint --fix` and `prettier --write` on staged files.
- **Pre-push**: Automatically runs unit tests to prevent broken code from being pushed.

### Available npm Scripts

```bash
# Build
npm run build          # Compile TypeScript to dist/
npm run watch          # Watch mode for development
npm run clean          # Remove dist/ directory

# Testing
npm test               # Run Jest tests with coverage
npm run test:watch     # Run tests in watch mode

# Code Quality
npm run lint           # Run ESLint on source files
npm run lint:fix       # Auto-fix linting issues
npm run format         # Format code with Prettier
npm run format:check   # Check code formatting
npm run typecheck      # Run TypeScript type checking

# Pre-publish
npm run prepublishOnly # Runs lint + test + build before publishing
```

### Linting (ESLint)

**Configuration:** `eslint.config.mjs` (ESLint 9 flat config format)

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

This ensures code quality before pushing to remote. To skip (use sparingly):

```bash
git push --no-verify
```

---

## Running Tests

### Unit Tests (Jest)

Unit tests use Jest and run in a Node.js environment with VSCode API mocked.

**Configuration:** `jest.config.js`

**Run tests:**

```bash
npm test                      # Run tests with coverage
npm run test:watch            # Watch mode
npm test -- --verbose         # Verbose output
```

**Coverage reports:**

- Terminal: Summary after test run
- HTML: `coverage/index.html`
- LCOV: `coverage/lcov.info`

## Code Quality

### Type Checking

TypeScript strict mode is enabled. Always run type checking before committing:

```bash
npm run typecheck
```

**Configuration:** `tsconfig.json`

## Automated Pre-commit Checks

This repository uses Husky and lint-staged to automatically run checks on every commit:

- **Linter** (`eslint --fix`)
- **Prettier** (`prettier --write`)

These checks run automatically when you commit. If they fail, the commit will be blocked.

**To bypass pre-commit hooks** (use sparingly, e.g., for WIP commits):

```bash
git commit --no-verify -m "Your commit message"
```

**Manual verification:**

To manually run all checks before committing:

```bash
npm run lint && npm run typecheck && npm test
```

Or use the pre-publish script:

```bash
npm run prepublishOnly
```

---

## Current Status: POC Phase

### ⚠️ Important: This is POC Code

This codebase is currently in **Proof of Concept (POC) phase**. The automation setup is intentionally lenient to allow for rapid development and experimentation.

### POC Linter Settings

**Relaxed Rules (currently WARN/OFF, not ERROR):**

- `@typescript-eslint/no-explicit-any` - Using `any` type
- `@typescript-eslint/no-unused-vars` - Unused variables (warnings only)
- `@typescript-eslint/no-floating-promises` - Unhandled promises
- `@typescript-eslint/ban-types` - Problematic types

**Disabled Safety Checks:**

- `@typescript-eslint/no-unsafe-assignment`
- `@typescript-eslint/no-unsafe-member-access`
- `@typescript-eslint/no-unsafe-call`
- `@typescript-eslint/require-await`

**Note**: These would be enabled/made stricter as we move towards production

### POC Test Coverage

**Current state:**

- ⚠️ Tests are placeholder stubs (always pass)
- ⚠️ Coverage thresholds are commented out

---

## Moving to Production

When transitioning from POC to production-ready code, follow these steps:

### 1. Tighten Linter Rules

Update `.eslintrc.json`:

```json
{
  "rules": {
    // Change from "warn" to "error"
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/no-unused-vars": "error",
    "@typescript-eslint/no-floating-promises": "error",
    "@typescript-eslint/ban-types": "error",

    // Re-enable safety checks
    "@typescript-eslint/no-unsafe-assignment": "warn",
    "@typescript-eslint/no-unsafe-member-access": "warn",
    "@typescript-eslint/no-unsafe-call": "warn",
    "@typescript-eslint/require-await": "warn"
  }
}
```

### 2. Replace Placeholder Tests

For each visualizer, add comprehensive tests:

### 3. Enable Coverage Thresholds

Update `jest.config.js` (Example):

```javascript
coverageThreshold: {
  global: {
    branches: 70,      // Start with 70% and increase over time
    functions: 70,
    lines: 80,
    statements: 80,
  },
},
```

### 4. Fix Type Safety Issues

- Replace all `any` types with proper types
- Add explicit return types to functions
- Handle all promise rejections
- Remove unsafe type assertions

---

## Best Practices

### 1. TypeScript Best Practices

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

### 2. Error Handling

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

### 3. Adding a New Visualizer

1. Create directory structure:

```bash
src/visualizers/mytype/
├── __tests__/
│   └── MyTypeParser.test.ts
├── types/
│   └── MyTypeMetadata.ts
├── MyTypeParser.ts
├── MyTypeRenderer.ts
└── MyTypeVisualizer.ts
```

2. Implement BaseParser, BaseRenderer, BaseVisualizer
3. Add tests
4. Register in `src/index.ts`
5. Update documentation

---

## Troubleshooting

### Common Issues

**1. Build errors:**

```bash
# Ensure SDK is built first
cd ../salesforce-metadata-visualizer
npm run build:core-sdk

# Then clean and rebuild plugins
cd ../salesforce-metadata-plugins
npm run clean
npm install
npm run build
```

**2. Test failures:**

```bash
# Run in watch mode for debugging
npm run test:watch

# Run specific test file
npm test -- ObjectParser.test.ts
```

**3. VSCode mock issues:**

```bash
# Check that vscode mock is properly configured
cat src/__mocks__/vscode.ts
```
