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
import { flowRowId, FLOW_PROPERTIES_GROUP_KEY } from '../../../../flowSelectionGraph';
import { PropRow, rowSelectionProps, type RowSelection } from './primitives';
import { t } from '../../../i18n';
import { tp } from '../../../i18n/parserLabels';

/**
 * The leading "Properties" group every element shows — Label, API Name, and
 * (full-width) Description, matching Flow Builder's element configuration
 * panel. Label/API Name use the same two-column row as DetailGroup; the
 * description gets its own full-width block since it can run long.
 */
export function PropertiesGroup({
  node,
  selection,
}: {
  node: FlowNodeView;
  /** When set, each Properties row becomes an individually selectable vibe-edit target. */
  selection?: RowSelection;
}) {
  // Row ids mirror the parser's projection (flowSelectionGraph.elementRowNodes):
  // the fixed Properties group key, the row's label, and index 0 (labels are
  // unique within Properties). Byte-identical to what the parser emitted, so the
  // engine resolves a clicked row by pure id lookup.
  const propRowId = (label: string) => flowRowId(node.id, FLOW_PROPERTIES_GROUP_KEY, label, 0);
  const descId = propRowId('Description');
  const descSel = rowSelectionProps(descId, selection);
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
        {t('prop.properties')}
      </div>
      <PropRow label={t('prop.label')} value={node.label} rowId={propRowId('Label')} selection={selection} />
      {/* Synthetic nodes (group summaries, the Start bookend) carry a prefixed
          id that isn't a real API name, so only show API Name for genuine
          elements. */}
      {node.kind !== 'group' && node.kind !== 'start' ? (
        <PropRow
          label={t('prop.apiName')}
          value={node.id}
          rowId={propRowId('API Name')}
          selection={selection}
        />
      ) : null}
      {node.description ? (
        <div style={{ marginTop: 6 }}>
          {/* The "Description" tag is inert; only the description TEXT is
              selectable, matching the value-only rule for the two-column rows. */}
          <div style={{ fontSize: 11.5, color: T.textMuted, marginBottom: 2 }}>{t('section.description')}</div>
          <div
            {...descSel}
            style={{
              fontSize: 12.5,
              color: T.textPrimary,
              lineHeight: 1.5,
              wordBreak: 'break-word',
              ...descSel.style,
            }}
          >
            {node.description}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DetailGroup({
  group,
  elementId,
  groupIndex,
  selection,
}: {
  group: FlowDetailGroupView;
  /** Owning element's id — needed to derive per-row selection ids. */
  elementId?: string;
  /** This group's index within `node.details` — part of the row-id group key. */
  groupIndex?: number;
  /** When set (with elementId/groupIndex), each row is an individually selectable vibe-edit target. */
  selection?: RowSelection;
}) {
  // Group key mirrors the parser (flowSelectionGraph.elementRowNodes):
  // "<groupIndex>:<groupTitle>", so duplicate group titles can't collide.
  const groupKey =
    elementId !== undefined && groupIndex !== undefined
      ? `${groupIndex}:${group.title}`
      : undefined;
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
        {tp(group.title)}
      </div>
      {(group.rows ?? []).map((r, i) => {
        // Selection is scoped to the VALUE only — the row's label/tag is inert.
        const rowSel =
          elementId !== undefined && groupKey !== undefined
            ? rowSelectionProps(flowRowId(elementId, groupKey, r.label, i), selection)
            : {};
        return (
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
              {tp(r.label)}
            </span>
            {r.value ? (
              <span
                {...rowSel}
                style={{
                  color: T.textPrimary,
                  fontFamily: T.fontFamilyMono,
                  textAlign: 'right',
                  wordBreak: 'break-word',
                  minWidth: 0,
                  ...rowSel.style,
                }}
              >
                {r.value}
              </span>
            ) : null}
          </div>
        );
      })}
      {group.note ? (
        <div style={{ fontSize: 11, color: T.textMuted, fontStyle: 'italic', marginTop: 4 }}>
          {group.note}
        </div>
      ) : null}
    </div>
  );
}
