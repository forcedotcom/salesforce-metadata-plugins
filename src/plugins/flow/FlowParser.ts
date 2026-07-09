/**
 * Copyright (c) 2025, Salesforce, Inc.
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
  SalesforceXMLParser,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import { isPluginError } from '../../shared/utils/isPluginError.js';
import {
  FlowChoice,
  FlowConstant,
  FlowDetailGroup,
  FlowDetailRow,
  FlowEdge,
  FlowFormula,
  FlowGroup,
  FlowModel,
  FlowNamedResource,
  FlowNode,
  FlowNodeKind,
  FlowResource,
  FlowResourceCategory,
  FlowStartConfig,
  FlowVariable,
} from './types/FlowData.js';

const START_ID = 'FLOW_START';
const END_ID = 'FLOW_END';

/**
 * Maps each Flow element container tag to its node kind and the short type
 * word rendered on the node. Order here also defines a stable fallback order
 * when laying out elements that share a depth.
 */
const ELEMENT_TYPES: Array<{
  tag: string;
  kind: FlowNodeKind;
  typeLabel: string;
  metaTypeLabel: string;
}> = [
  { tag: 'screens', kind: 'screen', typeLabel: 'Screen', metaTypeLabel: 'Screen' },
  { tag: 'actionCalls', kind: 'action', typeLabel: 'Action', metaTypeLabel: 'ActionCall' },
  {
    tag: 'assignments',
    kind: 'assignment',
    typeLabel: 'Assignment',
    metaTypeLabel: 'Assignment',
  },
  { tag: 'decisions', kind: 'decision', typeLabel: 'Decision', metaTypeLabel: 'Decision' },
  { tag: 'loops', kind: 'loop', typeLabel: 'Loop', metaTypeLabel: 'Loop' },
  {
    tag: 'recordCreates',
    kind: 'recordCreate',
    typeLabel: 'Create Records',
    metaTypeLabel: 'RecordCreate',
  },
  {
    tag: 'recordLookups',
    kind: 'recordLookup',
    typeLabel: 'Get Records',
    metaTypeLabel: 'RecordLookup',
  },
  {
    tag: 'recordUpdates',
    kind: 'recordUpdate',
    typeLabel: 'Update Records',
    metaTypeLabel: 'RecordUpdate',
  },
  {
    tag: 'recordDeletes',
    kind: 'recordDelete',
    typeLabel: 'Delete Records',
    metaTypeLabel: 'RecordDelete',
  },
  { tag: 'subflows', kind: 'subflow', typeLabel: 'Subflow', metaTypeLabel: 'Subflow' },
  { tag: 'waits', kind: 'wait', typeLabel: 'Wait', metaTypeLabel: 'Wait' },
  {
    tag: 'collectionProcessors',
    kind: 'collectionProcessor',
    typeLabel: 'Collection',
    metaTypeLabel: 'CollectionProcessor',
  },
  { tag: 'transforms', kind: 'transform', typeLabel: 'Transform', metaTypeLabel: 'Transform' },
  {
    tag: 'customErrors',
    kind: 'customError',
    typeLabel: 'Custom Error',
    metaTypeLabel: 'CustomError',
  },
];

type XmlValue = unknown;
const arr = SalesforceXMLParser.arrayify;

function num(value: XmlValue): number | undefined {
  const s = str(value);
  if (s === undefined) {
    return undefined;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

function str(value: XmlValue): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'string') {
    return value.trim() || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object' && '#text' in (value as Record<string, unknown>)) {
    return str((value as Record<string, unknown>)['#text']);
  }
  return undefined;
}

function bool(value: XmlValue): boolean {
  return /^true$/i.test(str(value) ?? '');
}

/** Pulls `<connector><targetReference>` from any element-shaped object. */
function connectorTarget(connector: XmlValue): string | undefined {
  if (!connector || typeof connector !== 'object') {
    return undefined;
  }
  return str((connector as Record<string, unknown>).targetReference);
}

/**
 * Normalizes a decision `<rules>` entry. Standard Salesforce metadata puts
 * `connector`/`label`/`name` directly inside each repeated `<rules>` element,
 * but some hand-authored / legacy files nest them under an extra `<rule>`
 * wrapper. Descend through `.rule` when present so both shapes resolve.
 */
function unwrapRule(rule: XmlValue): Record<string, unknown> {
  if (!rule || typeof rule !== 'object') {
    return {};
  }
  const record = rule as Record<string, unknown>;
  if (record.rule && typeof record.rule === 'object' && !Array.isArray(record.rule)) {
    return record.rule as Record<string, unknown>;
  }
  return record;
}

