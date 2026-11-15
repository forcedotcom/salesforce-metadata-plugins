/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * A Flow Orchestrator stage container. Renders the stage as a card with a
 * colored header band (stage name), a "N Steps" section label, and one row
 * per `<stageSteps>`. Step rows show an icon keyed by stepSubtype
 * (interactive vs background) and the step label.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { FlowIcon } from '@shared/components/FlowIcons';
import { STAGE_HEADER_H, STAGE_STEPS_LABEL_H, STEP_ROW_H } from '../layout';
import type { Placed } from '../layout';
import type { FlowStageStep } from '../../../../types/FlowData';
import { flowStepId } from '../../../../flowSelectionGraph';
import { ConnDot } from './ConnDot';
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

export function StageCard({
  placed,
  selected,
  onSelect,
  onStepSelect,
  selectedStepName,
}: {
  placed: Placed;
  selected: boolean;
  onSelect: (id: string) => void;
  onStepSelect?: (stageId: string, stepName: string) => void;
  selectedStepName?: string | null;
}) {
  const { node } = placed;
  const steps = node.steps ?? [];
  return (
    <div
      data-no-pan
      data-mv-id={node.id}
      onClick={() => onSelect(node.id)}
      title={node.description ?? node.label}
      style={{
        position: 'absolute',
        left: placed.x,
        top: placed.y,
        width: placed.w,
        minHeight: placed.h,
        boxSizing: 'border-box',
        backgroundColor: T.bgElevated,
        border: `1px solid ${selected ? T.interactivePrimary : T.borderDefault}`,
        // When not click-selected, emit NO inline outline (undefined, not 'none'):
        // an inline `outline: none` outranks the core-sdk `[data-mv-hover]` /
        // `[data-mv-selected]` stylesheet rules, silently suppressing the vibe-edit
        // hover/marquee highlight. Omitting the property lets those rules paint.
        outline: selected ? `1px solid ${T.interactivePrimary}` : undefined,
        borderRadius: T.radiusMd,
        boxShadow: selected ? T.shadowXl : T.panelShadow,
        cursor: 'pointer',
        overflow: 'hidden',
      }}
    >
      <ConnDot top />
      <ConnDot />
      {/* Header band — carries the stage label, colored with the orchestration
          accent so the container reads as an orchestrator element. */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          height: STAGE_HEADER_H,
          padding: '0 12px',
          boxSizing: 'border-box',
          backgroundColor: T.bgElevated,
          color: T.textBright,
          borderBottom: `1px solid ${T.separator}`,
        }}
      >
        <span
          style={{
            flexShrink: 0,
            width: 24,
            height: 24,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: T.textPrimary,
          }}
        >
          <FlowIcon kind="stage" size={24} />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              lineHeight: 1.2,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {node.label}
          </div>
        </div>
      </div>

      {/* Section label: "N Steps" */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: STAGE_STEPS_LABEL_H,
          padding: '0 12px',
          fontSize: 11,
          fontWeight: 700,
          color: T.textSecondary,
          textTransform: 'uppercase',
          letterSpacing: 0.5,
          borderBottom: `1px solid ${T.separator}`,
        }}
      >
        <span>
          {steps.length} {steps.length === 1 ? t('count.step') : t('count.steps')}
        </span>
      </div>

      {/* One row per stage step — clickable, opens step details in sidebar. */}
      <div>
        {steps.map((step, i) => {
          const isSelected = selectedStepName === step.name;
          return (
            <div
              key={step.name}
              data-no-pan
              data-mv-id={flowStepId(node.id, step.name)}
              onClick={(e) => {
                e.stopPropagation();
                onStepSelect?.(node.id, step.name);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                height: STEP_ROW_H,
                padding: '0 12px',
                boxSizing: 'border-box',
                borderBottom: i < steps.length - 1 ? `1px solid ${T.separator}` : 'none',
                color: T.textPrimary,
                cursor: 'pointer',
                backgroundColor: isSelected ? T.bgSurfaceHover : 'transparent',
              }}
              title={step.actionName ? `${step.label} (${step.actionName})` : step.label}
            >
              <span
                style={{
                  flexShrink: 0,
                  width: 22,
                  height: 22,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FlowIcon kind={stepIconKind(step)} size={22} />
              </span>
              <div
                style={{
                  minWidth: 0,
                  flex: 1,
                  fontSize: 12.5,
                  fontWeight: 600,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {step.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
