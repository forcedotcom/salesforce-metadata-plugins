/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Vibe-edit handoff for the FlexiPage plugin.
 *
 * Maps the user's tree selection (blocks / regions / fields / data providers)
 * to `SpatialContext[]` and sends it to the host via `SUBMIT_EDIT`. All edits
 * target the single `.flexipage-meta.xml` file the visualization was opened
 * from; elements are identified semantically (type + definition/name) so the
 * agent can locate them in the XML.
 */
import {
  sendToHost,
  WebviewMessageType,
  type EditRequest,
  type SpatialContext,
} from '@salesforce/metadata-core-sdk';
import type { TreeNode } from '../../../shared/utils/uemTreeUtils';

/**
 * Convert one selected tree node into a SpatialContext. The element's
 * human-facing identity is its `definition` (component URI) or `name`; salient
 * attributes are passed through so the agent can reason about the edit.
 */
function toSpatialContext(node: TreeNode, filePath: string): SpatialContext {
  const apiName = node.definition || node.name || node.type;
  return {
    elementType: node.type,
    apiName,
    attributes: {
      ...(node.name ? { name: node.name } : {}),
      ...(node.definition ? { definition: node.definition } : {}),
      ...(node.attributes ?? {}),
    },
    filePath,
  };
}

/**
 * Assemble an EditRequest from the selected tree nodes + the user's prompt and
 * hand it to the host.
 *
 * @returns true if the message was dispatched to a host channel.
 */
export function submitFlexipageEdit(
  prompt: string,
  selectedNodes: TreeNode[],
  filePath: string
): boolean {
  const request: EditRequest = {
    prompt: prompt.trim(),
    attachments: selectedNodes.map((n) => toSpatialContext(n, filePath)),
  };

  return sendToHost({
    type: WebviewMessageType.SUBMIT_EDIT,
    payload: request,
  });
}
