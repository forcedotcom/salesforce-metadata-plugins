/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow metadata parser.
 *
 * Reads a `.flow-meta.xml` source through the platform file system and builds a
 * `FlowModel` — synthetic Start/End bookends, one node per element, branch-aware
 * connectors (decision outcomes, loop branches, wait events, fault paths),
 * categorized Toolbox resources, Start configuration, and 264 canvas groups.
 * Layout/collapse are the renderer's concern; this stays a pure XML → model map.
 */

import {
  IMetadataParser,
  IPlatformContext,
  ILogger,
  ITelemetry,
  MetadataFileInfo,
  SalesforceXMLParser,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
  type SelectableNode,
} from '@salesforce/metadata-core-sdk';
import { flowSelectableNodes } from './flowSelectionGraph.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';
import {
  FlowChoice,
  FlowConstant,
  FlowFormula,
  FlowModel,
  FlowNamedResource,
  FlowVariable,
} from './types/FlowData.js';
import { FLOW_END, FLOW_START } from './parser/flowLabels.js';
import { XmlValue, arr, bool, num, str } from './parser/xmlPrimitives.js';
import { collectGroups } from './parser/groups.js';
import { collectResources } from './parser/resources.js';
import { readCanvasMode, readStartConfig, startDetails } from './parser/startConfig.js';
import { collectNodes } from './parser/nodes.js';
import { EdgeBuilder, wireElementEdges, wireStartEdges } from './parser/edges.js';

const START_ID = FLOW_START;
const END_ID = FLOW_END;

/**
 * Extract basename from a file path without importing Node's `path` module.
 * The basename is retained for local error `context` (host-side error chrome
 * shows it to the user) but is intentionally NEVER shipped in a telemetry
 * event — `.flow-meta.xml` filenames are customer-authored and can reveal
 * product / feature names.
 */
function basename(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath;
}

export class FlowParser implements IMetadataParser<FlowModel> {
  private context?: IPlatformContext;
  private logger?: ILogger;
  private telemetry?: ITelemetry;

  setPlatformContext(context: IPlatformContext): void {
    this.context = context;
    this.logger = context.logger.createChild('FlowParser');
    this.telemetry = context.telemetry.createChild({ component: 'FlowParser' });
  }

  async parse(filePath: string, versionInfo: VersionInfo): Promise<FlowModel> {
    const fileName = basename(filePath);
    if (!this.context) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('FlowParser is not initialized with platform context')
        .context({ fileName })
        .build();
    }

    const ctx = this.context;
    const log = this.logger ?? ctx.logger.createChild('FlowParser');
    const telemetry = this.telemetry ?? ctx.telemetry.createChild({ component: 'FlowParser' });

