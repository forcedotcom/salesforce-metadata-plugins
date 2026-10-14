/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — the real-parse render-payload builder.
 *
 * For each file-based plugin it asks the real web adapter's engine to parse a
 * committed metadata fixture (`engine.getParsedMetadata`, the production parse
 * path, with this checkout's parsers) and returns the `PLUGIN_DATA_RESPONSE`
 * envelope the parent page replays. The metadata fixtures are committed
 * baselines; the parsers are live production code, so a parser change can shift
 * a render outcome without touching a fixture (a deliberate trade-off for
 * parser→UI integration realism). Each plugin's primary `@render` test pins the
 * key fields of this payload, so such a change fails there on the payload first,
 * not only on the UI.
 */
import path from 'node:path';
import { engineResponse, METADATA_ROOT } from '../helpers/host.js';
import type { MockResponse } from '../../shared/host-contract.js';

/** Plugins whose render payload is produced by parsing a committed file. */
export type FilePluginId = 'schema' | 'flexipage' | 'agent' | 'flow' | 'permissionset';

/**
 * Default trigger file per plugin, relative to `fixtures/metadata/<id>/`. The
 * shared suites use it; per-variant `@render` tests pass their own.
 */
const PRIMARY: Record<FilePluginId, string> = {
  schema: 'objects/SchemaTestA__c/SchemaTestA__c.object-meta.xml',
  flexipage: 'Account_Record_Page.flexipage-meta.xml',
  agent: 'Support_Bot.agent',
  flow: 'Route_Support_Case.flow-meta.xml',
  permissionset: 'Sales_Manager.permissionset-meta.xml',
};

/**
 * Run the engine over a committed fixture and return the
 * `PLUGIN_DATA_RESPONSE.payload` envelope (`context.kind === 'file'`).
 *
 * `fixture` is relative to `fixtures/metadata/<id>/`; it defaults to the
 * plugin's primary fixture.
 */
export async function buildPayload(
  pluginId: FilePluginId,
  fixture: string = PRIMARY[pluginId]
): Promise<MockResponse> {
  const filePath = path.join(METADATA_ROOT, pluginId, fixture);
  return engineResponse(filePath, `${pluginId}:${path.basename(filePath)}`);
}
