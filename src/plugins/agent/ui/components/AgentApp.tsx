/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useMemo, useState } from 'react';
import { useVibeEdit } from '@salesforce/metadata-core-sdk/vibe-edit';
import { type SelectableNode } from '@salesforce/metadata-core-sdk';
import { Graph } from '../graph/Graph';
import type { SubagentNodeData } from '../../extract/ast-to-graph.js';
import type { AgentScriptData } from '../../types/AgentScriptData';
import { SubagentDetailPanel } from './SubagentDetailPanel';
import { vibeEditLabelT } from '@shared/i18n/vibeEditLabels';
import { t } from '../i18n';

export interface AgentAppProps {
  data: AgentScriptData;
  /**
   * SelectionGraph (vibe-edit): the host-forwarded selectable nodes for this
   * `.agent` file, taken verbatim from `PLUGIN_DATA_RESPONSE.selectableNodes`.
   * The host produces them from the parser's `getSelectableNodes()` and
   * WITHHOLDS them (undefined) when vibe-edit is gated off — so their absence
   * is the feature-off signal. We pass them straight to `useVibeEdit`; there is
   * NO client-side recompute (the parser is the single source of truth), which
   * is what makes the host-side gate actually close the Select-to-Edit toggle.
   */
  selectableNodes?: SelectableNode[];
}

/**
 * Shared vibe-edit options: all layers (L1 graph, L2 detail) use the same
 * "Select to Edit" / "Selecting…" labels — matching the schema plugin so the
 * toggle reads consistently across visualizations.
 */
export const SHARED_VIBE_EDIT_OPTIONS = {
  selectLabel: vibeEditLabelT('vibeEdit.selectToEdit'),
  selectingLabel: vibeEditLabelT('vibeEdit.selectingEllipsis'),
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
export function AgentApp({ data, selectableNodes }: AgentAppProps) {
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

  // Vibe-edit selection: feed the marquee overlay + prompt panel the
  // HOST-PROVIDED selectable nodes (no client-side recompute — the parser's
  // getSelectableNodes is the single source of truth). When the host withholds
  // them (vibe-edit gated off), `selectableNodes` is undefined → we pass `[]`
  // and `useVibeEdit` renders NO toggle/overlay/panel (graceful degradation to
  // a plain graph). The hook owns select-mode state, DOM tagging, chip
  // generation, and the SUBMIT_EDIT handoff to the host. `onActivate`
  // (double-click) drills into a subagent WITHOUT leaving select-mode, so the
  // user can then select that subagent's actions at L2.
  const { toggleButton, overlay, panel, selectMode } = useVibeEdit({
    nodes: selectableNodes ?? [],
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
          emptyMessage={t('graph.empty')}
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
          // Gate L2 on the same signal as L1: only offer detail selection when
          // the host actually forwarded selectable nodes (vibe-edit enabled).
          // L2's node list is view-dependent (per open subagent) so it can't be
          // host-provided directly, but its availability follows the host gate.
          vibeEditEnabled={(selectableNodes?.length ?? 0) > 0}
        />
      )}
    </div>
  );
}
