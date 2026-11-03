/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Stage-step selection panel — shown when a `<stageSteps>` row inside a Flow
 * Orchestrator stage container is clicked on the canvas. Mirrors the shape of
 * `SelectedElement`: back button, identity header, then a Properties block
 * listing the step's raw XML fields.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { FlowIcon } from '@shared/components/FlowIcons';
import type { FlowNodeView, FlowStageStep } from '../../../../types/FlowData';
import { BackToFlowButton, PropRow } from './primitives';
import { t } from '../../../i18n';

function stepIconKind(
  step: FlowStageStep
): 'managedContentStep' | 'interactiveStep' | 'subflow' | 'action' {
  // Subtypes may be bare (`interactiveStep`) or prefixed with a domain qualifier
  // (`ManagedContentRoleInteractiveStep`); actionTypes mirror the same shape
  // (`stepInteractive` / `managedContentRoleStepInteractive`). Managed Content
  // role interactive steps get the checklist "task" icon; other interactive
  // steps get the person glyph; background steps get the subflow glyph.
  const sub = (step.stepSubtype ?? '').toLowerCase();
  const type = (step.actionType ?? '').toLowerCase();
  if (sub === 'managedcontentroleinteractivestep' || type === 'managedcontentrolestepinteractive') {
    return 'managedContentStep';
  }
  if (sub.endsWith('interactivestep') || type.endsWith('stepinteractive')) {
    return 'interactiveStep';
  }
  if (sub.endsWith('backgroundstep') || type.endsWith('stepbackground')) {
    return 'subflow';
  }
  return 'action';
}

function stepTypeLabel(step: FlowStageStep): string {
  const sub = (step.stepSubtype ?? '').toLowerCase();
  if (sub.endsWith('interactivestep')) return t('type.interactiveStep');
  if (sub.endsWith('backgroundstep')) return t('type.backgroundStep');
  return t('type.stageStep');
}

export function SelectedStep({
  stage,
  step,
  onBack,
}: {
  stage: FlowNodeView;
  step: FlowStageStep;
  onBack: () => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <BackToFlowButton onBack={onBack} />

      {/* Step identity header. */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '14px 16px',
          borderBottom: `1px solid ${T.separator}`,
        }}
      >
        <span
          style={{
            flexShrink: 0,
            width: 34,
            height: 34,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <FlowIcon kind={stepIconKind(step)} size={26} />
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: T.textBright, lineHeight: 1.25 }}>
            {step.label}
          </div>
          <div style={{ fontSize: 11, color: T.textMuted }}>{stepTypeLabel(step)}</div>
        </div>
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
          <PropRow label={t('prop.label')} value={step.label} />
          <PropRow label={t('prop.apiName')} value={step.name} />
          {step.stepSubtype ? (
            <PropRow label={t('prop.stepSubtype')} value={step.stepSubtype} />
          ) : null}
          {step.actionType ? (
            <PropRow label={t('prop.actionType')} value={step.actionType} />
          ) : null}
          {step.actionName ? (
            <PropRow label={t('prop.actionName')} value={step.actionName} />
          ) : null}
          <PropRow label={t('prop.stage')} value={stage.label} />
        </div>
      </div>
    </div>
  );
}
