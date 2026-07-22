/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The three non-canvas states shown inside the viewport:
 *   - empty: no `.flow-meta.xml` selected yet
 *   - loading: layout is being computed (large flows can take hundreds of ms)
 *   - error: the parser or renderer failed and we want the message visible
 *
 * All three fill the viewport centered so they read the same regardless of
 * the pane's size.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';

export function EmptyState() {
  return (
    <div
      style={{
        display: 'flex',
        height: '100%',
        minHeight: 300,
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 13,
        color: T.textSecondary,
        fontFamily: T.fontFamily,
      }}
    >
      Select a .flow-meta.xml file to render the flow.
    </div>
  );
}

export function LoadingState() {
  // Matches the agent plugin: no in-canvas loader. During layout computation
  // (which is fast for typical flows and only visible for very large ones)
  // we let the dot-grid canvas background show through so the transition from
  // blank → rendered flow is a single frame instead of blank → spinner → flow.
  return null;
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div
      style={{
        display: 'flex',
        height: '100%',
        minHeight: 300,
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 24px',
        fontFamily: T.fontFamily,
      }}
    >
      <div
        style={{
          borderRadius: T.radiusMd,
          // Themed error surface — a translucent wash of the fault/negative
          // token so it follows Dark+/Light+/High-Contrast like everything else.
          border: `1px solid ${T.statusNegative}`,
          backgroundColor: T.bgElevated,
          padding: '12px 16px',
          fontSize: 13,
          color: T.statusNegative,
        }}
      >
        {message}
      </div>
    </div>
  );
}
