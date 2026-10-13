/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { FlowVisualization } from './components/FlowVisualization/FlowVisualization';
import type { FlowModel } from '../types/FlowData';
import './styles.css';

runPluginAppWhenReady<FlowModel, 'file' | 'payload'>({
  pluginName: 'Flow',
  rootClass: 'flow-app',
  expectedSourceKind: ['file', 'payload'],
  render: (data, context) => (
    <FlowVisualization
      model={data}
      fileName={context.kind === 'file' ? context.fileName : undefined}
      pluginName="Salesforce Flow"
      selectableNodes={context.selectableNodes}
    />
  ),
  validateData: (data) => (data?.nodes?.length ? null : 'Flow has no elements'),
});
