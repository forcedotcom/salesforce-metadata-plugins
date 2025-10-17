# Development Guide

This document provides guidance on development workflows, automation tools, and best practices for the Salesforce Metadata Visualizer Plugins library.

## Table of Contents

- [Getting Started](#getting-started)
- [Development Automation](#development-automation)
- [Running Tests](#running-tests)
- [Code Quality](#code-quality)
- [Current Status: POC Phase](#current-status-poc-phase)
- [Moving to Production](#moving-to-production)
- [Best Practices](#best-practices)

---

## Getting Started

### Prerequisites

- Node.js 18.x or higher
- npm 8.x or higher
- salesforce-metadata-visualizer framework (peer dependency)

### Installation

```bash
# Install dependencies
npm install

# Build the library
npm run build

# Watch mode for development
npm run watch
```

### Development Workflow

1. Make code changes in the `src/` directory
2. The TypeScript compiler will automatically recompile (if using `npm run watch`)
3. Run `npm run build` to create distributable files in `dist/`
4. Test changes using the parent extension

---

## Development Automation

This project includes several automation tools to improve code quality and development speed:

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

The project uses **ESLint 9** with flat config system, TypeScript support, and Prettier integration.

**Configuration:** `eslint.config.mjs` (ESLint 9 flat config format)

**Run linting:**
```bash
npm run lint          # Check for issues
npm run lint:fix      # Auto-fix issues
```

**Key features:**
- **ESLint 9 Flat Config:** Modern configuration system for better performance
- **Copyright Header Enforcement:** Automatically checks for required copyright headers in all files
- **Jest Padding Rules:** Enforces spacing around test blocks for better readability
- **TypeScript Integration:** Full TypeScript support via typescript-eslint

**Common rules:**
- `no-console`: Allowed (useful for debugging)
- `no-debugger`: Error (remove before committing)
- `@typescript-eslint/no-explicit-any`: Warning (try to avoid)
- `@typescript-eslint/no-unused-vars`: Warning (unused parameters prefixed with _ are allowed)
- `prefer-const`: Error (use const when possible)
- `header/header`: Error (enforces copyright headers on all files)

### Code Formatting (Prettier)

Prettier is configured to automatically format code consistently.

**Configuration:** `.prettierrc.json`

**Run formatting:**
```bash
npm run format        # Format all files
npm run format:check  # Check if files are formatted
```

**Settings:**
- Print width: 100 characters
- Single quotes for strings
- 2 spaces for indentation
- Semicolons required
- Trailing commas in ES5 style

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

Automatically runs before each push:
1. Unit tests with `--bail` flag (stops on first failure)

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

**Important:** The `pretest` script automatically builds the parent `salesforce-metadata-visualizer` SDK before running tests. This ensures:
- Proper module resolution for `salesforce-metadata-visualizer/sdk` imports
- Accurate coverage collection for all plugin files
- Fresh SDK build if parent files have changed

**Test location:**
- `src/visualizers/**/__tests__/**/*.test.ts` - Test files
- `src/__mocks__/vscode.ts` - VSCode API mock

**Coverage reports:**
- Terminal: Summary after test run
- HTML: `coverage/index.html`
- LCOV: `coverage/lcov.info`

**Test structure:**
```
src/
├── visualizers/
│   ├── object/
│   │   ├── __tests__/
│   │   │   └── ObjectParser.test.ts
│   │   ├── ObjectParser.ts
│   │   ├── ObjectRenderer.ts
│   │   └── ObjectVisualizer.ts
│   ├── flow/
│   │   ├── __tests__/
│   │   │   └── FlowParser.test.ts
│   │   └── ...
```

---

## Code Quality

### Type Checking

TypeScript strict mode is enabled. Always run type checking before committing:

```bash
npm run typecheck
```

**Configuration:** `tsconfig.json`

**Key settings:**
- `strict: true` - All strict type checking options enabled
- `types: ["node", "vscode", "jest"]` - Available type definitions
- `module: "Node16"` - Modern Node.js module resolution

### Before Committing

Ensure all checks pass:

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

**Relaxed Rules (currently WARN, not ERROR):**
- `@typescript-eslint/no-explicit-any` - Using `any` type
- `@typescript-eslint/no-unused-vars` - Unused variables (warnings only)
- `@typescript-eslint/no-floating-promises` - Unhandled promises
- `@typescript-eslint/ban-types` - Problematic types

**Disabled Safety Checks:**
- `@typescript-eslint/no-unsafe-assignment`
- `@typescript-eslint/no-unsafe-member-access`
- `@typescript-eslint/no-unsafe-call`
- `@typescript-eslint/require-await`

### POC Test Coverage

**Current state:**
- ✅ Test infrastructure is set up
- ⚠️ Tests are placeholder stubs (always pass)
- ⚠️ Coverage thresholds are commented out
- ⚠️ No meaningful test assertions yet

**Example placeholder test:**
```typescript
it('should have placeholder test for file pattern validation', () => {
  // TODO: Test that parser correctly identifies .object-meta.xml files
  expect(true).toBe(true);  // Always passes!
});
```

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

**Example - ObjectParser.test.ts (Production-ready):**

```typescript
import { ObjectParser } from '../ObjectParser';

describe('ObjectParser', () => {
  let parser: ObjectParser;

  beforeEach(() => {
    parser = new ObjectParser();
  });

  describe('canHandle', () => {
    it('should accept .object-meta.xml files', () => {
      expect(parser.canHandle('Account.object-meta.xml')).toBe(true);
      expect(parser.canHandle('CustomObject__c.object-meta.xml')).toBe(true);
    });

    it('should reject non-object files', () => {
      expect(parser.canHandle('Account.flow-meta.xml')).toBe(false);
      expect(parser.canHandle('test.txt')).toBe(false);
    });
  });

  describe('parse', () => {
    it('should parse valid object XML', async () => {
      const xml = `<?xml version="1.0"?>
        <CustomObject xmlns="http://soap.sforce.com/2006/04/metadata">
          <label>Test Object</label>
          <pluralLabel>Test Objects</pluralLabel>
        </CustomObject>`;
      
      const result = await parser.parse(xml);
      
      expect(result.label).toBe('Test Object');
      expect(result.pluralLabel).toBe('Test Objects');
    });

    it('should throw error for invalid XML', async () => {
      const invalidXml = '<invalid>xml';
      
      await expect(parser.parse(invalidXml)).rejects.toThrow();
    });

    it('should parse fields correctly', async () => {
      const xml = `<?xml version="1.0"?>
        <CustomObject xmlns="http://soap.sforce.com/2006/04/metadata">
          <fields>
            <fullName>TestField__c</fullName>
            <type>Text</type>
            <length>100</length>
          </fields>
        </CustomObject>`;
      
      const result = await parser.parse(xml);
      
      expect(result.fields).toHaveLength(1);
      expect(result.fields[0].fullName).toBe('TestField__c');
      expect(result.fields[0].type).toBe('Text');
    });
  });
});
```

### 3. Enable Coverage Thresholds

Update `jest.config.js`:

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

### 4. Add Test Cases for All Visualizers

Each visualizer should have tests for:

**Parser Tests:**
- File pattern matching
- Valid XML parsing
- Invalid XML error handling
- Edge cases (empty fields, special characters, etc.)
- Different metadata variations

**Renderer Tests:**
- HTML generation
- Data transformation
- Error states
- Empty state handling

**Visualizer Tests:**
- Integration between parser and renderer
- Plugin registration
- Configuration handling

### 5. Fix Type Safety Issues

- Replace all `any` types with proper types
- Add explicit return types to functions
- Handle all promise rejections
- Remove unsafe type assertions

---

## Best Practices

### 1. Parent SDK Dependency

The plugins depend on the parent `salesforce-metadata-visualizer` SDK for core types and utilities:

**Development Setup:**
- Linked via `"salesforce-metadata-visualizer": "file:../salesforce-metadata-visualizer"` in `package.json`
- The `pretest` script automatically builds the parent SDK before running tests
- TypeScript `paths` mapping in `tsconfig.json` resolves SDK types during compilation and coverage

**When SDK Changes:**
- If you modify the parent SDK, run `npm test` in plugins repo to use the updated version
- The `pretest` hook ensures the SDK is always up-to-date before testing
- Watch mode (`test:watch`) will not rebuild parent automatically

### 2. Plugin Architecture

Each visualizer should follow this structure:

```typescript
// Parser: Handles XML parsing
export class ObjectParser extends BaseParser<ObjectMetadata> {
  canHandle(fileName: string): boolean {
    return fileName.endsWith('.object-meta.xml');
  }

  async parse(xmlContent: string): Promise<ObjectMetadata> {
    // Parse XML and return structured data
  }
}

// Renderer: Generates visualization HTML
export class ObjectRenderer extends BaseRenderer<ObjectMetadata> {
  render(data: ObjectMetadata): string {
    // Generate HTML visualization
  }
}

// Visualizer: Ties parser and renderer together
export class ObjectVisualizer extends BaseVisualizer<ObjectMetadata> {
  constructor() {
    super(new ObjectParser(), new ObjectRenderer());
  }
}
```

### 2. TypeScript Best Practices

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

### 3. Error Handling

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

### 4. Testing Strategy

**What to Test:**
- ✅ Public APIs and interfaces
- ✅ Business logic and transformations
- ✅ Error handling and edge cases
- ✅ Integration between components

**What NOT to Test:**
- ❌ Private implementation details
- ❌ Third-party library internals
- ❌ Simple getters/setters

### 5. Adding a New Visualizer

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
3. Add tests with placeholder TODOs
4. Register in `src/index.ts`
5. Update documentation

### 6. Peer Dependencies

This library has peer dependencies on:
- `salesforce-metadata-visualizer` - Framework
- `vscode` - VSCode API

Always test changes with the parent extension to ensure compatibility.

---

## Troubleshooting

### Common Issues

**1. Build errors:**
```bash
npm run clean
npm install
npm run build
```

**2. Type errors from framework:**
```bash
# Ensure framework is up to date
cd ../salesforce-metadata-visualizer
npm install
npm run build
```

**3. Test failures:**
```bash
# Run in watch mode for debugging
npm run test:watch

# Run specific test file
npm test -- ObjectParser.test.ts
```

**4. VSCode mock issues:**
```bash
# Check that vscode mock is properly configured
cat src/__mocks__/vscode.ts
```

---

## Resources

- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [ESLint Rules](https://eslint.org/docs/rules/)
- [Prettier Options](https://prettier.io/docs/en/options.html)
- [Salesforce Metadata API](https://developer.salesforce.com/docs/atlas.en-us.api_meta.meta/api_meta/)

---

## Contributing

1. Follow the plugin architecture pattern
2. Write tests for new visualizers
3. Update type definitions
4. Run quality checks before committing:
   ```bash
   npm run lint && npm run typecheck && npm test
   ```
5. Create meaningful commit messages

### Commit Message Convention

Follow conventional commits:

```
feat(object): add support for record types
fix(flow): handle missing decision elements
docs: update development guide
test(permissionset): add comprehensive parser tests
refactor(flexipage): simplify component rendering
```

---

## Getting Help

- Review existing visualizer implementations for patterns
- Check test files for usage examples
- Consult framework documentation
- Ask questions in team chat

Remember: We're moving from POC to production. Every commit should improve code quality! 🚀

