/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Group-selection panel — the sidebar mode when a 264 group container is
 * clicked. Header + properties + members list.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import type { FlowGroupView, FlowModelView } from '../../../../types/FlowData';
import { BackToFlowButton, PropRow } from './primitives';
import { t } from '../../../i18n';
import { tp } from '../../../i18n/parserLabels';

export function SelectedGroup({
  group,
  model,
  onBack,
}: {
  group: FlowGroupView;
  model: FlowModelView;
  onBack: () => void;
}) {
  const memberLabels = group.memberIds.map((id) => {
    const node = model.nodes.find((n) => n.id === id);
    return { id, label: node?.label ?? id, typeLabel: node?.typeLabel };
  });
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <BackToFlowButton onBack={onBack} />

      <div
        style={{
          padding: '14px 16px',
          borderBottom: `1px solid ${T.separator}`,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: T.textBright, lineHeight: 1.25 }}>
          {group.label}
        </div>
        {group.groupType ? (
          <div style={{ fontSize: 11, color: T.textMuted }}>{group.groupType}</div>
        ) : null}
      </div>

      <div style={{ padding: '14px 16px' }}>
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
          <PropRow label={t('prop.label')} value={group.label} />
          <PropRow label={t('prop.apiName')} value={group.id} />
          {group.groupType ? <PropRow label={t('row.type')} value={group.groupType} /> : null}
        </div>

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
            Members ({memberLabels.length})
          </div>
          {memberLabels.length === 0 ? (
            <div style={{ fontSize: 12, color: T.textMuted, fontStyle: 'italic' }}>
              {t('members.none')}
            </div>
          ) : (
            memberLabels.map((m) => (
              <div
                key={m.id}
                style={{
                  fontSize: 12,
                  padding: '4px 0',
                  borderBottom: `1px solid ${T.separator}`,
                }}
              >
                <div style={{ color: T.textPrimary, wordBreak: 'break-word' }}>{m.label}</div>
                {m.typeLabel ? (
                  <div style={{ fontSize: 11, color: T.textMuted }}>{tp(m.typeLabel)}</div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
