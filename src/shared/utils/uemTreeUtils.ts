/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { UEMFragment, Block, Region, Field, DataProvider } from '../uem/types/UemMetadata.js';
import { structuralId, type SelectableNode } from '@salesforce/metadata-core-sdk';

/**
 * Tree node structure for UEM visualization
 */
export interface TreeNode {
  id: string;
  type: 'block' | 'region' | 'dataProvider' | 'field';
  definition?: string;
  name?: string;
  attributes?: Record<string, unknown>;
  children?: TreeNode[];
}

/**
 * Derive a UEM node's api-name-ish label — the human identifier used for the
 * SelectionGraph apiName and the deterministic id. Mirrors the tree's display
 * label precedence (definition → name → type).
 */
function nodeLabel(definition: string | undefined, name: string | undefined, type: string): string {
  return definition || name || type;
}

/**
 * Converts a UEM fragment node to a TreeNode structure with DETERMINISTIC ids.
 *
 * SelectionGraph (C4): the id is derived from the node's structural position via
 * the shared `structuralId`, NOT `Math.random()`. This is what lets the parser
 * (host-side, {@link flattenToSelectableNodes}) and this render pass compute the
 * SAME id, so a selected DOM element (`data-mv-id`) resolves to its node by pure
 * lookup — the old random id never existed in the parsed data and broke that.
 *
 * @param node - The source node to convert
 * @param parentId - The parent node's ID for ID generation
 * @param index - Sibling index (disambiguates same-label siblings under a parent)
 * @returns A TreeNode with stable, deterministic IDs for the tree structure
 */
export function convertToTreeNode(
  node: UEMFragment | Block | Region | Field | DataProvider,
  parentId = '',
  index = 0
): TreeNode {
  const definition = 'definition' in node ? node.definition : undefined;
  const name = 'name' in node ? node.name : undefined;
  const attributes = 'attributes' in node ? node.attributes : undefined;
  const children = 'children' in node ? node.children : undefined;

  // DataProvider doesn't have a 'type' field, so we infer it from presence of 'expressionKey'
  const type: 'block' | 'region' | 'dataProvider' | 'field' =
    'expressionKey' in node ? 'dataProvider' : node.type;

  const label = nodeLabel(definition, name, type);
  const id = structuralId(parentId, type, label, index);

  return {
    id,
    type,
    definition,
    name,
    attributes,
    children: children?.map((child, i: number) => convertToTreeNode(child, id, i)),
  };
}

/**
 * SelectionGraph (C1): flatten a UEM fragment into `SelectableNode[]` for vibe-edit.
 *
 * This is the FlexiPage parser's one-time, feature-agnostic projection: it walks
 * the same tree the UI renders and emits a uniform node per element, using the
 * SAME deterministic ids as {@link convertToTreeNode} so DOM id === graph id. No
 * per-element resolver, no `Math.random()`. Every node is attributed to the
 * flexipage file (`filePath`) so the agent knows what to edit.
 *
 * NOTE: Sibling index disambiguation — The `structuralId` includes the child's
 * index under its parent. This makes ids stable as long as the tree structure
 * remains the same, BUT reordering siblings will produce new ids for shifted nodes.
 * This is acceptable for the current use case (selection tied to structure, not
 * persistent element identity across edits), but be aware that drag-and-drop
 * reordering would invalidate selections.
 *
 * @param fragment  the parsed UEM fragment (root block)
 * @param filePath  the flexipage metadata file this fragment came from
 * @returns the flat selectable-node list for the SelectionGraph
 */
export function flattenToSelectableNodes(
  fragment: UEMFragment,
  filePath: string
): SelectableNode[] {
  const nodes: SelectableNode[] = [];

  // Walk the main fragment tree (blocks, regions, fields)
  const walk = (
    node: UEMFragment | Block | Region | Field,
    parentId: string,
    index: number
  ): void => {
    const definition = 'definition' in node ? node.definition : undefined;
    const name = 'name' in node ? node.name : undefined;
    const attributes = 'attributes' in node ? node.attributes : undefined;
    const type = node.type;
    const label = nodeLabel(definition, name, type);
    const id = structuralId(parentId, type, label, index);
    nodes.push({
      id,
      type,
      apiName: label,
      parentId: parentId || undefined, // Coerce empty string to undefined for cleaner API
      attributes,
      filePath,
    });
    const children = 'children' in node ? node.children : undefined;
    children?.forEach((child, i) => walk(child, id, i));
  };
  walk(fragment, '', 0);

  // Also include DataProvider nodes (they're stamped with data-mv-id but were
  // missing from the graph, causing silent selection failure). DataProviders are
  // top-level (no parent), so parentId is empty string.
  fragment.dataProviders?.forEach((dp, index) => {
    const label = nodeLabel(dp.definition, dp.expressionKey, 'dataProvider');
    const id = structuralId('', 'dataProvider', label, index);
    nodes.push({
      id,
      type: 'dataProvider',
      apiName: label,
      parentId: undefined,
      attributes: dp.attributes,
      filePath,
    });
  });

  return nodes;
}

/**
 * Formats a field key into a human-readable label
 * Converts camelCase or snake_case to Title Case
 * @param key - The field key to format
 * @returns A formatted label string
 * @example
 * formatFieldLabel('myFieldName') // 'My Field Name'
 * formatFieldLabel('my_field_name') // 'My Field Name'
 */
export function formatFieldLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

/**
 * Formats a field value for display in the UI
 * @param value - The value to format
 * @returns A string representation of the value
 */
export function formatFieldValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '-';
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  if (typeof value === 'string' && value.includes('{!$')) {
    // It's a data binding
    return value;
  }
  return String(value);
}

/**
 * Finds a node in the tree by its ID, returning both the node and its parent
 * @param nodeId - The ID of the node to find
 * @param rootNodes - Array of root nodes to search through
 * @returns Object containing the found node and its parent (both null if not found)
 */
export function findNodeById(
  nodeId: string,
  rootNodes: TreeNode[]
): { node: TreeNode | null; parent: TreeNode | null } {
  const search = (
    current: TreeNode,
    parent: TreeNode | null = null
  ): { node: TreeNode | null; parent: TreeNode | null } => {
    if (current.id === nodeId) {
      return { node: current, parent };
    }
    if (current.children) {
      for (const child of current.children) {
        const result = search(child, current);
        if (result.node) {
          return result;
        }
      }
    }
    return { node: null, parent: null };
  };

  for (const rootNode of rootNodes) {
    const result = search(rootNode);
    if (result.node) {
      return result;
    }
  }

  return { node: null, parent: null };
}
