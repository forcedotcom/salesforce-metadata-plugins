/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Parser for Flow Jam intent payloads.
 *
 * The FlowIntent plugin is payload-only: it is selected by `pluginId` through
 * the framework's `getVisualizerPluginById` and rendered via `visualizeData`,
 * which routes the typed payload to `parseContent`. The payload is validated
 * with `assertIntentFlow` from `./types` (the single source of truth for the
 * IntentFlow contract). Callers that reach this parser through a file-path
 * entry point hit the throwing `parse` stub — the plugin does not participate
 * in filename-based selection.
 */

import {
  IMetadataParser,
  IPlatformContext,
  ILogger,
  ITelemetry,
  ValidationResult,
} from '@salesforce/metadata-core-sdk';
import { assertIntentFlow, validateIntentFlow, type IntentFlow } from './types/index.js';

/**
 * Project validated input into the exact supported contract. The command host
 * already detached the caller-owned object; this second boundary strips unknown
 * fields and ensures the active render retains only canonical plugin data.
 */
function canonicalizeIntentFlow(flow: IntentFlow): IntentFlow {
  return {
    flowLabel: flow.flowLabel,
    ...(flow.flowDescription === undefined ? {} : { flowDescription: flow.flowDescription }),
    ...(flow.flowType === undefined ? {} : { flowType: flow.flowType }),
    ...(flow.intentSummary === undefined ? {} : { intentSummary: [...flow.intentSummary] }),
    nodes: flow.nodes.map((node) => ({
      id: node.id,
      label: node.label,
      type: node.type,
      ...(node.intent === undefined ? {} : { intent: node.intent }),
    })),
    edges: flow.edges.map((edge) => ({
      from: edge.from,
      to: edge.to,
      ...(edge.label === undefined ? {} : { label: edge.label }),
      ...(edge.kind === undefined ? {} : { kind: edge.kind }),
    })),
    ...(flow.groups === undefined
      ? {}
      : {
          groups: flow.groups.map((group) => ({
            id: group.id,
            description: group.description,
            memberNodeIds: [...group.memberNodeIds],
          })),
        }),
  };
}

export class FlowIntentParser implements IMetadataParser<IntentFlow> {
  private logger?: ILogger;
  private telemetry?: ITelemetry;

  /**
   * Store platform services for later use. Called by the visualizer during
   * `initialize()`. The FlowIntent parse path is pure (payload in, typed data
   * out) so the context is only used for logging, mirroring `FlowParser`.
   */
  setPlatformContext(context: IPlatformContext): void {
    this.logger = context.logger.createChild('FlowIntentParser');
    this.telemetry = context.telemetry?.createChild({ component: 'FlowIntentParser' });
  }

  /**
   * Assert a raw payload against the IntentFlow contract and return the typed
   * value. Sole parse entry point for the plugin — the framework's
   * `visualizeData(raw, 'flowintent')` hands the typed payload here. The
   * contract validator (`assertIntentFlow`) enforces structural shape,
   * referential integrity of edge/group refs, and id uniqueness, throwing with
   * every problem enumerated.
   */
  parseContent(raw: unknown): IntentFlow {
    const span = this.telemetry?.startSpan('flowintent.parse');
    try {
      const flow = canonicalizeIntentFlow(assertIntentFlow(raw));
      span?.setAttribute('statusCode', 'complete');
      span?.setAttribute('nodeCount', flow.nodes.length);
      span?.setAttribute('edgeCount', flow.edges.length);
      this.telemetry?.sendEvent(
        'flowintent.parse.complete',
        {},
        { nodeCount: flow.nodes.length, edgeCount: flow.edges.length }
      );
      this.logger?.info(
        `Parsed intent payload (${flow.nodes.length} nodes, ${flow.edges.length} edges).`
      );
      return flow;
    } catch {
      span?.setAttribute('statusCode', 'invalid_payload');
      span?.recordError(new Error('INVALID_PAYLOAD'));
      this.telemetry?.sendEvent('flowintent.parse.error', { code: 'INVALID_PAYLOAD' });
      throw new Error('Invalid IntentFlow payload.');
    } finally {
      span?.end();
    }
  }

  /**
   * File-path entry point required by {@link IMetadataParser}. The FlowIntent
   * plugin is payload-only and never participates in filename-based selection,
   * so this always throws — call `visualizeData` with the typed payload
   * instead. Kept so the class satisfies the framework's registration
   * signature; a clear error beats a silent misroute if some future caller
   * hits `visualize()` on this plugin.
   */
  async parse(_filePath: string): Promise<IntentFlow> {
    throw new Error('FlowIntent is payload-only; invoke via the by-id in-memory path');
  }

  /**
   * Optional framework validation hook. The engine calls this after parsing
   * and throws if `valid` is false. `parseContent` already asserts, so by the
   * time the engine has a value this passes; it is here to map the vendored
   * validator's rich error objects onto the framework's `string[]`
   * {@link ValidationResult} shape.
   */
  validate(data: IntentFlow): ValidationResult {
    const result = validateIntentFlow(data);
    return {
      valid: result.valid,
      errors: result.errors.map((e) => `${e.path || '(root)'}: ${e.message}`),
      warnings: result.warnings.map((warning) => `${warning.path}: ${warning.message}`),
    };
  }
}
