/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Drift guard for the Vibe Edit telemetry element type list.
 *
 * core-sdk reports each selection as `vibeEdit.selection` with an `elementType`
 * drawn from the closed list `SELECTION_ELEMENT_TYPES`. Any `SelectableNode.type`
 * outside that list is counted as `other`, so a plugin that adds a new type
 * without the list following silently turns its selections into `other`.
 *
 * This runs every first-party plugin's SelectionGraph over representative input
 * and asserts each emitted `type` is in the list. If it fails, add the type to
 * `SELECTION_ELEMENT_TYPES` in core-sdk (`utils/telemetry/telemetryEvents.ts`).
 */

import { readFileSync } from 'fs';
import path from 'path';
import { SELECTION_ELEMENT_TYPES } from '@salesforce/metadata-core-sdk';
import type { IPlatformContext, SelectableNode } from '@salesforce/metadata-core-sdk';
import { AgentParser } from '../plugins/agent/AgentParser';
import { agentDetailSelectableNodes } from '../plugins/agent/agentSelectionGraph';
import { flowSelectableNodes } from '../plugins/flow/flowSelectionGraph';
import type { FlowModel, FlowNode, FlowNodeKind } from '../plugins/flow/types/FlowData';
import { permissionsetSelectableNodes } from '../plugins/permissionset/permissionsetSelectionGraph';
import { NAMED_ACCESS_SECTION_KEYS } from '../plugins/permissionset/sectionKeys';
import type { PermissionSetData } from '../plugins/permissionset/types/PermissionSetData';
import { schemaSelectableNodes } from '../plugins/schema/schemaSelectionGraph';
import type { SchemaERDData } from '../plugins/schema/types/SchemaERDData';
import { flattenToSelectableNodes } from '../shared/utils/uemTreeUtils';
import type { UEMFragment } from '../shared/uem/types/UemMetadata';

const KNOWN_TYPES: ReadonlySet<string> = new Set(SELECTION_ELEMENT_TYPES);

/** The distinct `type` values in `nodes`. */
function typesOf(nodes: SelectableNode[]): string[] {
  return [...new Set(nodes.map((node) => node.type))];
}

/**
 * Fails with the plugin name and the offending types when a plugin emits a type
 * the telemetry list does not name.
 */
function expectAllInTelemetryList(plugin: string, nodes: SelectableNode[]): void {
  const missing = typesOf(nodes).filter((type) => !KNOWN_TYPES.has(type));
  expect({ plugin, missingFromSelectionElementTypes: missing }).toEqual({
    plugin,
    missingFromSelectionElementTypes: [],
  });
}

const E2E_FIXTURES = path.resolve(
  __dirname,
  '../../platforms/e2e/shared/test-data/sfdx-project/force-app/main/default'
);

/** Just enough platform context for AgentParser: a file system that returns `source`. */
function contextReturning(source: string): IPlatformContext {
  const logger: Record<string, unknown> = {};
  for (const method of ['debug', 'info', 'warn', 'error', 'success', 'log']) {
    logger[method] = jest.fn();
  }
  logger.createChild = jest.fn(() => logger);

  const span = {
    setAttribute: jest.fn(),
    setAttributes: jest.fn(),
    addEvent: jest.fn(),
    recordException: jest.fn(),
    setStatus: jest.fn(),
    end: jest.fn(),
  };
  const telemetry: Record<string, unknown> = {
    sendEvent: jest.fn(),
    sendException: jest.fn(),
    startSpan: jest.fn(() => span),
    withSpan: jest.fn(async (_name: string, fn: (s: typeof span) => unknown) => fn(span)),
  };
  telemetry.createChild = jest.fn(() => telemetry);

  return {
    logger,
    telemetry,
    fileSystem: { readFile: jest.fn().mockResolvedValue({ success: true, data: source }) },
  } as unknown as IPlatformContext;
}

/**
 * Both agent projections for one bundle: the overview tiles (what the parser
 * returns) and, per subagent, the detail overlay (where actions, their params and
 * the reasoning blocks live).
 */
