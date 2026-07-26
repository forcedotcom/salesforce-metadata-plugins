/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useMemo, useState } from 'react';
import { useVibeEdit } from '@salesforce/metadata-core-sdk';
import { Graph } from '../graph/Graph';
import type { SubagentNodeData } from '../../extract/ast-to-graph.js';
import type { AgentScriptData } from '../../types/AgentScriptData';
import { agentSelectableNodes } from '../../agentSelectionGraph.js';
import { SubagentDetailPanel } from './SubagentDetailPanel';

export interface AgentAppProps {
  data: AgentScriptData;
}

/**
 * Shared vibe-edit options: all layers (L1 graph, L2 detail) use the same
 * "Select" label for consistency.
 */
export const SHARED_VIBE_EDIT_OPTIONS = {
  selectLabel: 'Select',
  selectingLabel: 'Select',
} as const;

/**
 * Webview wrapper for the AgentScript overview graph.
 *
 * The host already parsed the `.agent` source and built a JSON-safe graph
 * payload (nodes + edges). We just feed it into <Graph>, which runs dagre
 * layout and renders React Flow. Clicking a subagent opens a full-canvas
 * detail overlay with the actions list and reasoning block; the overlay's
 * Back button returns to the graph view.
 *
 * Scripts with parse errors never reach this component — the parser throws
 * and the host's plugin-error chrome takes over.
 */
export function AgentApp({ data }: AgentAppProps) {
  const [selected, setSelected] = useState<SubagentNodeData | null>(null);

  // Look up a subagent's node data by its selectable node id (`subagent-<name>`),
  // so a double-click in select-mode can open the right detail overlay.
  const subagentById = useMemo(() => {
    const map = new Map<string, SubagentNodeData>();
    for (const n of data.graph.nodes) {
      if (n.data.nodeType === 'subagent') {
        map.set(n.id, n.data as SubagentNodeData);
      }
    }
    return map;
  }, [data]);

  // Vibe-edit selection: project the subagent nodes and wire the marquee
  // overlay + prompt panel. The hook owns select-mode state, DOM tagging,
  // chip generation, and the SUBMIT_EDIT handoff to the host. `onActivate`
  // (double-click) drills into a subagent WITHOUT leaving select-mode, so the
  // user can then select that subagent's actions at L2.
  const selectableNodes = useMemo(() => agentSelectableNodes(data), [data]);
  const { toggleButton, overlay, panel, selectMode } = useVibeEdit({
    nodes: selectableNodes,
    options: {
      ...SHARED_VIBE_EDIT_OPTIONS,
      onActivate: (nodeId) => {
        const node = subagentById.get(nodeId);
        if (node) setSelected(node);
      },
    },
  });

  const handleSubagentClick = useCallback(
    (node: SubagentNodeData) => {
      // While selecting, a single click is a selection gesture (handled by the
      // marquee overlay). Drilling into a subagent in select-mode is a
      // double-click, routed through the hook's onActivate above.
      if (selectMode) return;
      setSelected(node);
    },
    [selectMode]
  );

  const handleBack = useCallback(() => setSelected(null), []);

  // While the detail overlay is open, mark the graph subtree `inert` (and
  // `aria-hidden`) so tab and screen-reader focus stay on the overlay. The
  // `inert` attribute is a polyfill-free way to disable an entire subtree —
  // React 19 has first-class support, and older renderers fall back to the
  // DOM attribute (which all modern browsers honor).
  const overlayOpen = selected !== null;
  return (
    <div className="agent-app">
      {/* Select-mode toggle — floats over the canvas, top-right. */}
      <div className="agent-app__vibe-toggle">{toggleButton}</div>
      {/* Marquee overlay — covers the canvas; inert unless select-mode is on. */}
      {overlay}
      <div
        className="agent-app__graph"
        aria-hidden={overlayOpen ? true : undefined}
        // @ts-expect-error `inert` is a valid DOM attribute; React's types
        // gained it in 19.0 — until our peer types catch up we set it raw.
        inert={overlayOpen ? '' : undefined}
      >
        <Graph
          graph={data.graph}
          emptyMessage="No agent definition to visualize."
          onSubagentClick={handleSubagentClick}
        />
      </div>
      {/* Prompt / chip / submit panel — bottom-docked when a selection exists. */}
      {panel}
      {selected && (
        // Keyed by subagent label so React discards the entire panel subtree
        // when the user opens a different subagent. That resets internal
        // state (selected action, ReactFlow viewport, derived legend) and
        // guarantees the pill icons rebuild from the new subagent's data.
        <SubagentDetailPanel
          key={selected.label}
          subagent={selected}
          onBack={handleBack}
          filePath={data.filePath}
        />
      )}
    </div>
  );
}
