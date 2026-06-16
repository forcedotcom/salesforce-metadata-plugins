/**
 * Copyright (c) 2025, Salesforce, Inc.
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
  ValidationResult,
  IPlatformContext,
  ILogger,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
// Official AgentScript parser (public npm package). The default entry uses
// the pure-TS `parser-javascript` backend — no WASM, no native bindings, no
// async init — so it runs fine in the Node extension host. It accepts both
// v66 (`subagent`) and the deprecated v65 (`topic`) keywords; `start_agent`
// is unchanged across versions.
import { parse } from '@sf-agentscript/agentforce';
import { AgentScriptData } from './types/AgentScriptData.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';
import { astToOverviewGraph } from './extract/ast-to-graph.js';

export class AgentParser implements IMetadataParser<AgentScriptData> {
  private platformContext?: IPlatformContext;
  private logger?: ILogger;

  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
    this.logger = context.logger.createChild('AgentParser');
  }

  async parse(filePath: string, _versionInfo: VersionInfo): Promise<AgentScriptData> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('AgentParser not initialized with platform context')
        .build();
    }

    const log = this.logger ?? this.platformContext.logger.createChild('AgentParser');

    try {
      const readResult = await this.platformContext.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Failed to read agent file: ${readResult.error?.message ?? 'unknown error'}`)
          .context({ filePath })
          .build();
      }

      const source = readResult.data;
      // `parse()` never throws — it returns a Document with diagnostics. A
      // non-string source still reaches the official parser, which surfaces
      // the failure via diagnostics rather than an exception.
      if (typeof source !== 'string') {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Parsing)
          .message('Agent file content is not a string')
          .context({ filePath })
          .build();
      }
      const doc = parse(source);
      const graph = astToOverviewGraph(doc.ast);

      log.info(
        `Parsed agent file ${filePath} (nodes=${graph.nodes.length}, edges=${graph.edges.length}, errors=${doc.hasErrors})`
      );

      return {
        filePath,
        graph,
        hasErrors: doc.hasErrors,
      };
    } catch (error) {
      log.error(`Error parsing agent file ${filePath}:`, error);
      if (isPluginError(error)) {
        throw error;
      }
      throw ErrorBuilder.fromError(ErrorCategory.Parsing, error, { filePath }).build();
    }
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

  validate?(data: AgentScriptData): ValidationResult {
    return {
      valid: !data.hasErrors,
      errors: data.hasErrors ? ['Agent script contains parse errors'] : [],
      warnings: [],
    };
  }
}
