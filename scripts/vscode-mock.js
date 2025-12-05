/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Standalone VS Code mock for preview script (no jest dependency)
 */

const mockFn = () => () => {};

module.exports = {
  Uri: {
    file: (path) => ({ fsPath: path, scheme: 'file', path }),
    parse: (uri) => ({ fsPath: uri, scheme: 'file', path: uri }),
  },

  window: {
    showInformationMessage: mockFn(),
    showErrorMessage: mockFn(),
    showWarningMessage: mockFn(),
    createOutputChannel: () => ({
      appendLine: mockFn(),
      append: mockFn(),
      show: mockFn(),
      dispose: mockFn(),
    }),
    createWebviewPanel: mockFn(),
  },

  workspace: {
    getConfiguration: () => ({
      get: mockFn(),
      update: mockFn(),
      has: mockFn(),
    }),
    workspaceFolders: [],
    fs: {
      readFile: mockFn(),
      writeFile: mockFn(),
    },
  },

  commands: {
    registerCommand: mockFn(),
    executeCommand: mockFn(),
  },

  ViewColumn: {
    One: 1,
    Two: 2,
    Three: 3,
    Active: -1,
    Beside: -2,
  },

  WebviewPanelSerializer: mockFn(),
  ExtensionContext: mockFn(),
  Position: mockFn(),
  Range: mockFn(),
  Selection: mockFn(),
  TextDocument: mockFn(),
  TextEditor: mockFn(),
  WorkspaceEdit: mockFn(),
};
