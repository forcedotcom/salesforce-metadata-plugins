/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Element-detail groups: a titled block of label/value rows with an optional
 * footnote. Used by every element inspector via `SelectedElement`.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import type { FlowDetailGroupView, FlowNodeView } from '../../../../types/FlowData';
import { PropRow } from './primitives';

/**
 * The leading "Properties" group every element shows — Label, API Name, and
 * (full-width) Description, matching Flow Builder's element configuration
 * panel. Label/API Name use the same two-column row as DetailGroup; the
 * description gets its own full-width block since it can run long.
 */
export function PropertiesGroup({ node }: { node: FlowNodeView }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div
        style={{
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: 0.5,
          textTransform: 'uppercase',
          color: T.textMuted,
          marginBottom: 5,
        }}
      >
        Properties
      </div>
      <PropRow label="Label" value={node.label} />
      {/* Synthetic nodes (group summaries, the Start bookend) carry a prefixed
          id that isn't a real API name, so only show API Name for genuine
          elements. */}
      {node.kind !== 'group' && node.kind !== 'start' ? (
        <PropRow label="API Name" value={node.id} />
      ) : null}
      {node.description ? (
        <div style={{ marginTop: 6 }}>
          <div style={{ fontSize: 11.5, color: T.textMuted, marginBottom: 2 }}>Description</div>
          <div
            style={{
              fontSize: 12.5,
              color: T.textPrimary,
              lineHeight: 1.5,
              wordBreak: 'break-word',
            }}
          >
            {node.description}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DetailGroup({ group }: { group: FlowDetailGroupView }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div
        style={{
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: 0.5,
          textTransform: 'uppercase',
          color: T.textMuted,
          marginBottom: 5,
        }}
      >
        {group.title}
      </div>
      {(group.rows ?? []).map((r, i) => (
        <div
          key={`${r.label}-${i}`}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 12,
            padding: '3px 0',
            borderBottom: `1px solid ${T.separator}`,
          }}
        >
          <span
            style={{
              color: T.textSecondary,
              fontFamily: T.fontFamilyMono,
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}
          >
            {r.label}
          </span>
          {r.value ? (
            <span
              style={{
                color: T.textPrimary,
                fontFamily: T.fontFamilyMono,
                textAlign: 'right',
                wordBreak: 'break-word',
                minWidth: 0,
              }}
            >
              {r.value}
            </span>
          ) : null}
        </div>
      ))}
      {group.note ? (
        <div style={{ fontSize: 11, color: T.textMuted, fontStyle: 'italic', marginTop: 4 }}>
          {group.note}
        </div>
      ) : null}
    </div>
  );
}
