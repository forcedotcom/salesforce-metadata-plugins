/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { DEVOPS_CENTER_PLUGIN_ID } from '../types';
import { sendViewAction } from './viewActions';

/** How long a Promote button reads "Sent to chat" (and stays disabled) after a click. */
export const PROMOTE_SENT_FEEDBACK_MS = 2000;

/** The label the host contract uses for the approved work items lane. */
export const APPROVED_SOURCE_NAME = 'Approved work items';

/**
 * The only data a Promote click carries: ids and names taken from the payload,
 * never free text. `sourceStageId` is `null` for the approved work items lane.
 */
export interface PromoteStageParams {
  pipelineId: string;
  pipelineName: string;
  sourceStageId: string | null;
  sourceStageName: string;
  targetStageId: string;
  targetStageName: string;
}

export interface PluginActionMessage {
  type: 'PLUGIN_ACTION';
  pluginId: typeof DEVOPS_CENTER_PLUGIN_ID;
  action: 'promoteStage';
  params: PromoteStageParams;
}

export function promoteStageMessage(params: PromoteStageParams): PluginActionMessage {
  return {
    type: 'PLUGIN_ACTION',
    pluginId: DEVOPS_CENTER_PLUGIN_ID,
    action: 'promoteStage',
    // Copy field by field so nothing but the contract fields can leak through.
    params: {
      pipelineId: params.pipelineId,
      pipelineName: params.pipelineName,
      sourceStageId: params.sourceStageId,
      sourceStageName: params.sourceStageName,
      targetStageId: params.targetStageId,
      targetStageName: params.targetStageName,
    },
  };
}

/** Posts the action to the host page. Returns its request id, or null when no channel exists. */
export function sendPromoteStage(params: PromoteStageParams): string | null {
  return sendViewAction('promoteStage', { ...promoteStageMessage(params).params });
}

/** The accessible name and visible text for a Promote button. */
export function promoteLabel(params: PromoteStageParams): { text: string; ariaLabel: string } {
  return {
    text: `Promote to ${params.targetStageName}`,
    ariaLabel: `Promote from ${params.sourceStageName} to ${params.targetStageName}`,
  };
}
