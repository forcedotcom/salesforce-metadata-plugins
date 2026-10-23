/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Tests for the VS Code lane's version pins. Run with `npm run test:scripts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import process from 'node:process';
import {
  coreExtensionSpec,
  requestedCoreExtVersion,
  requestedServicesExtVersion,
  requestedVSCodeVersion,
  servicesExtensionSpec,
} from '../setup/versions.ts';

const ID = 'salesforce.salesforcedx-vscode-core';
const SERVICES_ID = 'salesforce.salesforcedx-vscode-services';

test('VS Code version falls back to stable when unset or empty', () => {
  delete process.env.E2E_VSCODE_VERSION;
  assert.equal(requestedVSCodeVersion(), 'stable');
  process.env.E2E_VSCODE_VERSION = '';
  assert.equal(requestedVSCodeVersion(), 'stable');
  process.env.E2E_VSCODE_VERSION = '  ';
  assert.equal(requestedVSCodeVersion(), 'stable');
});

test('VS Code version uses the pin', () => {
  process.env.E2E_VSCODE_VERSION = '1.143.0';
  assert.equal(requestedVSCodeVersion(), '1.143.0');
  delete process.env.E2E_VSCODE_VERSION;
});

test('core extension is the bare id when unset or empty', () => {
  delete process.env.E2E_CORE_EXT_VERSION;
  assert.equal(requestedCoreExtVersion(), undefined);
  assert.equal(coreExtensionSpec(ID), ID);
  process.env.E2E_CORE_EXT_VERSION = '';
  assert.equal(coreExtensionSpec(ID), ID);
});

test('core extension is id@version when pinned', () => {
  process.env.E2E_CORE_EXT_VERSION = ' 68.2.0 ';
  assert.equal(coreExtensionSpec(ID), `${ID}@68.2.0`);
  delete process.env.E2E_CORE_EXT_VERSION;
});

test('services extension is the bare id when unset or empty', () => {
  delete process.env.E2E_SERVICES_EXT_VERSION;
  assert.equal(requestedServicesExtVersion(), undefined);
  assert.equal(servicesExtensionSpec(SERVICES_ID), SERVICES_ID);
  process.env.E2E_SERVICES_EXT_VERSION = '';
  assert.equal(servicesExtensionSpec(SERVICES_ID), SERVICES_ID);
});

test('services extension is id@version when pinned', () => {
  process.env.E2E_SERVICES_EXT_VERSION = ' 68.2.0 ';
  assert.equal(servicesExtensionSpec(SERVICES_ID), `${SERVICES_ID}@68.2.0`);
  delete process.env.E2E_SERVICES_EXT_VERSION;
});
