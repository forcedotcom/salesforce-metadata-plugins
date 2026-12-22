/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-plugin-prettier';
import header from '@tony.ganchev/eslint-plugin-header';
import jest from 'eslint-plugin-jest';
import globals from 'globals';

const HEADER_RULE = [
  'error',
  'block',
  [
    '*',
    ' * Copyright (c) 2026, Salesforce, Inc.',
    ' * All rights reserved.',
    ' * Licensed under the BSD 3-Clause license.',
    ' * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause',
    ' *',
  ],
];

export default tseslint.config(
  // Base configs
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // Global settings
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'vendor/**',
      '.vscode-test/**',
      '**/webview/**',
      '**/ui/**', // Ignore React UI directories (compiled by Vite)
      'src/__mocks__/**',
      'commitlint.config.js',
      'scripts/**/*.js', // Ignore ESM scripts
    ],
  },

  // TypeScript config files (vite.config.ts, etc.)
  {
    files: ['vite.config.ts', '*.config.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 2020,
        sourceType: 'module',
      },
      globals: { ...globals.node },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      prettier,
      header,
    },
    rules: {
      'prettier/prettier': 'error',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          args: 'after-used',
        },
      ],
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      'no-console': 'off',
      'header/header': HEADER_RULE,
    },
  },

  // JavaScript config files (vite.config.js, etc.) - Node.js environment
  {
    files: ['vite.config.js', '*.config.js'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    plugins: {
      prettier,
      header,
    },
    rules: {
      'prettier/prettier': 'error',
      'no-console': 'off',
      'header/header': HEADER_RULE,
    },
  },

  {
    files: ['**/*.ts'],
    ignores: ['vite.config.ts', '**/*.config.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: './tsconfig.json',
        ecmaVersion: 2020,
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      prettier,
      header,
    },
    rules: {
      'prettier/prettier': 'error',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          args: 'after-used',
        },
      ],
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-misused-promises': 'warn',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
      'no-console': 'off',
      'no-debugger': 'error',
      'prefer-const': 'error',
      'no-var': 'error',
      eqeqeq: ['error', 'always'],
      curly: ['error', 'all'],
      complexity: 'off',
      'max-lines-per-function': 'off',
      'max-depth': 'off',
      'header/header': HEADER_RULE,
    },
  },

  // Raw HTML / code sinks: metadata is untrusted, so non-UI source must not parse strings as
  // HTML or code. (`ui/` is ignored by lint; src/__tests__/noRawHtmlSinks.test.ts scans it.)
  // createPluginApp.tsx is the one exception: it escapes every value with `escapeHtml`.
  {
    files: ['src/**/*.ts'],
    ignores: ['**/__tests__/**', '**/*.test.ts'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]',
          message: 'Do not write HTML strings; render through React.',
        },
        {
          selector: 'AssignmentExpression[left.property.value=/^(innerHTML|outerHTML)$/]',
          message: 'Do not write HTML strings; render through React.',
        },
        {
          selector:
            "CallExpression[callee.property.name='setAttribute'][arguments.0.value=/^(srcdoc|on.*)$/i]",
          message: 'Do not set srcdoc or event-handler attributes from strings.',
        },
      ],
    },
  },

  // Test files with Jest rules
  {
    files: ['**/__tests__/**/*.ts', '**/*.test.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: null, // Disable type-aware linting for test files
        ecmaVersion: 2020,
        sourceType: 'module',
      },
    },
    plugins: {
      jest,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      'jest/padding-around-after-all-blocks': 'error',
      'jest/padding-around-after-each-blocks': 'error',
      'jest/padding-around-before-all-blocks': 'error',
      'jest/padding-around-before-each-blocks': 'error',
      'jest/padding-around-describe-blocks': 'error',
      'jest/padding-around-test-blocks': 'error',
    },
  },

  // E2E test files: base plugins and rules. The Playwright block below adds the
  // restrictions and is the one that picks each lane's tsconfig.
  {
    files: ['platforms/e2e/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: [
          './platforms/e2e/playwright/tsconfig.json',
          './platforms/e2e/electron/tsconfig.json',
        ],
        ecmaVersion: 2020,
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      prettier,
      header,
    },
    rules: {
      'prettier/prettier': 'error',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          args: 'after-used',
        },
      ],
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      'no-console': 'off',
      'header/header': HEADER_RULE,
    },
  },

  // Playwright e2e files: the web lane and the VS Code (Electron) lane, each with its own tsconfig
  {
    files: [
      'platforms/e2e/playwright/**/*.ts',
      'platforms/e2e/shared/**/*.ts',
      'platforms/e2e/electron/**/*.ts',
    ],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: [
          './platforms/e2e/playwright/tsconfig.json',
          './platforms/e2e/electron/tsconfig.json',
        ],
        ecmaVersion: 2022,
        sourceType: 'module',
      },
    },
    rules: {
      // The coverage gate counts tagged tests from `playwright --list`, which
      // can't see a skip inside a test body. No test may be skipped, marked
      // fixme/fail, or narrowed with `only`: fix or delete it. The selectors
      // match the member name on any object, so `testInfo.skip()`,
      // `test.info().skip()`, `t.skip`, `test['skip']` and `const { skip } = test`
      // are all caught, not just a literal `test.skip`.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'MemberExpression[property.name=/^(skip|fixme|fail|only)$/]',
          message: 'skip/fixme/fail/only hide missing e2e coverage. Fix or delete the test.',
        },
        {
          selector: 'MemberExpression[computed=true][property.value=/^(skip|fixme|fail|only)$/]',
          message: 'skip/fixme/fail/only hide missing e2e coverage. Fix or delete the test.',
        },
        {
          selector: 'ObjectPattern > Property[key.name=/^(skip|fixme|fail|only)$/]',
          message: 'Do not pull skip/fixme/fail/only out of an object: they hide missing coverage.',
        },
        {
          // Repo convention (CLAUDE.md): relative imports carry the `.js` extension.
          // tsc and the loaders accept it either way, so nothing else enforces it.
          selector:
            'ImportDeclaration[source.value=/^\\.{1,2}\\/(?!.*\\.(js|json|css|mjs)$)/], ExportNamedDeclaration[source.value=/^\\.{1,2}\\/(?!.*\\.(js|json|css|mjs)$)/], ExportAllDeclaration[source.value=/^\\.{1,2}\\/(?!.*\\.(js|json|css|mjs)$)/]',
          message: 'Relative imports need the .js extension (e.g. ./support.js).',
        },
        {
          // `return;` as the test body's own statement (or inside an `if` in it)
          // quits the test green without checking anything.
          selector:
            "CallExpression[callee.name='test'] > ArrowFunctionExpression > BlockStatement > ReturnStatement[argument=null]",
          message:
            'A test must not return early: it would pass without asserting. Fix or delete it.',
        },
        {
          selector:
            "CallExpression[callee.name='test'] > ArrowFunctionExpression > BlockStatement > IfStatement ReturnStatement[argument=null]",
          message:
            'A test must not return early: it would pass without asserting. Fix or delete it.',
        },
      ],
    },
  },

  // Playwright web e2e Node scripts (serve.mjs, coverage.mjs)
  {
    files: ['platforms/e2e/playwright/*.mjs'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },

  // Test-only VS Code extension for the Electron lane: CommonJS, because the
  // extension host loads it (the one deliberate CJS file; see its header)
  {
    files: ['platforms/e2e/electron/payload-caller/**/*.cjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    plugins: {
      prettier,
      header,
    },
    rules: {
      'prettier/prettier': 'error',
      'no-console': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      'header/header': HEADER_RULE,
    },
  },

  // CI scripts (.github/scripts, labels.mjs): Node ESM
  {
    files: ['.github/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },

  // Scripts files (not included in tsconfig.json)
  {
    files: ['scripts/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: null, // Disable type-aware linting for scripts
        ecmaVersion: 2020,
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      prettier,
      header,
    },
    rules: {
      'prettier/prettier': 'error',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          args: 'after-used',
        },
      ],
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      'no-console': 'off',
      'header/header': HEADER_RULE,
    },
  }
);
