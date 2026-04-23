/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { UEMFragment, Block, Region, Field, DataProvider } from '../uem/types/UemMetadata.js';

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
 * Converts a UEM fragment node to a TreeNode structure with unique IDs
 * @param node - The source node to convert
 * @param parentId - The parent node's ID for ID generation
 * @returns A TreeNode with unique IDs for the tree structure
 */
export function convertToTreeNode(
  node: UEMFragment | Block | Region | Field | DataProvider,
  parentId = ''
): TreeNode {
  const definition = 'definition' in node ? node.definition : undefined;
  const name = 'name' in node ? node.name : undefined;
  const attributes = 'attributes' in node ? node.attributes : undefined;
  const children = 'children' in node ? node.children : undefined;

  // DataProvider doesn't have a 'type' field, so we infer it from presence of 'expressionKey'
  const type: 'block' | 'region' | 'dataProvider' | 'field' =
    'expressionKey' in node ? 'dataProvider' : node.type;

  const id = `${parentId}-${definition || name || type}-${Math.random()}`;

  return {
    id,
    type,
    definition,
    name,
    attributes,
    children: children?.map((child, index: number) => convertToTreeNode(child, `${id}-${index}`)),
  };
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
