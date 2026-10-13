/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { AgentApp } from './components/AgentApp';
import type { AgentScriptData } from '../types/AgentScriptData';
import './styles.css';

runPluginAppWhenReady<AgentScriptData, 'file' | 'payload'>({
  pluginName: 'Agent',
  rootClass: 'agent-app',
  expectedSourceKind: ['file', 'payload'],
  render: (data, context) => (
    <AgentApp data={data} selectableNodes={context.selectableNodes} />
  ),
  validateData: (data) => {
    if (!data?.graph || !Array.isArray(data.graph.nodes)) {
      return 'Agent script data is missing pre-built graph';
    }
    return null;
  },
});
