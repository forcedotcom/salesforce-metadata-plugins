/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The sidebar's root: a floating card docked on the left with three mutually
 * exclusive modes based on selection state.
 *
 *   - element selected → `SelectedElement` (element inspector)
 *   - group selected   → `SelectedGroup` (group inspector)
 *   - nothing selected → flow-level (`FlowPropertiesSection` + `ResourcesSection`)
 *
 * We never stack element + flow-level content — repeating the flow-level
 * sections under every element selection was confusing.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { X } from '../ChromeIcons';
import type {
  FlowGroupView,
  FlowModelView,
  FlowNodeView,
  FlowStageStep,
} from '../../../../types/FlowData';
import { FlowPropertiesSection } from './FlowProperties';
import { ResourcesSection } from './Resources';
import { SelectedElement } from './SelectedElement';
import { SelectedGroup } from './SelectedGroup';
import { SelectedStep } from './SelectedStep';
import type { RowSelection } from './primitives';
import { t } from '../../../i18n';

export function FlowInfoSidebar({
  model,
  selectedNode,
  selectedGroup,
  selectedStepStage,
  selectedStep,
  onClearSelection,
  onClose,
  rowSelection,
}: {
  model: FlowModelView;
  selectedNode: FlowNodeView | null;
  selectedGroup: FlowGroupView | null;
  /** The stage node whose step is selected — carries the header context. */
  selectedStepStage: FlowNodeView | null;
  /** The step within that stage; when present, takes precedence over node/group. */
  selectedStep: FlowStageStep | null;
  onClearSelection: () => void;
  onClose: () => void;
  /**
   * Vibe-edit row selection, from `useVibeEdit`. When set, the element
   * inspector's rows become individually selectable (data-mv-id + click-toggle),
   * joining the same selection set as the canvas cards.
   */
  rowSelection?: RowSelection;
}) {
  return (
    <div
      style={{
        // Docked in its own column, but styled as a floating card — inset by a
        // margin, rounded, with a shadow so it lifts off the canvas.
        width: 312,
        flexShrink: 0,
        margin: 12,
        border: `1px solid ${T.panelBorder}`,
        borderRadius: T.radiusLg,
        backgroundColor: T.panelBg,
        boxShadow: T.shadowXl,
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 16px',
          backgroundColor: T.panelBg,
          borderBottom: `1px solid ${T.separator}`,
          // Follow the card's rounded top as content scrolls under the header.
          borderTopLeftRadius: T.radiusLg,
          borderTopRightRadius: T.radiusLg,
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 700, color: T.textBright }}>
          {selectedStep && selectedStepStage
            ? t('sidebar.stepDetails')
            : selectedNode
              ? t('sidebar.elementDetails')
              : selectedGroup
                ? t('sidebar.groupDetails')
                : t('info.flowInformation')}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('action.close')}
          style={{
            background: 'none',
            border: 'none',
            color: T.textMuted,
            cursor: 'pointer',
            padding: 2,
            display: 'flex',
          }}
        >
          <X size={18} />
        </button>
      </div>

      {selectedStep && selectedStepStage ? (
        <SelectedStep stage={selectedStepStage} step={selectedStep} onBack={onClearSelection} />
      ) : selectedNode ? (
        <SelectedElement node={selectedNode} onBack={onClearSelection} selection={rowSelection} />
      ) : selectedGroup ? (
        <SelectedGroup group={selectedGroup} model={model} onBack={onClearSelection} />
      ) : (
        <>
          {/* Start configuration is no longer a flow-level section — it lives
              in the Start element's inspector (click the Start node), so it
              follows the same element-details pattern as everything else. */}
          <FlowPropertiesSection model={model} />
          <ResourcesSection model={model} />
        </>
      )}
    </div>
  );
}