async function agentNodes(bundle: string): Promise<SelectableNode[]> {
  const filePath = path.join(E2E_FIXTURES, 'aiAuthoringBundles', bundle, `${bundle}.agent`);
  const parser = new AgentParser();
  parser.setPlatformContext(contextReturning(readFileSync(filePath, 'utf8')));
  const data = await parser.parse(filePath, {} as never);

  const nodes = parser.getSelectableNodes(data);
  for (const graphNode of data.graph.nodes) {
    if (graphNode.data.nodeType === 'subagent') {
      nodes.push(...agentDetailSelectableNodes(graphNode.data, data.filePath));
    }
  }
  return nodes;
}

describe('telemetry element types cover every first-party SelectableNode.type', () => {
  it('agent (overview tiles and subagent detail, subagent and legacy topic keywords)', async () => {
    const bundles = [
      'Service_Order_Support',
      'Field_Service_Dispatch',
      'Employee_Sales_Assistant',
      'Legacy_Topic_Agent',
      'Support_Bot',
    ];
    const nodes = (await Promise.all(bundles.map(agentNodes))).flat();

    expectAllInTelemetryList('agent', nodes);
    // Proves the fixtures reach every agent type, so a new one cannot hide behind
    // a fixture that never renders it.
    expect(typesOf(nodes)).toEqual(
      expect.arrayContaining([
        'agent',
        'start-agent',
        'subagent',
        'topic',
        'heading',
        'description',
        'system-instructions',
        'messages',
        'reasoning',
        'reasoning-action',
        'action',
        'action-target',
        'action-input',
        'action-output',
      ])
    );
  });

  describe('flow', () => {
    // Compile-time exhaustiveness: adding a FlowNodeKind without listing it here
    // fails `tsc`, so its selection type cannot skip this check.
    const ALL_FLOW_KINDS: Record<FlowNodeKind, true> = {
      start: true,
      end: true,
      screen: true,
      action: true,
      apexAction: true,
      apexPluginCall: true,
      emailAction: true,
      externalCallout: true,
      routeWork: true,
      addScreenPop: true,
      addSkillRequirement: true,
      checkAvailability: true,
      setScreenProperty: true,
      assignment: true,
      addPromptInstructions: true,
      decision: true,
      loop: true,
      recordCreate: true,
      recordLookup: true,
      recordUpdate: true,
      recordDelete: true,
      recordRollback: true,
      subflow: true,
      wait: true,
      collectionProcessor: true,
      collectionSort: true,
      transform: true,
      customError: true,
      stage: true,
      interactiveStep: true,
      managedContentStep: true,
      group: true,
    };
    // `end` and `group` are scaffolding, never selectable (flowSelectionGraph.ts).
    const NOT_SELECTABLE: FlowNodeKind[] = ['end', 'group'];

    function flowNode(kind: FlowNodeKind): FlowNode {
      return {
        id: `node_${kind}`,
        kind,
        label: kind,
        typeLabel: kind,
        metaTypeLabel: '',
        details: [],
        autoLabel: false,
        ...(kind === 'stage' ? { steps: [{ name: 'Step_A', label: 'Step A' }] } : {}),
      };
    }

    function flowModel(kinds: FlowNodeKind[]): FlowModel {
      const nodes = kinds.map(flowNode);
      return {
        flowName: 'All_Kinds',
        label: 'All kinds',
        start: { filters: [] },
        nodes,
        edges: [],
        variables: [],
        formulas: [],
        constants: [],
        choices: [],
        textTemplates: [],
        stages: [],
        resources: [],
        groups: [],
        hasDesignerCoordinates: false,
        sourcePath: 'force-app/main/default/flows/All_Kinds.flow-meta.xml',
        metadata: { nodeCount: nodes.length, edgeCount: 0, decisionCount: 0 },
      };
    }

    const kinds = Object.keys(ALL_FLOW_KINDS) as FlowNodeKind[];

    it('emits only listed types for every FlowNodeKind', () => {
      const nodes = flowSelectableNodes(flowModel(kinds));
      expectAllInTelemetryList('flow', nodes);
      // Every selectable kind shows up as its own type, plus detail rows and stage steps.
      const selectable = kinds.filter((kind) => !NOT_SELECTABLE.includes(kind));
      expect(typesOf(nodes)).toEqual(expect.arrayContaining([...selectable, 'detail', 'step']));
    });

    it.each(kinds.filter((kind) => !NOT_SELECTABLE.includes(kind)))(
      'names the %s element type',
      (kind) => {
        expect(KNOWN_TYPES.has(kind)).toBe(true);
      }
    );
  });

  it('permissionset (every section and the object hierarchy)', () => {
    const grant = { name: 'Granted', enabled: true };
    const data = {
      apiName: 'All_Grants',
      filePath: '/force-app/main/default/permissionsets/All_Grants.permissionset-meta.xml',
      label: 'All grants',
      description: 'Every section',
      license: 'Salesforce',
      hasActivationRequired: false,
      objectPermissions: [
        {
          object: 'Account',
          allowRead: true,
          allowCreate: true,
          allowEdit: true,
          allowDelete: true,
          viewAllRecords: false,
          viewAllFields: false,
          modifyAllRecords: false,
        },
      ],
      fieldPermissions: [{ field: 'Account.Industry', readable: true, editable: false }],
      tabSettings: [{ tab: 'standard-Account', visibility: 'DefaultOn' }],
      recordTypeVisibilities: [{ recordType: 'Account.Partner', visible: true, default: false }],
      applicationVisibilities: [{ application: 'Sales', visible: true, default: false }],
      apexClassAccesses: [grant],
      apexPageAccesses: [grant],
      customPermissions: [grant],
      flowAccesses: [grant],
      customMetadataTypeAccesses: [grant],
      customSettingAccesses: [grant],
      externalDataSourceAccesses: [grant],
      externalCredentialPrincipalAccesses: [grant],
      agentAccesses: [grant],
      servicePresenceStatusAccesses: [grant],
      genComputingSummaryDefAccesses: [grant],
      emailRoutingAddressAccesses: [grant],
      userPermissions: [grant],
    } as unknown as PermissionSetData;

    const nodes = permissionsetSelectableNodes(data);
    expectAllInTelemetryList('permissionset', nodes);
    expect(typesOf(nodes)).toEqual(
      expect.arrayContaining([
        'permissionset',
        'objectPermission',
        'fieldPermission',
        'tabSetting',
        'recordTypeVisibility',
        ...NAMED_ACCESS_SECTION_KEYS,
      ])
    );
  });

  it('schema', () => {
    const data = {
      objects: [
        {
          apiName: 'Account',
          label: 'Account',
          type: 'standard',
          nameFieldType: 'Text',
          fields: [{ apiName: 'Industry', label: 'Industry', dataType: 'Picklist' }],
        },
      ],
      relationships: [],
      metadata: { objectCount: 1, relationshipCount: 0, objectsRoot: 'objects', parsedAt: '' },
    } as unknown as SchemaERDData;

    const nodes = schemaSelectableNodes(data);
    expectAllInTelemetryList('schema', nodes);
    expect(typesOf(nodes)).toEqual(expect.arrayContaining(['object', 'field']));
  });

  it('flexipage (UEM tree)', () => {
    const fragment = {
      type: 'block',
      definition: 'root/block',
      dataProviders: [{ definition: 'force/dataProvider', expressionKey: 'record' }],
      children: [
        {
          type: 'region',
          name: 'main',
          children: [{ type: 'field', definition: 'force/detailPanel' }],
        },
      ],
    } as unknown as UEMFragment;

    const nodes = flattenToSelectableNodes(fragment, 'Page.flexipage-meta.xml');
    expectAllInTelemetryList('flexipage', nodes);
    expect(typesOf(nodes)).toEqual(
      expect.arrayContaining(['block', 'region', 'field', 'dataProvider'])
    );
  });
});