export class FlowParser implements IMetadataParser<FlowModel> {
  private context?: IPlatformContext;
  private logger?: ILogger;

  setPlatformContext(context: IPlatformContext): void {
    this.context = context;
  }

  async parse(filePath: string, versionInfo: VersionInfo): Promise<FlowModel> {
    if (!this.context) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('FlowParser is not initialized with platform context')
        .context({ filePath })
        .build();
    }
    this.logger = this.context.logger.createChild('FlowParser');

    try {
      const read = await this.context.fileSystem.readFile(filePath);
      if (!read.success || typeof read.data !== 'string') {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Failed to read flow file: ${read.error?.message ?? filePath}`)
          .context({ filePath })
          .build();
      }
      const model = buildModel(read.data, filePath, versionInfo ?? ({} as VersionInfo));
      this.logger.info(
        `Parsed flow ${filePath} (nodes=${model.nodes.length}, edges=${model.edges.length})`
      );
      return model;
    } catch (error) {
      if (isPluginError(error)) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message(message)
        .context({ filePath })
        .build();
    }
  }

  validate(data: FlowModel) {
    const errors: string[] = [];
    const warnings: string[] = [];
    if (data.nodes.filter((n) => n.kind !== 'start' && n.kind !== 'end').length === 0) {
      errors.push('No flow elements found (screens, actions, decisions, etc.)');
    }
    return { valid: errors.length === 0, errors, warnings };
  }
}

function buildModel(source: string, filePath: string, versionInfo: VersionInfo): FlowModel {
  const parser = new SalesforceXMLParser();
  const parsed = parser.parse<{ Flow?: Record<string, unknown> }>(source);
  if (!parsed.Flow || typeof parsed.Flow !== 'object') {
    throw ErrorBuilder.create()
      .category(ErrorCategory.Parsing)
      .message('Invalid flow file: missing <Flow> root element')
      .context({ filePath })
      .build();
  }
  const flow = parsed.Flow;

  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const knownIds = new Set<string>([START_ID, END_ID]);

  // The flow's display name, used as the Start node's title (Flow Builder shows
  // the flow name on the Start element, not the literal words "Flow Start").
  const flowLabel =
    str(flow.label) ?? (filePath.split('/').pop() ?? 'Flow').replace(/\.flow-meta\.xml$/, '');

  let sawCoordinates = false;

  // First pass: materialize a node per element so edge targets can be resolved.
  for (const { tag, kind, typeLabel, metaTypeLabel } of ELEMENT_TYPES) {
    for (const el of arr(flow[tag] as XmlValue)) {
      if (!el || typeof el !== 'object') {
        continue;
      }
      const record = el as Record<string, unknown>;
      const id = str(record.name);
      if (!id) {
        continue;
      }
      knownIds.add(id);
      const locationX = num(record.locationX);
      const locationY = num(record.locationY);
      if (locationX !== undefined && locationY !== undefined) {
        sawCoordinates = true;
      }
      const label = str(record.label) ?? id;
      nodes.push({
        id,
        kind,
        label,
        typeLabel,
        metaTypeLabel,
        detail: deriveDetail(kind, record),
        description: str(record.description),
        details: deriveDetails(kind, record),
        autoLabel: isAutoLabel(id, str(record.label)),
        locationX,
        locationY,
        groupId: readGroupId(record),
      });
    }
  }

  // Synthetic Start bookend. Anchor to the flow's `<start>` coords when present
  // so it lines up with the authored layout.
  const startEl0 = flow.start as Record<string, unknown> | undefined;
  const startConfig = readStartConfig(startEl0);
  nodes.unshift({
    id: START_ID,
    kind: 'start',
    // Title = flow name; subtitle = "Start" (matches Flow Builder's Start
    // element, instead of the redundant "Flow Start" / "FlowStart").
    label: flowLabel,
    typeLabel: 'Start',
    metaTypeLabel: 'Start',
    // Clicking Start opens the standard element inspector with its trigger /
    // schedule / entry-condition config — same panel pattern as every element.
    details: startDetails(str(flow.processType), startConfig),
    autoLabel: false,
    locationX: num(startEl0?.locationX),
    locationY: num(startEl0?.locationY),
  });

  // Each terminal branch gets its OWN end node (Flow Builder shows a distinct
  // red stop per branch), minted on demand. `endSeq` keeps ids unique.
  let endSeq = 0;
  const mintEndNode = (): string => {
    const id = `${END_ID}_${++endSeq}`;
    nodes.push({
      id,
      kind: 'end',
      label: 'End',
      typeLabel: 'End',
      metaTypeLabel: 'End',
      details: [],
      autoLabel: false,
    });
    return id;
  };

  // Resolve a target reference to a real node id. A missing target, or one
  // pointing at "End"/an unknown element, terminates the branch — so we mint a
  // fresh end node for it rather than funneling every branch into one sink.
  const resolve = (target: string | undefined): string =>
    target && knownIds.has(target) ? target : mintEndNode();

  const addEdge = (
    from: string,
    target: string | undefined,
    extra?: Partial<FlowEdge>,
    prepend = false
  ) => {
    const edge: FlowEdge = { from, to: resolve(target), ...extra };
    if (prepend) {
      edges.unshift(edge);
    } else {
      edges.push(edge);
    }
  };

  // Second pass: branch-aware connectors per element kind.
  for (const { tag, kind } of ELEMENT_TYPES) {
    for (const el of arr(flow[tag] as XmlValue)) {
      if (!el || typeof el !== 'object') {
        continue;
      }
      const record = el as Record<string, unknown>;
      const id = str(record.name);
      if (!id) {
        continue;
      }

      // Fault connector applies to most data/action elements.
      const faultTarget = connectorTarget(record.faultConnector);
      if (faultTarget) {
        addEdge(id, faultTarget, { label: 'Fault', isFault: true });
      }

      if (kind === 'decision') {
        for (const rule of arr(record.rules as XmlValue)) {
          const ruleRecord = unwrapRule(rule);
          addEdge(id, connectorTarget(ruleRecord.connector), {
            label: str(ruleRecord.label) ?? str(ruleRecord.name),
          });
        }
        addEdge(id, connectorTarget(record.defaultConnector), {
          label: str(record.defaultConnectorLabel) ?? 'Default Outcome',
          isDefault: true,
        });
        continue;
      }

      if (kind === 'loop') {
        addEdge(id, connectorTarget(record.nextValueConnector), { label: 'For Each' });
        addEdge(id, connectorTarget(record.noMoreValuesConnector), {
          label: 'After Last',
          isDefault: true,
        });
        continue;
      }

      if (kind === 'wait') {
        for (const evt of arr(record.waitEvents as XmlValue)) {
          const evtRecord = evt as Record<string, unknown>;
          addEdge(id, connectorTarget(evtRecord.connector), {
            label: str(evtRecord.label) ?? str(evtRecord.name),
          });
        }
        addEdge(id, connectorTarget(record.defaultConnector), {
          label: 'Default Path',
          isDefault: true,
        });
        continue;
      }

      // Linear elements: a single `<connector>`. If absent, the element is a
      // terminal leaf and flows into the synthetic End node.
      const target = connectorTarget(record.connector);
      addEdge(id, target);
    }
  }

  // Start → entry element. Prefer the explicit `<start><connector>` or legacy
  // `<startElementReference>`. Otherwise (common in autolaunched flows that
  // omit a start node), every element with no incoming edge is an entry point.
  const startEl = flow.start as Record<string, unknown> | undefined;
  const declaredStart = connectorTarget(startEl?.connector) ?? str(flow.startElementReference);
  if (declaredStart) {
    addEdge(START_ID, declaredStart, undefined, /* prepend */ true);
  } else {
    const hasIncoming = new Set(edges.map((e) => e.to));
    const entries = nodes.filter(
      (n) => n.kind !== 'start' && n.kind !== 'end' && !hasIncoming.has(n.id)
    );
    // Prepend so Start edges render first; fall back to the first element if
    // the graph is fully cyclic and nothing has indegree 0.
    const targets =
      entries.length > 0
        ? entries
        : nodes.filter((n) => n.kind !== 'start' && n.kind !== 'end').slice(0, 1);
    for (const entry of targets.reverse()) {
      addEdge(START_ID, entry.id, undefined, true);
    }
  }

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

  const stages: FlowNamedResource[] = arr(flow.stages as XmlValue)
    .map((s) => s as Record<string, unknown>)
    .filter((s) => str(s.name))
    .map((s) => ({ name: str(s.name)!, detail: str(s.label) }));

  // Groups: gated `ALC_GENERIC_GROUP` (GA 264). The upstream metadata tag isn't
  // finalized, so read from candidate containers and also back-fill membership
  // from each element's own group pointer (readGroupId).
  const groups = collectGroups(flow, nodes);

  // Toolbox resources, categorized + synthesized the way Flow Builder does.
  const resources = collectResources(
    flow,
    variables,
    formulas,
    constants,
    choices,
    textTemplates,
    stages
  );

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
    sourcePath: filePath,
    metadata: {
      nodeCount: nodes.length,
      edgeCount: edges.length,
      decisionCount: nodes.filter((n) => n.kind === 'decision').length,
    },
  };
}

/**
 * Create-record elements that auto-store expose a "{Object} from {Label}"
 * single-record variable in the Toolbox (e.g. "Contact from Create Contact").
 */
function autoStoresRecord(tag: string, flow: Record<string, unknown>, out: FlowResource[]): void {
  for (const raw of arr(flow[tag] as XmlValue)) {
    const el = raw as Record<string, unknown>;
    const name = str(el.name);
    if (!name) {
      continue;
    }
    if (str(el.storeOutputAutomatically) === 'false') {
      continue;
    }
    const label = str(el.label) ?? name;
    const object = str(el.object) ?? 'Record';
    out.push({
      name: `${object} from ${label}`,
      category: 'recordOutput',
      dataType: object,
      detail: `from ${label}`,
    });
  }
}

/**
 * Build the Toolbox resource list the way Flow Builder presents it:
 *  - <variables> are sub-categorized by datatype (Apex / collection / record /
 *    primitive) rather than shown as one flat list.
 *  - constants / formulas / choices / textTemplates / stages map directly.
 *  - SYNTHESIZED resources that have no standalone XML but appear in the
 *    Toolbox: each decision rule ("Decision Outcomes") and each element that
 *    stores its output automatically ("Outputs from X", "Y from Create Y").
 */
function collectResources(
  flow: Record<string, unknown>,
  variables: FlowVariable[],
  formulas: FlowFormula[],
  constants: FlowConstant[],
  choices: FlowChoice[],
  textTemplates: FlowNamedResource[],
  stages: FlowNamedResource[]
): FlowResource[] {
  const out: FlowResource[] = [];

  for (const raw of arr(flow.variables as XmlValue)) {
    const v = raw as Record<string, unknown>;
    const name = str(v.name);
    if (!name) {
      continue;
    }
    const dataType = str(v.dataType) ?? 'String';
    const isCollection = bool(v.isCollection);
    const objectType = str(v.objectType); // set when the variable is an SObject
    const ioHint =
      bool(v.isInput) && bool(v.isOutput)
        ? 'In/Out'
        : bool(v.isInput)
          ? 'Input'
          : bool(v.isOutput)
            ? 'Output'
            : undefined;

    let category: FlowResourceCategory;
    let typeLabel = dataType;
    if (dataType === 'Apex') {
      category = 'apexVariable';
      typeLabel = str(v.apexClass) ?? 'Apex';
    } else if (objectType || dataType === 'SObject') {
      category = 'recordVariable';
      typeLabel = objectType ?? 'SObject';
    } else if (isCollection) {
      category = 'collectionVariable';
    } else {
      category = 'variable';
    }
    out.push({
      name,
      category,
      dataType: `${typeLabel}${isCollection ? '[]' : ''}`,
      detail: ioHint,
    });
  }

  for (const c of constants) {
    out.push({ name: c.name, category: 'constant', dataType: c.dataType, detail: c.value });
  }
  for (const f of formulas) {
    out.push({ name: f.name, category: 'formula', dataType: f.dataType, detail: f.expression });
  }
  for (const c of choices) {
    out.push({
      name: c.name,
      category: 'choice',
      dataType: c.dataType,
      detail: c.kind === 'dynamic' ? 'Dynamic' : undefined,
    });
  }
  for (const t of textTemplates) {
    out.push({ name: t.name, category: 'textTemplate', detail: t.detail });
  }
  for (const s of stages) {
    out.push({ name: s.name, category: 'stage', detail: s.detail });
  }

  // Synthesized: automatic outputs from action/subflow + record elements.
  const autoStores = (
    tag: string,
    makeName: (label: string, name: string) => string,
    category: FlowResourceCategory,
    objKey?: string
  ) => {
    for (const raw of arr(flow[tag] as XmlValue)) {
      const el = raw as Record<string, unknown>;
      const name = str(el.name);
      if (!name) {
        continue;
      }
      // Record lookups default to auto-store unless explicitly false; others
      // require storeOutputAutomatically=true.
      const auto =
        bool(el.storeOutputAutomatically) ||
        (tag === 'recordLookups' && str(el.storeOutputAutomatically) !== 'false');
      if (!auto) {
        continue;
      }
      const label = str(el.label) ?? name;
      out.push({
        name: makeName(label, name),
        category,
        dataType: objKey ? str(el[objKey]) : undefined,
        detail: `from ${label}`,
      });
    }
  };
  autoStores('actionCalls', (label) => `Outputs from ${label}`, 'actionOutput');
  autoStores('subflows', (label) => `Outputs from ${label}`, 'actionOutput');
  autoStores('recordLookups', (label) => label, 'recordOutput', 'object');
  // Create/Update record elements expose a "{Object} from {Label}" record var.
  autoStoresRecord('recordCreates', flow, out);

  // Synthesized: each decision rule is a referenceable "Decision Outcome".
  for (const raw of arr(flow.decisions as XmlValue)) {
    const d = raw as Record<string, unknown>;
    for (const ruleRaw of arr(d.rules as XmlValue)) {
      const rule = unwrapRule(ruleRaw);
      const name = str(rule.label) ?? str(rule.name);
      if (name) {
        out.push({
          name,
          category: 'decisionOutcome',
          detail: `from ${str(d.label) ?? str(d.name)}`,
        });
      }
    }
  }

  return out;
}

/** Short, kind-specific subtitle shown under a node's label. */
function deriveDetail(kind: FlowNodeKind, record: Record<string, unknown>): string | undefined {
  switch (kind) {
    case 'recordCreate':
    case 'recordLookup':
    case 'recordUpdate':
    case 'recordDelete': {
      const object = str(record.object);
      return object ? `Object: ${object}` : undefined;
    }
    case 'subflow': {
      const ref = str(record.flowName);
      return ref ? `Flow: ${ref}` : undefined;
    }
    case 'action': {
      const type = str(record.actionType);
      const name = str(record.actionName);
      return [type, name].filter(Boolean).join(': ') || undefined;
    }
    case 'decision': {
      const ruleCount = arr(record.rules as XmlValue).length;
      return `${ruleCount} outcome${ruleCount === 1 ? '' : 's'} + default`;
    }
    case 'loop': {
      const coll = str(record.collectionReference);
      return coll ? `Over: ${coll}` : undefined;
    }
    default:
      return undefined;
  }
}

/**
 * A label looks auto-generated when it's absent, identical to the API name, or
 * the API name is just the label with spaces swapped for underscores (Flow
 * Builder's default when you don't type a custom label).
 */
function isAutoLabel(apiName: string, label: string | undefined): boolean {
  if (!label) {
    return true;
  }
  if (label === apiName) {
    return true;
  }
  const norm = (s: string) => s.replace(/[\s_]+/g, '').toLowerCase();
  return norm(label) === norm(apiName);
}

/** Format a `{!ref}`-style reference or literal value for display. */
function formatValue(value: XmlValue): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>;
    const ref = str(v.elementReference);
    if (ref) {
      return `{!${ref}}`;
    }
    for (const key of [
      'stringValue',
      'numberValue',
      'booleanValue',
      'dateValue',
      'dateTimeValue',
    ]) {
      const found = str(v[key]);
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  }
  return str(value);
}

/** Render a filter/condition row: "Field operator value". */
function formatCondition(cond: Record<string, unknown>): string {
  const field = str(cond.field) ?? str(cond.leftValueReference) ?? '';
  const op = str(cond.operator) ?? '';
  const val = formatValue(cond.value) ?? formatValue(cond.rightValue) ?? '';
  return [field, op, val].filter(Boolean).join(' ');
}

/**
 * Builds the structured, grouped detail for an element. Each group becomes a
 * collapsible section on the card. Kept defensive: anything we can't cleanly
 * destructure (notably Transform value mappings) degrades to a `note` rather
 * than throwing or dumping raw XML.
 */
function deriveDetails(kind: FlowNodeKind, record: Record<string, unknown>): FlowDetailGroup[] {
  const groups: FlowDetailGroup[] = [];
  const rowsFromConditions = (conds: XmlValue): FlowDetailRow[] =>
    arr(conds)
      .map((c) => c as Record<string, unknown>)
      .map((c, i) => ({ label: `Condition ${i + 1}`, value: formatCondition(c) }))
      .filter((r) => r.value.length > 0);

  switch (kind) {
    case 'recordCreate':
    case 'recordLookup':
    case 'recordUpdate':
    case 'recordDelete': {
      // Section names mirror Flow Builder's record-element panels.
      const verb =
        kind === 'recordCreate'
          ? 'Create'
          : kind === 'recordUpdate'
            ? 'Update'
            : kind === 'recordDelete'
              ? 'Delete'
              : 'Get';
      const object = str(record.object);
      if (object) {
        groups.push({
          title: `${verb} Records of This Object`,
          rows: [{ label: 'Object', value: object }],
        });
      }

      // Filter conditions (with the condition-requirements logic as a row).
      const filters = rowsFromConditions(record.filters);
      if (filters.length) {
        const logic = str(record.filterLogic);
        groups.push({
          title: `Filter ${object ?? ''} Records`.replace(/\s+/g, ' ').trim(),
          rows: [...(logic ? [{ label: 'Condition Requirements', value: logic }] : []), ...filters],
        });
      }

      // Get Records only: how many to store + which fields.
      if (kind === 'recordLookup') {
        const store: FlowDetailRow[] = [];
        if (str(record.getFirstRecordOnly)) {
          store.push({
            label: 'Records to Store',
            value: bool(record.getFirstRecordOnly) ? 'First record only' : 'All records',
          });
        }
        if (str(record.storeOutputAutomatically)) {
          store.push({
            label: 'How to Store',
            value: bool(record.storeOutputAutomatically) ? 'Automatically' : 'Manually',
          });
        }
        if (store.length) {
          groups.push({ title: 'How Many Records to Store', rows: store });
        }

        const fields = arr(record.queriedFields as XmlValue)
          .map((f) => str(f))
          .filter((f): f is string => Boolean(f));
        if (fields.length) {
          groups.push({
            title: 'Fields to Store',
            rows: fields.map((f) => ({ label: f, value: '' })),
          });
        }
      }

      // Create/Update: the field values being written.
      const inputAssignments = arr(record.inputAssignments as XmlValue)
        .map((a) => a as Record<string, unknown>)
        .map((a) => ({ label: str(a.field) ?? '', value: formatValue(a.value) ?? '' }))
        .filter((r) => r.label);
      if (inputAssignments.length) {
        groups.push({ title: 'Set Field Values', rows: inputAssignments });
      }

      const outputAssignments = arr(record.outputAssignments as XmlValue)
        .map((a) => a as Record<string, unknown>)
        .map((a) => ({
          label: formatValue(a.value) ?? str(a.field) ?? '',
          value: `→ {!${str(a.assignToReference) ?? ''}}`,
        }))
        .filter((r) => r.label);
      if (outputAssignments.length) {
        groups.push({ title: 'Store Output Values', rows: outputAssignments });
      }
      break;
    }

    case 'assignment': {
      const items = arr(record.assignmentItems as XmlValue)
        .map((a) => a as Record<string, unknown>)
        .map((a) => ({
          label: `{!${str(a.assignToReference) ?? ''}}`,
          value: `${str(a.operator) ?? '='} ${formatValue(a.value) ?? ''}`.trim(),
        }))
        .filter((r) => r.label !== '{!}');
      // Flow Builder labels this section "Set Variable Values".
      if (items.length) {
        groups.push({ title: 'Set Variable Values', rows: items });
      }
      break;
    }

    case 'decision': {
      for (const rule of arr(record.rules as XmlValue)) {
        const r = unwrapRule(rule);
        const conds = rowsFromConditions(r.conditions);
        const logic = str(r.conditionLogic);
        const dest = connectorTarget(r.connector);
        const title = `Outcome: ${str(r.label) ?? str(r.name) ?? ''}`.trim();
        groups.push({
          title,
          rows: [
            ...(logic ? [{ label: 'Condition Logic', value: logic }] : []),
            ...conds,
            ...(dest ? [{ label: 'Go to', value: dest }] : []),
          ],
          note: conds.length === 0 ? 'Always (no conditions)' : undefined,
        });
      }
      // The default outcome (the path taken when no rule matches) is real
      // config too — surface its label + destination so the inspector isn't
      // missing a branch the canvas shows.
      const defLabel = str(record.defaultConnectorLabel) ?? 'Default Outcome';
      const defDest = connectorTarget(record.defaultConnector);
      if (defDest) {
        groups.push({
          title: `Outcome: ${defLabel}`,
          rows: [{ label: 'Go to', value: defDest }],
          note: 'Taken when no other outcome matches',
        });
      }
      break;
    }

    case 'loop': {
      // Flow Builder: "Loop Through this Collection" + iteration direction.
      const rows: FlowDetailRow[] = [];
      const coll = str(record.collectionReference);
      if (coll) {
        rows.push({ label: 'Collection Variable', value: `{!${coll}}` });
      }
      const order = str(record.iterationOrder);
      if (order) {
        rows.push({
          label: 'Direction',
          value: /desc/i.test(order) ? 'Last to first item' : 'First to last item',
        });
      }
      if (rows.length) {
        groups.push({ title: 'Loop Through This Collection', rows });
      }
      break;
    }

    case 'action':
    case 'subflow': {
      // Section names mirror Flow Builder's Action panel: Set Input Values,
      // Store Output Values, with the referenced action/flow under "Action".
      const inputs = arr(record.inputParameters as XmlValue)
        .map((p) => p as Record<string, unknown>)
        .map((p) => ({ label: str(p.name) ?? '', value: formatValue(p.value) ?? '' }))
        .filter((r) => r.label);
      if (inputs.length) {
        groups.push({ title: 'Set Input Values', rows: inputs });
      }

      const outputs = arr(record.outputParameters as XmlValue)
        .map((p) => p as Record<string, unknown>)
        .map((p) => ({ label: str(p.name) ?? '', value: `→ {!${str(p.assignToReference) ?? ''}}` }))
        .filter((r) => r.label);
      if (outputs.length) {
        groups.push({ title: 'Store Output Values', rows: outputs });
      }

      const actionRows: FlowDetailRow[] = [];
      const actionType = str(record.actionType);
      const actionName = str(record.actionName) ?? str(record.flowName);
      if (actionName) {
        actionRows.push({
          label: kind === 'subflow' ? 'Referenced Flow' : 'Action Name',
          value: actionName,
        });
      }
      if (actionType) {
        actionRows.push({ label: 'Type', value: actionType });
      }
      if (actionRows.length) {
        groups.push({ title: kind === 'subflow' ? 'Subflow' : 'Action', rows: actionRows });
      }
      break;
    }

    case 'screen': {
      const fields = collectScreenFields(record);
      if (fields.length) {
        groups.push({
          title: 'Screen Components',
          rows: fields.map((f) => ({ label: f.name, value: f.type })),
        });
      }
      break;
    }

    case 'transform': {
      // Transform is metadata-heavy (Formulas/Join/Sum sub-areas per Flow
      // Version Comparison). We surface what's safely readable and note the
      // rest rather than rendering a wall of nested mappings.
      const rows: FlowDetailRow[] = [];
      const inputRef = str(record.transformInputReference) ?? formatValue(record.inputReference);
      if (inputRef) {
        rows.push({ label: 'Input', value: inputRef });
      }
      const valueCount = arr(record.transformValues as XmlValue).length;
      if (valueCount) {
        rows.push({ label: 'Mappings', value: String(valueCount) });
      }
      groups.push({
        title: 'Transform',
        rows,
        note:
          valueCount > 0
            ? 'Mapping details (Formula/Join/Sum) shown in Flow Builder'
            : 'No mappings captured',
      });
      break;
    }

    case 'wait': {
      // Flow Builder: each pause configuration is a "Pause Condition".
      const events = arr(record.waitEvents as XmlValue)
        .map((e) => e as Record<string, unknown>)
        .map((e) => ({ label: str(e.label) ?? str(e.name) ?? '', value: str(e.eventType) ?? '' }))
        .filter((r) => r.label);
      if (events.length) {
        groups.push({ title: 'Pause Conditions', rows: events });
      }
      break;
    }

    default:
      break;
  }

  // Universal: fault handling presence is useful context on the card.
  if (connectorTarget(record.faultConnector)) {
    groups.push({ title: 'Fault Handling', rows: [{ label: 'On error', value: '→ fault path' }] });
  }

  return groups;
}

/** Screen fields can nest (`<fields>` containing `<fields>`); flatten one level deep enough for display. */
function collectScreenFields(
  record: Record<string, unknown>
): Array<{ name: string; type: string }> {
  const out: Array<{ name: string; type: string }> = [];
  const walk = (fields: XmlValue) => {
    for (const f of arr(fields)) {
      const rec = f as Record<string, unknown>;
      const name = str(rec.name);
      if (name) {
        out.push({ name, type: str(rec.fieldType) ?? str(rec.dataType) ?? 'Component' });
      }
      if (rec.fields) {
        walk(rec.fields);
      }
    }
  };
  walk(record.fields);
  return out;
}

/** Read a `CanvasMode` value from `<processMetadataValues>`. */
function readCanvasMode(flow: Record<string, unknown>): FlowModel['canvasMode'] {
  for (const pmv of arr(flow.processMetadataValues as XmlValue)) {
    const rec = pmv as Record<string, unknown>;
    if (str(rec.name) === 'CanvasMode') {
      const val = formatValue(rec.value);
      if (val === 'AUTO_LAYOUT_CANVAS' || val === 'FREE_FORM_CANVAS') {
        return val;
      }
    }
  }
  return undefined;
}

/** Parse the Start element configuration (trigger, schedule, entry filters). */
function readStartConfig(startEl: Record<string, unknown> | undefined): FlowStartConfig {
  if (!startEl) {
    return { filters: [] };
  }
  const schedule = startEl.schedule as Record<string, unknown> | undefined;
  return {
    triggerType: str(startEl.triggerType),
    object: str(startEl.object),
    recordTriggerType: str(startEl.recordTriggerType),
    schedule: schedule
      ? {
          frequency: str(schedule.frequency),
          startDate: str(schedule.startDate),
          startTime: str(schedule.startTime),
        }
      : undefined,
    filterLogic: str(startEl.filterLogic),
    filters: arr(startEl.filters as XmlValue)
      .map((c) => c as Record<string, unknown>)
      .map((c) => ({
        label: str(c.field) ?? '',
        value: `${str(c.operator) ?? ''} ${formatValue(c.value) ?? ''}`.trim(),
      }))
      .filter((r) => r.label),
  };
}

/**
 * The Start element's configuration as inspector detail groups — so clicking
 * the Start node opens the SAME element-details panel every other element uses
 * (instead of a bespoke flow-level section). Sections are trigger-aware: a
 * record-triggered flow shows its object + entry conditions, a scheduled flow
 * its schedule, an autolaunched/screen flow just "Runs when launched".
 */
function startDetails(processType: string | undefined, start: FlowStartConfig): FlowDetailGroup[] {
  const groups: FlowDetailGroup[] = [];
  const trigger: FlowDetailRow[] = [];
  if (processType) {
    trigger.push({ label: 'Flow Type', value: humanizeProcessType(processType) });
  }
  if (start.triggerType) {
    trigger.push({ label: 'Trigger', value: start.triggerType });
  }
  if (start.object) {
    trigger.push({ label: 'Object', value: start.object });
  }
  if (start.recordTriggerType) {
    trigger.push({ label: 'Triggered When', value: start.recordTriggerType });
  }

  if (start.schedule?.frequency) {
    trigger.push({ label: 'Frequency', value: start.schedule.frequency });
  }
  if (start.schedule?.startDate) {
    trigger.push({ label: 'Start Date', value: start.schedule.startDate });
  }
  if (start.schedule?.startTime) {
    trigger.push({ label: 'Start Time', value: start.schedule.startTime });
  }

  if (trigger.length) {
    groups.push({ title: 'Start Configuration', rows: trigger });
  } else {
    // No trigger metadata (autolaunched / screen flow) — make that explicit.
    groups.push({
      title: 'Start Configuration',
      rows: processType ? [{ label: 'Flow Type', value: humanizeProcessType(processType) }] : [],
      note: 'Runs when the flow is launched (no trigger).',
    });
  }

  // Entry conditions (record-triggered flows that filter which records run).
  if (start.filters.length) {
    groups.push({
      title: 'Entry Conditions',
      rows: [
        ...(start.filterLogic
          ? [{ label: 'Condition Requirements', value: start.filterLogic }]
          : []),
        ...start.filters,
      ],
    });
  }
  return groups;
}

/** "AutoLaunchedFlow" → "Autolaunched Flow", "Flow" → "Screen Flow", etc. */
function humanizeProcessType(pt: string): string {
  const map: Record<string, string> = {
    Flow: 'Screen Flow',
    AutoLaunchedFlow: 'Autolaunched Flow',
    Orchestrator: 'Orchestration',
  };
  if (map[pt]) {
    return map[pt];
  }
  // Generic: split CamelCase into words.
  return pt.replace(/([a-z])([A-Z])/g, '$1 $2');
}

/**
 * Read the group an element belongs to. The upstream `ALC_GENERIC_GROUP` tag
 * isn't finalized, so we probe several plausible shapes defensively.
 */
function readGroupId(record: Record<string, unknown>): string | undefined {
  return (
    str(record.groupName) ??
    str(record.group) ??
    str((record.elementSubtype as Record<string, unknown>)?.group) ??
    undefined
  );
}

/**
 * Collect canvas groups. Reads explicit `<groups>` containers if present, and
 * also synthesizes groups from element `groupId` back-pointers so we render
 * something sensible regardless of which serialization the flow uses.
 */
function collectGroups(flow: Record<string, unknown>, nodes: FlowNode[]): FlowGroup[] {
  const byId = new Map<string, FlowGroup>();

  for (const g of arr(flow.groups as XmlValue)) {
    const rec = g as Record<string, unknown>;
    const id = str(rec.name);
    if (!id) {
      continue;
    }
    byId.set(id, {
      id,
      label: str(rec.label) ?? id,
      groupType: str(rec.groupType),
      memberIds: arr(rec.members as XmlValue)
        .map((m) => str(m) ?? str((m as Record<string, unknown>)?.element))
        .filter((m): m is string => Boolean(m)),
    });
  }

  // Back-fill membership from element pointers.
  for (const node of nodes) {
    if (!node.groupId) {
      continue;
    }
    const existing = byId.get(node.groupId);
    if (existing) {
      if (!existing.memberIds.includes(node.id)) {
        existing.memberIds.push(node.id);
      }
    } else {
      byId.set(node.groupId, { id: node.groupId, label: node.groupId, memberIds: [node.id] });
    }
  }

  return [...byId.values()];
}
