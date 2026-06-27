/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Vibe-edit selection mapper for the FlexiPage plugin.
 *
 * This is the small, plugin-specific residue the generic `useVibeEdit()` hook
 * (in core-sdk) cannot own: it resolves the raw marquee selection (type + id)
 * back to FlexiPage tree nodes and projects each onto a `SpatialContext`. All
 * edits target the single `.flexipage-meta.xml` file the visualization was
 * opened from; elements are identified semantically (type + definition/name) so
 * the agent can locate them in the XML. The hook owns everything else (overlay,
 * panel, toggle, chips, and the SUBMIT_EDIT handoff).
 *
 * NOTE: the DOM ids stamped by the visualization are produced by
 * `convertToTreeNode`, which embeds `Math.random()`. Resolution must therefore
 * use the *same* node instances the visualization rendered — so the caller
 * passes its memoized lookup roots in, rather than re-deriving them here.
 */
import type { SelectedItem, SpatialContext } from '@salesforce/metadata-core-sdk';
import { findNodeById, type TreeNode } from '../../../shared/utils/uemTreeUtils';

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
 * Map the marquee selection → `SpatialContext[]` for the FlexiPage hook.
 *
 * @param selected raw marquee selection (type + id), in selection order
 * @param roots    the memoized tree-node lookup roots the visualization rendered
 *                 (data-provider nodes + the root block) — ids must match the DOM
 * @param fileName the file name of the single open `.flexipage-meta.xml` all edits target
 *                 (e.g., "Property_Record_Page.flexipage-meta.xml")
 */
export function flexipageSelectionToContext(
  selected: SelectedItem[],
  roots: TreeNode[],
  fileName: string
): SpatialContext[] {
  return selected
    .map((item) => findNodeById(item.id, roots).node)
    .filter((n): n is TreeNode => n !== null)
    .map((n) => toSpatialContext(n, fileName));
}
