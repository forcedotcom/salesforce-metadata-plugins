/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { Graph } from '../graph/Graph';
import type { AgentScriptData } from '../../types/AgentScriptData';

export interface AgentAppProps {
  data: AgentScriptData;
}

/**
 * Webview wrapper for the AgentScript overview graph.
 *
 * The host already parsed the `.agent` source and built a JSON-safe graph
 * payload (nodes + edges). We just feed it into <Graph>, which runs dagre
 * layout and renders React Flow.
 *
 * Scripts with parse errors never reach this component — the parser throws
 * and the host's plugin-error chrome takes over.
 */
export function AgentApp({ data }: AgentAppProps) {
  return (
    <div className="agent-app">
      <Graph
        graph={data.graph}
        emptyMessage="No agent definition to visualize."
      />
    </div>
  );
}
