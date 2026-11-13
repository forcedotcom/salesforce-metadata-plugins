/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { type SelectableNode } from '@salesforce/metadata-core-sdk';
import { useVibeEdit } from '@salesforce/metadata-core-sdk/vibe-edit';
import type { FlowCanvasNodeActivation } from '@sfdc-internal/reusable-flow-canvas';
import { ChevronRight } from './ChromeIcons';
import { FlowInfoSidebar } from './sidebar';
import { ErrorState, EmptyState } from './canvas';
import { SCHEMA_TOKENS as T } from './theme';
import { FlowCanvasHost } from './FlowCanvasHost';
import {
  type CanvasSelection,
  selectionForCanvasNode,
  selectionForMvId,
} from './canvasIds';
import type { FlowModelView } from '../../../types/FlowData';

interface FlowVisualizationProps {
  fileName?: string;
  pluginName?: string;
  model?: FlowModelView;
  error?: string;
  selectableNodes?: SelectableNode[];
}

export function FlowVisualization({
  model,
  error,
  fileName,
  selectableNodes,
}: FlowVisualizationProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedStep, setSelectedStep] = useState<{
    stageId: string;
    stepName: string;
  } | null>(null);

  useEffect(() => {
    setSelectedId(null);
    setSelectedGroupId(null);
    setSelectedStep(null);
    setSidebarOpen(false);
  }, [model?.sourcePath]);

  const openSelection = useCallback((selection: CanvasSelection | null) => {
    if (!selection) return;
    if (selection.kind === 'node') {
      setSelectedId(selection.id);
      setSelectedGroupId(null);
      setSelectedStep(null);
    } else if (selection.kind === 'group') {
      setSelectedId(null);
      setSelectedGroupId(selection.id);
      setSelectedStep(null);
    } else {
      setSelectedId(null);
      setSelectedGroupId(null);
      setSelectedStep({ stageId: selection.stageId, stepName: selection.stepName });
    }
    setSidebarOpen(true);
  }, []);

  const handleNodeActivate = useCallback(
    (identity: FlowCanvasNodeActivation) => {
      if (model) openSelection(selectionForCanvasNode(identity, model));
    },
    [model, openSelection]
  );

  const {
    toggleButton: vibeToggle,
    overlay: vibeOverlay,
    panel: vibePanel,
    selectMode: vibeSelectMode,
    toggle: vibeToggleNode,
  } = useVibeEdit({
    nodes: selectableNodes ?? [],
    fileName,
    options: {
      selectLabel: 'Select to Edit',
      selectingLabel: 'Selecting…',
      onActivate: (id) => {
        if (model) openSelection(selectionForMvId(id, model));
      },
    },
  });

  const selectedNode = useMemo(
    () => model?.nodes.find((node) => node.id === selectedId) ?? null,
    [model, selectedId]
  );
  const selectedGroup = useMemo(
    () => model?.groups?.find((group) => group.id === selectedGroupId) ?? null,
    [model, selectedGroupId]
  );
  const { selectedStepStage, selectedStepData } = useMemo(() => {
    if (!model || !selectedStep) {
      return { selectedStepStage: null, selectedStepData: null };
    }
    const stage = model.nodes.find((node) => node.id === selectedStep.stageId) ?? null;
    const step = stage?.steps?.find((item) => item.name === selectedStep.stepName) ?? null;
    return { selectedStepStage: stage, selectedStepData: step };
  }, [model, selectedStep]);

  const rowSelection = useMemo(
    () => ({
      selectMode: vibeSelectMode,
      onToggle: (rowId: string) => vibeToggleNode('detail', rowId),
    }),
    [vibeSelectMode, vibeToggleNode]
  );

  return (
    <div className="flow-visualization">
      <div className="flow-visualization__body">
        <div
          className={`flow-sidebar-clip${model && sidebarOpen ? ' flow-sidebar-clip--open' : ''}`}
          aria-hidden={!(model && sidebarOpen)}
        >
          {model ? (
            <div className="flow-sidebar-content">
              <FlowInfoSidebar
                model={model}
                selectedNode={selectedNode}
                selectedGroup={selectedGroup}
                selectedStepStage={selectedStepStage}
                selectedStep={selectedStepData}
                onClearSelection={() => {
                  setSelectedId(null);
                  setSelectedGroupId(null);
                  setSelectedStep(null);
                }}
                onClose={() => setSidebarOpen(false)}
                rowSelection={rowSelection}
              />
            </div>
          ) : null}
        </div>

        <div className="flow-canvas-column">
          {error ? (
            <ErrorState message={error} />
          ) : model ? (
            <FlowCanvasHost model={model} onNodeActivate={handleNodeActivate} />
          ) : (
            <EmptyState />
          )}

          {vibeOverlay}
          {vibePanel}

          {vibeToggle ? <div className="flow-canvas-toolbar">{vibeToggle}</div> : null}

          {model && !sidebarOpen ? (
            <button
              type="button"
              className="flow-information-button"
              onClick={() => setSidebarOpen(true)}
            >
              <ChevronRight size={14} />
              Flow Information
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
