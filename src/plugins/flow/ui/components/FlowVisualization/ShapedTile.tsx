/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The element's icon tile. Uses the Flow Builder full-tile SVGs (colored
 * background + white glyph baked in) from `FlowIcons`, wrapped in a
 * fixed-square span so callers can drop it into any flex row without stretch
 * or squish.
 */

import React from 'react';
import { FlowIcon } from '../../../../../shared/components/FlowIcons';
import type { FlowNodeKind } from '../../../types/FlowData';

export function ShapedTile({ kind, size }: { kind: FlowNodeKind; size: number; glyph?: number }) {
  return (
    <span
      style={{
        flexShrink: 0,
        width: size,
        height: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <FlowIcon kind={kind} size={size} />
    </span>
  );
}
