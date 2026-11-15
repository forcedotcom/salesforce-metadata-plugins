/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Element-selection panel — the mode the sidebar switches to when an element
 * is clicked on the canvas. Shows the element's tile + type header, its core
 * Properties group, and any element-specific detail groups produced by the
 * parser.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { ShapedTile } from '../ShapedTile';
import type { FlowNodeView } from '../../../../types/FlowData';
import { BackToFlowButton, type RowSelection } from './primitives';
import { DetailGroup, PropertiesGroup } from './DetailGroup';
import { tp } from '../../../i18n/parserLabels';

export function SelectedElement({
  node,
  onBack,
  selection,
}: {
  node: FlowNodeView;
  onBack: () => void;
  /** When set, every inspector row (Properties + detail groups) is individually selectable for vibe-edit. */
  selection?: RowSelection;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <BackToFlowButton onBack={onBack} />

      {/* Element identity header. */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '14px 16px',
          borderBottom: `1px solid ${T.separator}`,
        }}
      >
        <ShapedTile kind={node.kind} size={34} glyph={18} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: T.textBright, lineHeight: 1.25 }}>
            {node.label}
          </div>
          <div style={{ fontSize: 11, color: T.textMuted }}>{tp(node.typeLabel)}</div>
        </div>
      </div>

      <div style={{ padding: '14px 16px' }}>
        {/* Core properties first, mirroring Flow Builder's element panel:
            Label, API Name, Description. The API name is the element's `id`. */}
        <PropertiesGroup node={node} selection={selection} />
        {(node.details ?? []).map((g, i) => (
          <DetailGroup
            key={`${g.title}-${i}`}
            group={g}
            elementId={node.id}
            groupIndex={i}
            selection={selection}
          />
        ))}
      </div>
    </div>
  );
}
