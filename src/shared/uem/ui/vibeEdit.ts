/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Vibe-edit context builder for the FlexiPage plugin — zero-code path.
 *
 * FlexiPage's structure tree already renders `data-node-id` on every tree row
 * (it powers keyboard navigation), so the generic `useVibeEdit({ data })` hook
 * auto-discovers selectable `node` elements with no descriptors and no mapper.
 * The one FlexiPage-specific bit is this `customBuildContext`: it resolves a
 * selected node id back to its `TreeNode` (against the SAME memoized roots the
 * tree rendered — node ids are not globally stable, so re-deriving them would
 * break the lookup) and attributes it to the flexipage metadata file.
 */
import { type SpatialContext } from '@salesforce/metadata-core-sdk';
import { findNodeById, type TreeNode } from '../../utils/uemTreeUtils';

/**
 * Build the per-type `customBuildContext` map for FlexiPage's single selectable
 * type, `node` (inferred from `data-node-id`). `roots` are the tree roots the UI
 * rendered (root block + data providers); `fileName` is the flexipage file the
 * nodes belong to. Both are captured in the closure so the resolver carries
 * FlexiPage context without the hook knowing the UEM shape.
 *
 * @param roots    the tree roots to resolve node ids against (memoized by the UI)
 * @param fileName the flexipage metadata file name (from the plugin context)
 */
export function uemBuildContext(
  roots: TreeNode[],
  fileName: string
): {
  [type: string]: (el: HTMLElement, d: unknown) => SpatialContext | null | undefined;
} {
  return {
    node: (el) => {
      const id = el.getAttribute('data-node-id') ?? '';
      if (!id) {
        return undefined;
      }
      const { node } = findNodeById(id, roots);
      if (!node) {
        return undefined;
      }
      const label = node.definition ?? node.name ?? node.type;
      return {
        elementType: node.type,
        apiName: label,
        attributes: {
          nodeType: node.type,
          ...(node.definition ? { definition: node.definition } : {}),
          ...(node.name ? { name: node.name } : {}),
        },
        fileName,
      };
    },
  };
}
