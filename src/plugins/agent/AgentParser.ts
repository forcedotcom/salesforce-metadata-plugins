/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Agent Script Parser
 *
 * Reads a `.agent` file, runs the AgentScript parser (JS-only browser
 * bundle — runs fine in Node and avoids any WASM/tree-sitter setup), and
 * extracts a JSON-safe overview graph (meta box + start_agent + subagents)
 * for the webview to render.
 *
 * Doing the parse on the host keeps the heavy AgentScript parser out of the
 * webview bundle, so it boots fast and `getPluginData` doesn't time out — the
 * webview only ships React Flow + dagre and renders the pre-built JSON graph.
 */

import {
  IMetadataParser,
  MetadataFileInfo,
  IPlatformContext,
  ILogger,
  ITelemetry,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
  type SelectableNode,
} from '@salesforce/metadata-core-sdk';
import { agentSelectableNodes } from './agentSelectionGraph.js';
// Official AgentScript parser (public npm package). The default entry uses
// the pure-TS `parser-javascript` backend — no WASM, no native bindings, no
// async init — so it runs fine in the Node extension host. It accepts both
// v66 (`subagent`) and the deprecated v65 (`topic`) keywords; `start_agent`
// is unchanged across versions.
import { parse } from '@sf-agentscript/agentforce';
import { AgentScriptData } from './types/AgentScriptData.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';
import { astToOverviewGraph } from './extract/ast-to-graph.js';

/**
 * LSP severity values: 1=Error, 2=Warning, 3=Info, 4=Hint. Only severity 1
 * blocks visualization — warnings/info/hints are non-fatal.
 */
const LSP_SEVERITY_ERROR = 1;

/**
 * Extract basename from a file path without importing Node's `path` module.
 * Handles both `/` and `\` separators.
 */
function basename(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath;
}

/**
 * Format diagnostics into a single-line summary for the thrown error message.
 * Each entry shows `Line L:C — message [code]` with 1-based positions (LSP
 * positions are zero-based; humans read 1-based). The first few errors are
 * inlined; the rest are summarized as "(+N more)" so a flood of cascading
 * errors doesn't produce an unreadable wall of text.
 */
function formatErrorSummary(diagnostics: unknown): string {
  // The parser's public type is `readonly Diagnostic[]`, but defend against
  // any shape — older parser builds and recovery paths have been observed
  // to return `undefined` or an iterable. Coerce to a plain array first so
  // the .filter below never blows up.
  const list: unknown[] = Array.isArray(diagnostics)
    ? diagnostics
    : diagnostics && typeof (diagnostics as Iterable<unknown>)[Symbol.iterator] === 'function'
      ? Array.from(diagnostics as Iterable<unknown>)
      : [];
  const errors = list.filter(
    (d): d is Record<string, unknown> =>
      !!d && typeof d === 'object' && (d as Record<string, unknown>).severity === LSP_SEVERITY_ERROR
  );
  const MAX = 5;
  const head = errors.slice(0, MAX).map((d) => {
    const range = d.range as { start?: { line?: unknown; character?: unknown } } | undefined;
    const line = typeof range?.start?.line === 'number' ? range.start.line + 1 : 1;
    const col = typeof range?.start?.character === 'number' ? range.start.character + 1 : 1;
    const code = typeof d.code === 'string' ? ` [${d.code}]` : '';
    const message = typeof d.message === 'string' ? d.message : String(d.message ?? '');
    return `Line ${line}:${col} — ${message}${code}`;
  });
  const overflow = errors.length > MAX ? ` (+${errors.length - MAX} more)` : '';
  return head.join('; ') + overflow;
}

