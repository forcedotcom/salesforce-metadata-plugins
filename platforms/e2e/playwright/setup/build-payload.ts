/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — the real-parse render-payload builder.
 *
 * For each file-based plugin it instantiates that plugin's real parser, points
 * it at the committed metadata fixture through a Node platform context, and
 * returns the `PLUGIN_DATA_RESPONSE` envelope the mock host will replay. The
 * metadata fixtures are committed baselines; the parsers are live production
 * code, so a parser change can shift a render outcome without touching a
 * fixture (a deliberate trade-off for parser→UI integration realism). Each
 * plugin's primary `@render` test pins the key fields of this payload, so such
 * a change fails there on the payload first, not only on the UI.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaParser } from '../../../../src/plugins/schema/SchemaParser';
import { FlexipageVisualizer } from '../../../../src/plugins/flexipage/FlexipageVisualizer';
import { AgentParser } from '../../../../src/plugins/agent/AgentParser';
import { FlowParser } from '../../../../src/plugins/flow/FlowParser';
import { PermissionSetParser } from '../../../../src/plugins/permissionset/PermissionSetParser';
import { createNodePlatformContext } from './node-platform-context';
import type { MockResponse } from '../../shared/host-contract';

/** Plugins whose render payload is produced by parsing a committed file. */
export type FilePluginId = 'schema' | 'flexipage' | 'agent' | 'flow' | 'permissionset';

type NodeContext = ReturnType<typeof createNodePlatformContext>;

/** Minimal shape common to every plugin parser. */
interface Parser {
  parse(filePath: string, versionInfo: unknown): Promise<unknown>;
  /**
   * The nodes the vibe-edit selection layer can target. Every file-based
   * parser implements it; the real host forwards the result on the
   * `PLUGIN_DATA_RESPONSE`, and the UI shows its select toggle only when the
   * array is non-empty (`isVibeEditAvailable`).
   */
  getSelectableNodes(data: unknown): unknown[];
}

const METADATA_ROOT = path.resolve(fileURLToPath(new URL('../fixtures/metadata', import.meta.url)));
const VERSION = { sourceApiVersion: '63.0' };

interface PluginSpec {
  /**
   * Default trigger file, relative to `fixtures/metadata/<id>/`. The shared
   * suites use it; per-variant `@render` tests pass their own.
   */
  primary: string;
  /** Root the parser's `findFiles` globs from (only schema needs a real root). */
  workspaceRoot: string;
  /**
   * Return a parser wired to `ctx` and ready to `parse()`. Most plugins expose
   * a bare parser; flexipage goes through its visualizer's `initialize()` so
   * the UEM transformer gets registered the same way the framework does it.
   */
  getParser(ctx: NodeContext): Promise<Parser>;
}

/** Attach a platform context to a bare parser and hand it back. */
const wire = (parser: { setPlatformContext(ctx: NodeContext): void }, ctx: NodeContext): Parser => {
  parser.setPlatformContext(ctx);
  return parser as unknown as Parser;
};

const SPECS: Record<FilePluginId, PluginSpec> = {
  schema: {
    primary: 'objects/SchemaTestA__c/SchemaTestA__c.object-meta.xml',
    workspaceRoot: path.join(METADATA_ROOT, 'schema'),
    getParser: async (ctx) => wire(new SchemaParser() as never, ctx),
  },
  flexipage: {
    primary: 'Account_Record_Page.flexipage-meta.xml',
    workspaceRoot: path.join(METADATA_ROOT, 'flexipage'),
    // Flexipage parses through a UEM transformer that only registers when the
    // visualizer is initialized — so drive the real visualizer, not a bare parser.
    getParser: async (ctx) => {
      const visualizer = new FlexipageVisualizer();
      await visualizer.initialize(ctx);
      return visualizer.parser as unknown as Parser;
    },
  },
  agent: {
    primary: 'Support_Bot.agent',
    workspaceRoot: path.join(METADATA_ROOT, 'agent'),
    getParser: async (ctx) => wire(new AgentParser() as never, ctx),
  },
  flow: {
    primary: 'Route_Support_Case.flow-meta.xml',
    workspaceRoot: path.join(METADATA_ROOT, 'flow'),
    getParser: async (ctx) => wire(new FlowParser() as never, ctx),
  },
  permissionset: {
    primary: 'Sales_Manager.permissionset-meta.xml',
    workspaceRoot: path.join(METADATA_ROOT, 'permissionset'),
    getParser: async (ctx) => wire(new PermissionSetParser() as never, ctx),
  },
};

/**
 * Run a plugin's real parser over a committed fixture and return the
 * `PLUGIN_DATA_RESPONSE.payload` envelope (`context.kind === 'file'`).
 *
 * `fixture` is relative to `fixtures/metadata/<id>/`; it defaults to the
 * plugin's primary fixture.
 */
export async function buildPayload(
  pluginId: FilePluginId,
  fixture: string = SPECS[pluginId].primary
): Promise<MockResponse> {
  const spec = SPECS[pluginId];
  const filePath = path.join(METADATA_ROOT, pluginId, fixture);
  const parser = await spec.getParser(createNodePlatformContext(spec.workspaceRoot));
  const data = await parser.parse(filePath, VERSION);
  return {
    data,
    context: { kind: 'file', filePath, fileName: path.basename(filePath) },
    fileId: `${pluginId}:${path.basename(filePath)}`,
    // Carry the selectable nodes the way the real host does, so the bundle's
    // vibe-edit select toggle lights up on render (see expectVibeEditToggle in specs/support.ts).
    selectableNodes: parser.getSelectableNodes(data),
  };
}
