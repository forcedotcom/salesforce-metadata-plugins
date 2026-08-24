/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';

export const FLOW_INTENT_EMPTY_STATE_MESSAGE =
  'Chat to build a flow to see the visualization';

/** Plugin-owned state shown when the selected chat has no valid preview yet. */
export function FlowIntentEmptyState(): React.ReactElement {
  return (
    <div className="flow-intent-empty-state" role="status">
      {FLOW_INTENT_EMPTY_STATE_MESSAGE}
    </div>
  );
}
