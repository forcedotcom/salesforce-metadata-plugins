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
import { FlowIcon } from '../../../../../../shared/components/FlowIcons';
import type { FlowNodeView, FlowStageStep } from '../../../../types/FlowData';
import { BackToFlowButton, PropRow } from './primitives';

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
  if (sub.endsWith('interactivestep')) return 'Interactive Step';
  if (sub.endsWith('backgroundstep')) return 'Background Step';
  return 'Stage Step';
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
          <PropRow label="Label" value={step.label} />
          <PropRow label="API Name" value={step.name} />
          {step.stepSubtype ? <PropRow label="Step Subtype" value={step.stepSubtype} /> : null}
          {step.actionType ? <PropRow label="Action Type" value={step.actionType} /> : null}
          {step.actionName ? <PropRow label="Action Name" value={step.actionName} /> : null}
          <PropRow label="Stage" value={stage.label} />
        </div>
      </div>
    </div>
  );
}
