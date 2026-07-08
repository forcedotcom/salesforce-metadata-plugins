/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useState } from 'react';
import { Graph } from '../graph/Graph';
import type { SubagentNodeData } from '../../extract/ast-to-graph.js';
import type { AgentScriptData } from '../../types/AgentScriptData';
import { SubagentDetailPanel } from './SubagentDetailPanel';

export interface AgentAppProps {
  data: AgentScriptData;
}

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

  const handleSubagentClick = useCallback((node: SubagentNodeData) => {
    setSelected(node);
  }, []);

  const handleBack = useCallback(() => setSelected(null), []);

  // While the detail overlay is open, mark the graph subtree `inert` (and
  // `aria-hidden`) so tab and screen-reader focus stay on the overlay. The
  // `inert` attribute is a polyfill-free way to disable an entire subtree —
  // React 19 has first-class support, and older renderers fall back to the
  // DOM attribute (which all modern browsers honor).
  const overlayOpen = selected !== null;
  return (
    <div className="agent-app">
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
      {selected && (
        // Keyed by subagent label so React discards the entire panel subtree
        // when the user opens a different subagent. That resets internal
        // state (selected action, ReactFlow viewport, derived legend) and
        // guarantees the pill icons rebuild from the new subagent's data.
        <SubagentDetailPanel
          key={selected.label}
          subagent={selected}
          onBack={handleBack}
        />
      )}
    </div>
  );
}
