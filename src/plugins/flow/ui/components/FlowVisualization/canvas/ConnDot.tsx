/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The small connector dot at the top / bottom center of a node card. Cosmetic
 * only — the actual connector routing hits the card's edge midpoint; the dot
 * just makes the "connectors plug in here" affordance explicit.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';

export function ConnDot({ top }: { top?: boolean }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        transform: 'translateX(-50%)',
        [top ? 'top' : 'bottom']: -4,
        width: 8,
        height: 8,
        borderRadius: '50%',
        backgroundColor: T.textMuted,
        border: `2px solid ${T.canvasBg}`,
      }}
    />
  );
}
