/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Test-only caller for payload-only plugins (flowintent, devopscenter). The visualizer's
 * `showVisualizerData` / `updateVisualizerData` commands are hidden and take
 * the caller's extension id, so only another installed extension can call them,
 * as Flow Jam does. The VS Code lane loads this one with
 * `--extensionDevelopmentPath`.
 *
 * The spec writes the request to `<workspace>/.e2e/request.json`
 * (`{ pluginId, data }`), runs a command from the palette, and reads the
 * visualizer's reply from `<workspace>/.e2e/result.json`.
 *
 * This is CommonJS on purpose: the one `.cjs` file in an ESM repo. The VS Code
 * extension host loads it, not a Node script. CommonJS loads on every host that
 * matches `engines.vscode`. ESM needs host support. Without it `activate` never
 * runs, and the only symptom is a 60s `result.json` timeout in the spec.
 */
const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');

function e2eDir() {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    throw new Error('payload-caller: no workspace folder');
  }
  return path.join(folder.uri.fsPath, '.e2e');
}

function readRequest() {
  return JSON.parse(fs.readFileSync(path.join(e2eDir(), 'request.json'), 'utf8'));
}

/** The spec only needs success or the failure: a success drops ids and the token. */
function writeResult(result) {
  const reply = result?.ok ? { ok: true } : (result ?? { ok: false, code: 'no_result' });
  fs.writeFileSync(path.join(e2eDir(), 'result.json'), JSON.stringify(reply));
}

/** A throw would leave no result file: the spec would poll to a timeout and see nothing. */
function writeThrown(error) {
  try {
    writeResult({ ok: false, code: 'threw', message: String(error) });
  } catch {
    // no workspace folder: nowhere to write
  }
}

/** The last successful show: its `renderId` and private `updateToken`. */
let render;

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('e2e.payloadCaller.show', async () => {
      try {
        const { pluginId, data } = readRequest();
        const result = await vscode.commands.executeCommand('sf.metadata.viz.showVisualizerData', {
          callerId: context.extension.id,
          pluginId,
          data,
        });
        render = result?.ok ? result : undefined;
        writeResult(result);
      } catch (error) {
        writeThrown(error);
      }
    }),
    vscode.commands.registerCommand('e2e.payloadCaller.update', async () => {
      try {
        if (!render) {
          writeResult({ ok: false, code: 'no_render' });
          return;
        }
        const { data } = readRequest();
        const result = await vscode.commands.executeCommand(
          'sf.metadata.viz.updateVisualizerData',
          {
            renderId: render.renderId,
            updateToken: render.updateToken,
            data,
          }
        );
        writeResult(result);
      } catch (error) {
        writeThrown(error);
      }
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
