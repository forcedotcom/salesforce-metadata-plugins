/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Loop bracket chips. Flow Builder's Auto-Layout Canvas labels the loop's two
 * outgoing paths with "For Each" (feeds the body) and "After Last" (exits the
 * loop). We surface just those chips — no bracket outline — anchored at the
 * loop card's exit column and to its right, respectively. The body-return
 * spine and After-Last continuation are drawn as regular connectors on the
 * canvas layer.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import type { PlacedLoop } from '../layout';
import { t } from '../../../i18n';

const CHIP_PAD_X = 8;
const CHIP_H = 20;

function BracketChip({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        left: x,
        transform: 'translate(-50%, -50%)',
        height: CHIP_H,
        display: 'inline-flex',
        alignItems: 'center',
        padding: `0 ${CHIP_PAD_X}px`,
        borderRadius: CHIP_H / 2,
        border: `1px solid ${T.borderDefault}`,
        background: T.bgSurface,
        color: T.textSecondary,
        fontFamily: T.fontFamily,
        fontSize: 11,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        lineHeight: 1,
      }}
    >
      {text}
    </div>
  );
}

export function LoopBracket({ loop }: { loop: PlacedLoop }) {
  return (
    <>
      <BracketChip x={loop.forEachChip.x} y={loop.forEachChip.y} text={t('edge.forEach')} />
      <BracketChip x={loop.afterLastChip.x} y={loop.afterLastChip.y} text={t('edge.afterLast')} />
    </>
  );
}

