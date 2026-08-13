/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { IntentFlowCanvas } from './components/IntentFlowCanvas';
import type { IntentFlow } from '../types';
import './styles.css';

runPluginAppWhenReady<IntentFlow>({
  pluginName: 'FlowIntent',
  rootClass: 'flow-intent-app',
  render: (data) => <IntentFlowCanvas data={data} />,
  validateData: (data) => (data?.nodes?.length ? null : 'Flow Intent has no nodes'),
});