    return telemetry.withSpan(
      'flow.parse',
      async (span) => {
        try {
          const read = await ctx.fileSystem.readFile(filePath);
          if (!read.success || typeof read.data !== 'string') {
            throw ErrorBuilder.create()
              .category(ErrorCategory.Dependency)
              .message(`Failed to read flow file: ${read.error?.message ?? fileName}`)
              .context({ fileName })
              .build();
          }
          span.setAttribute('sourceLength', String(read.data.length));

          const model = buildModel(read.data, filePath, versionInfo ?? ({} as VersionInfo));

          const nodeCount = model.nodes.length;
          const edgeCount = model.edges.length;
          const decisionCount = model.metadata.decisionCount;
          const elementCount = model.nodes.filter(
            (n) => n.kind !== 'start' && n.kind !== 'end'
          ).length;

          // Shape metrics for the completed parse. Counts only — no
          // customer-authored labels or ids ever land in telemetry.
          span.setAttribute('nodeCount', String(nodeCount));
          span.setAttribute('edgeCount', String(edgeCount));
          span.setAttribute('decisionCount', String(decisionCount));

          // Parse reliability: a flow that only produced a Start node is
          // legitimate for ApprovalWorkflow etc., but worth tracking so a
          // regression in the element extractor doesn't hide behind that
          // exception. `reason` is a fixed low-cardinality string.
          if (elementCount === 0) {
            telemetry.sendEvent(
              'flow.parse_incomplete',
              { pluginId: 'flow', reason: 'no_elements' },
              { nodeCount, edgeCount }
            );
            log.warn(
              `Flow parse produced no authored elements (nodes=${nodeCount}, edges=${edgeCount})`
            );
          }

          telemetry.sendEvent(
            'flow.parse_complete',
            { pluginId: 'flow' },
            { nodeCount, edgeCount, decisionCount, elementCount }
          );

          log.info(
            `Parsed flow (nodes=${nodeCount}, edges=${edgeCount}, decisions=${decisionCount})`
          );

          return model;
        } catch (error) {
          if (isPluginError(error)) {
            telemetry.sendEvent('flow.parse_error', { pluginId: 'flow' }, {});
            throw error;
          }
          telemetry.sendEvent('flow.parse_error', { pluginId: 'flow' }, {});
          const message = error instanceof Error ? error.message : String(error);
          throw ErrorBuilder.create()
            .category(ErrorCategory.Parsing)
            .message(message)
            .context({ fileName })
            .build();
        }
      },
      { pluginId: 'flow' }
    );
  }

  validate(_data: FlowModel) {
    // A flow with only a Start node is legitimate — e.g. ApprovalWorkflow
    // process types carry their logic in approval metadata rather than flow
    // elements. Render whatever we have; the canvas handles the Start-only case.
    return { valid: true, errors: [], warnings: [] };
  }

  /**
   * Derive the Flow's display label from already-parsed data. The parser puts
   * the source `<label>` (falling back to `<fullName>`/filename) into
   * `data.label`, so we can return it without re-reading the file.
   */
  extractMetadataInfo(data: FlowModel): MetadataFileInfo | null {
    const label = typeof data.label === 'string' ? data.label.trim() : '';
    return label ? { label } : null;
  }

  /**
   * Vibe-edit contribution: project the parsed flow into normalized selectable
   * nodes (elements + Orchestrator stage steps). Delegates entirely to the pure
   * `flowSelectionGraph` module so the ids emitted here stay byte-identical to
   * the `data-mv-id`s the canvas cards render.
   */
  getSelectableNodes(data: FlowModel): SelectableNode[] {
    return flowSelectableNodes(data);
  }
}