export class AgentParser implements IMetadataParser<AgentScriptData> {
  private platformContext?: IPlatformContext;
  private logger?: ILogger;
  private telemetry?: ITelemetry;

  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
    this.logger = context.logger.createChild('AgentParser');
    this.telemetry = context.telemetry.createChild({ component: 'AgentParser' });
  }

  async parse(filePath: string, _versionInfo: VersionInfo): Promise<AgentScriptData> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('AgentParser not initialized with platform context')
        .build();
    }

    const ctx = this.platformContext;
    const log = this.logger ?? ctx.logger.createChild('AgentParser');
    const telemetry = this.telemetry ?? ctx.telemetry.createChild({ component: 'AgentParser' });
    // Basename is retained for the ErrorBuilder `context` (host-side error
    // chrome shows it to the user) but is intentionally NEVER shipped in a
    // telemetry event — `.agent` filenames are customer-authored and can
    // reveal product / feature names.
    const fileName = basename(filePath);

    return telemetry.withSpan(
      'agent.parse',
      async (span) => {
        try {
          const readResult = await ctx.fileSystem.readFile(filePath);
          if (!readResult.success || !readResult.data) {
            throw ErrorBuilder.create()
              .category(ErrorCategory.Dependency)
              .message(`Failed to read agent file: ${readResult.error?.message ?? 'unknown error'}`)
              .context({ fileName })
              .build();
          }

          const source = readResult.data;
          // Defensive guard: `IFileSystem.readFile` is typed to return string
          // data, but if a host violates that contract we'd rather throw a
          // clear Parsing error than feed a non-string into `parse()` (whose
          // diagnostics wouldn't be meaningful for a raw type mismatch).
          if (typeof source !== 'string') {
            throw ErrorBuilder.create()
              .category(ErrorCategory.Parsing)
              .message('Agent file content is not a string')
              .context({ fileName })
              .build();
          }
          span.setAttribute('sourceLength', String(source.length));
          const doc = parse(source);

          // A script with parse errors must fail the plugin — there's no useful
          // visualization to show, and silently rendering a possibly-empty graph
          // hides the real problem from the user. The host surfaces this as a
          // plugin error in the webview chrome.
          if (doc.hasErrors) {
            const summary = formatErrorSummary(doc.diagnostics);
            const errorCount = Array.isArray(doc.diagnostics)
              ? doc.diagnostics.filter(
                  (d): d is Record<string, unknown> =>
                    !!d &&
                    typeof d === 'object' &&
                    (d as Record<string, unknown>).severity === LSP_SEVERITY_ERROR
                ).length
              : 0;
            telemetry.sendEvent('agent.parse_error', { pluginId: 'agent' }, { errorCount });
            throw ErrorBuilder.create()
              .category(ErrorCategory.Parsing)
              .message(`Agent script has parse errors: ${summary}`)
              .context({ fileName, errorSummary: summary })
              .build();
          }

          const graph = astToOverviewGraph(doc.ast, source);

          const subagentCount = graph.nodes.filter((n) => n.data.nodeType === 'subagent').length;

          // Requirement 1.2 — agent complexity. `subagentCount` is the only
          // shape metric we emit; anything richer (node/edge counts, start-agent
          // presence, source length) belongs in the webview layer or not at all.
          span.setAttribute('subagentCount', String(subagentCount));

          // Requirement 4.3 — parse reliability. The AgentScript parser
          // accepts a file without error yet the graph builder can still
          // produce an empty or incomplete diagram if the source uses
          // syntax the extractor hasn't caught up with (new top-level
          // keywords, renamed collections, etc). Two shapes count as
          // silent failures:
          //   - `empty`     — only the meta node was produced (no
          //                   `start_agent`, no `subagent`/`topic`)
          //   - `no_edges`  — multiple nodes but zero connecting edges
          // A rise in either signal means the extractor is falling
          // behind the syntax. `reason` is a fixed low-cardinality string
          // so it's safe on the properties dimension.
          const edgeCount = graph.edges.length;
          const nodeCount = graph.nodes.length;
          let incompleteReason: 'empty' | 'no_edges' | undefined;
          if (nodeCount <= 1) {
            incompleteReason = 'empty';
          } else if (edgeCount === 0) {
            incompleteReason = 'no_edges';
          }
          if (incompleteReason) {
            telemetry.sendEvent(
              'agent.parse_incomplete',
              { pluginId: 'agent', reason: incompleteReason },
              { nodeCount, edgeCount, subagentCount }
            );
            log.warn(
              `Agent parse produced ${incompleteReason} diagram (nodes=${nodeCount}, edges=${edgeCount})`
            );
          }

          telemetry.sendEvent('agent.parse_complete', { pluginId: 'agent' }, { subagentCount });

          log.info(`Parsed agent file (subagentCount=${subagentCount})`);

          return {
            filePath,
            graph,
          };
        } catch (error) {
          log.error('Error parsing agent file:', error);
          if (isPluginError(error)) {
            throw error;
          }
          throw ErrorBuilder.fromError(ErrorCategory.Parsing, error, { fileName }).build();
        }
      },
      { pluginId: 'agent' }
    );
  }

  /**
   * Mirror the meta info node's label — read from the same `config:` block
   * the visualizer renders (`agent_label` ↦ `developer_name` ↦ filename
   * basename).
   */
  extractMetadataInfo(data: AgentScriptData): MetadataFileInfo | null {
    const metaNode = data.graph?.nodes.find((n) => n.data.nodeType === 'meta');
    return metaNode?.data.label ? { label: metaNode.data.label } : null;
  }

  /**
   * SelectionGraph (vibe-edit): project the subagent nodes into the normalized
   * selectable-node contract. Delegates to the shared projection so the ids
   * match the `data-mv-id` the webview renders on each subagent node.
   */
  getSelectableNodes(data: AgentScriptData): SelectableNode[] {
    return agentSelectableNodes(data);
  }
}
