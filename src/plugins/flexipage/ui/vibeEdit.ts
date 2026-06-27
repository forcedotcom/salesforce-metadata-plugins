/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Vibe-edit smart-discovery descriptors for the FlexiPage plugin.
 *
 * Phase 3: instead of hand-stamping the `data-mv-*` contract via
 * getSelectableProps and supplying a `spec.map`, FlexiPage declares a single
 * descriptor over the tree rows it already marks with `data-node-id`. The
 * generic `useVibeEdit()` hook auto-tags those rows and builds context from the
 * descriptor's `buildContext`. All edits target the single `.flexipage-meta.xml`
 * the visualization was opened from; elements are identified semantically
 * (type + definition/name) so the agent can locate them in the XML.
 *
 * NOTE: the DOM ids stamped by the visualization are produced by
 * `convertToTreeNode`, which embeds `Math.random()`. Resolution must therefore
 * use the *same* node instances the visualization rendered — so the caller
 * passes its memoized lookup roots in, rather than re-deriving them here.
 *
 * The marquee element type is the constant {@link VIBE_NODE_TYPE} ('node')
 * rather than the per-row UEM type (block/region/field/dataProvider): the tree
 * rows are flat in the DOM and resolution is by id, so a single type keeps the
 * selection contract and the row's `isSelected()` styling check in lockstep.
 */
import type { SelectableElementDescriptor, SpatialContext } from '@salesforce/metadata-core-sdk';
import { findNodeById, type TreeNode } from '../../../shared/utils/uemTreeUtils';

/** The marquee element type used for every FlexiPage tree row. */
export const VIBE_NODE_TYPE = 'node';

/** The DOM attribute the visualization stamps on each tree row (id = node.id). */
const NODE_ID_ATTR = 'data-node-id';

/**
 * Convert one selected tree node into a SpatialContext. The element's
 * human-facing identity is its `definition` (component URI) or `name`; salient
 * attributes are passed through so the agent can reason about the edit.
 *
 * Only includes `fileName` (portable across all hosts). `filePath` is intentionally
 * excluded since not all host environments (e.g., web-based IDEs) have access to
 * the file system.
 */
function toSpatialContext(node: TreeNode, fileName: string): SpatialContext {
  const apiName = node.definition || node.name || node.type;
  return {
    elementType: node.type,
    apiName,
    attributes: {
      ...(node.name ? { name: node.name } : {}),
      ...(node.definition ? { definition: node.definition } : {}),
      ...(node.attributes ?? {}),
    },
    fileName,
  };
}

/**
 * Build the smart-discovery descriptor(s) for FlexiPage's tree rows. `getId`
 * reads the `data-node-id` the row already renders; `buildContext` resolves that
 * id back to the rendered TreeNode (via the memoized roots) and projects the
 * SpatialContext. Returned to `useVibeEdit({ spec: { descriptors } })`.
 *
 * @param roots    the memoized tree-node lookup roots the visualization rendered
 *                 (data-provider nodes + the root block) — ids must match the DOM
 * @param fileName the file name of the single open `.flexipage-meta.xml` all edits target
 *                 (e.g., "Property_Record_Page.flexipage-meta.xml")
 */
export function flexipageSelectionDescriptors(
  roots: TreeNode[],
  fileName: string
): SelectableElementDescriptor[] {
  return [
    {
      type: VIBE_NODE_TYPE,
      selector: `[${NODE_ID_ATTR}]`,
      getId: (el) => el.getAttribute(NODE_ID_ATTR) ?? '',
      getLabel: (el) => {
        const node = findNodeById(el.getAttribute(NODE_ID_ATTR) ?? '', roots).node;
        return node ? node.definition || node.name || node.type : '';
      },
      buildContext: (el) => {
        const node = findNodeById(el.getAttribute(NODE_ID_ATTR) ?? '', roots).node;
        return node ? toSpatialContext(node, fileName) : undefined;
      },
    },
  ];
}
