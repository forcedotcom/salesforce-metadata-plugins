/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts?(x)', '**/?(*.)+(spec|test).ts?(x)'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/__tests__/**',
    '!src/**/__mocks__/**',
    '!src/index.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  verbose: true,
  testTimeout: 10000,
  moduleNameMapper: {
    '^@shared/(.*)$': '<rootDir>/src/shared/$1',
    '^vscode$': '<rootDir>/src/__mocks__/vscode.ts',
    '^@salesforce/flow-canvas$': '<rootDir>/src/__mocks__/flowCanvas.ts',
    '\\?raw$': '<rootDir>/src/__mocks__/rawAsset.ts',
    '\\.css$': '<rootDir>/src/__mocks__/styleMock.ts',
    '^@salesforce/metadata-core-sdk/test-helpers$':
      '<rootDir>/node_modules/@salesforce/metadata-core-sdk/src/sdk/utils/test-helpers/index.ts',
    // `@sf-agentscript/*` packages use the `exports` field, which Jest's
    // resolver doesn't fully honor — point each one at its built entry so
    // ts-jest can transform it (see transformIgnorePatterns).
    '^@sf-agentscript/([^/]+)$':
      '<rootDir>/node_modules/@sf-agentscript/$1/dist/index.js',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transformIgnorePatterns: [
    '/node_modules/(?!(@salesforce/metadata-core-sdk|@sf-agentscript/[^/]+)/)',
  ],
  transform: {
    '^.+\\.(ts|js)x?$': [
      'ts-jest',
      {
        tsconfig: {
          esModuleInterop: true,
          allowSyntheticDefaultImports: true,
          allowJs: true,
        },
      },
    ],
  },
};