function buildModel(source: string, filePath: string, versionInfo: VersionInfo): FlowModel {
  const parser = new SalesforceXMLParser();
  const parsed = parser.parse<{ Flow?: Record<string, unknown> }>(source);
  if (!parsed.Flow || typeof parsed.Flow !== 'object') {
    throw ErrorBuilder.create()
      .category(ErrorCategory.Parsing)
      .message('Invalid flow file: missing <Flow> root element')
      .context({ fileName: basename(filePath) })
      .build();
  }
  const flow = parsed.Flow;

  // The flow's display name, used as the Start node's title (Flow Builder shows
  // the flow name on the Start element, not the literal words "Flow Start").
  const flowLabel =
    str(flow.label) ?? (filePath.split('/').pop() ?? 'Flow').replace(/\.flow-meta\.xml$/, '');

  // First pass: one node per authored element. Reserve Start/End so mintable
  // end nodes never collide with real element ids.
  const { nodes, knownIds, sawCoordinates } = collectNodes(flow, [START_ID, END_ID]);

  // Synthetic Start bookend, anchored to the flow's <start> coords when present.
  const startEl = flow.start as Record<string, unknown> | undefined;
  const startConfig = readStartConfig(startEl);
  nodes.unshift({
    id: START_ID,
    kind: 'start',
    label: flowLabel,
    typeLabel: 'Start',
    metaTypeLabel: 'Start',
    details: startDetails(str(flow.processType), startConfig),
    autoLabel: false,
    locationX: num(startEl?.locationX),
    locationY: num(startEl?.locationY),
  });

  // Second + third passes: element connectors, then Start fan-out. EdgeBuilder
  // owns per-branch End node minting so terminal branches don't collide.
  const builder = new EdgeBuilder(knownIds, nodes, END_ID);
  wireElementEdges(flow, builder);
  wireStartEdges(flow, nodes, builder, START_ID);
  const edges = builder.edges;

  const variables: FlowVariable[] = arr(flow.variables as XmlValue)
    .map((v) => v as Record<string, unknown>)
    .filter((v) => str(v.name))
    .map((v) => ({
      name: str(v.name)!,
      dataType: str(v.dataType) ?? 'String',
      isCollection: bool(v.isCollection),
      isInput: bool(v.isInput),
      isOutput: bool(v.isOutput),
    }));

  const formulas: FlowFormula[] = arr(flow.formulas as XmlValue)
    .map((f) => f as Record<string, unknown>)
    .filter((f) => str(f.name))
    .map((f) => ({
      name: str(f.name)!,
      dataType: str(f.dataType),
      expression: str(f.expression),
    }));

  const constants: FlowConstant[] = arr(flow.constants as XmlValue)
    .map((c) => c as Record<string, unknown>)
    .filter((c) => str(c.name))
    .map((c) => ({
      name: str(c.name)!,
      dataType: str(c.dataType),
      value: str(c.value),
    }));

  const choices: FlowChoice[] = [
    ...arr(flow.choices as XmlValue)
      .map((c) => c as Record<string, unknown>)
      .filter((c) => str(c.name))
      .map((c) => ({ name: str(c.name)!, dataType: str(c.dataType), kind: 'choice' as const })),
    ...arr(flow.dynamicChoiceSets as XmlValue)
      .map((c) => c as Record<string, unknown>)
      .filter((c) => str(c.name))
      .map((c) => ({ name: str(c.name)!, dataType: str(c.dataType), kind: 'dynamic' as const })),
  ];

  const textTemplates: FlowNamedResource[] = arr(flow.textTemplates as XmlValue)
    .map((t) => t as Record<string, unknown>)
    .filter((t) => str(t.name))
    .map((t) => ({
      name: str(t.name)!,
      detail: bool(t.isViewedAsPlainText) ? 'Plain text' : 'Rich text',
    }));

  // Canvas stages (Flow Orchestrator, with `<stageSteps>`) surface as nodes on
  // the diagram; only the resource-only variant (classic <stages>) belongs in
  // the Toolbox stage list.
  const stages: FlowNamedResource[] = arr(flow.stages as XmlValue)
    .map((s) => s as Record<string, unknown>)
    .filter((s) => str(s.name) && !arr(s.stageSteps as XmlValue).length)
    .map((s) => ({ name: str(s.name)!, detail: str(s.label) }));

  // Groups: gated `ALC_GENERIC_GROUP` (GA 264). The upstream metadata tag isn't
  // finalized, so read from candidate containers and also back-fill membership
  // from each element's own group pointer (readGroupId).
  const groups = collectGroups(flow, nodes);

  // Toolbox resources, categorized + synthesized the way Flow Builder does.
  const resources = collectResources(flow, formulas, constants, choices, textTemplates, stages);

  return {
    flowName: (filePath.split('/').pop() ?? 'Flow').replace(/\.flow-meta\.xml$/, ''),
    label: flowLabel,
    processType: str(flow.processType),
    status: str(flow.status),
    description: str(flow.description),
    apiVersion: str(flow.apiVersion) ?? versionInfo.sourceApiVersion ?? versionInfo.packageVersion,
    interviewLabel: str(flow.interviewLabel),
    canvasMode: readCanvasMode(flow),
    start: startConfig,
    nodes,
    edges,
    variables,
    formulas,
    constants,
    choices,
    textTemplates,
    stages,
    resources,
    groups,
    hasDesignerCoordinates: sawCoordinates,
    sourceXml: source,
    sourcePath: filePath,
    metadata: {
      nodeCount: nodes.length,
      edgeCount: edges.length,
      decisionCount: nodes.filter((n) => n.kind === 'decision').length,
    },
  };
}
