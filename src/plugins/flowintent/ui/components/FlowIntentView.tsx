/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { isFlowIntentEmptyStateData, type FlowIntentViewData } from '../../types';
import { FLOW_INTENT_EMPTY_STATE_MESSAGE, FlowIntentEmptyState } from './FlowIntentEmptyState';
import { IntentFlowCanvas } from './IntentFlowCanvas';

export const FLOW_INTENT_EMPTY_STATE_ANNOUNCEMENT = `Flow preview cleared. ${FLOW_INTENT_EMPTY_STATE_MESSAGE}.`;

interface FlowIntentViewProps {
  data: FlowIntentViewData;
}

/**
 * Stable view wrapper for live payload updates. Keeping the polite region
 * mounted lets assistive technology observe the text change when a populated
 * preview becomes empty; initial empty content remains discoverable via main.
 */
export function FlowIntentView({ data }: FlowIntentViewProps): React.ReactElement {
  const isEmpty = isFlowIntentEmptyStateData(data);
  return (
    <>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {isEmpty ? FLOW_INTENT_EMPTY_STATE_ANNOUNCEMENT : ''}
      </p>
      {isEmpty ? <FlowIntentEmptyState /> : <IntentFlowCanvas data={data} />}
    </>
  );
}
