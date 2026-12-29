/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { FlowIntentView } from './components/FlowIntentView';
import { type FlowIntentViewData } from '../types';
import { validateFlowIntentData } from './validateFlowIntentData';
import './styles.css';

runPluginAppWhenReady<FlowIntentViewData, 'payload'>({
  pluginName: 'FlowIntent',
  rootClass: 'flow-intent-app',
  expectedSourceKind: 'payload',
  render: (data) => <FlowIntentView data={data} />,
  // The parser validates before transport; the webview repeats the full check
  // because createPluginApp applies it to initial and live data, so a dangling
  // edge or non-loop cycle shows an error instead of a crash or missing cards.
  validateData: validateFlowIntentData,
});
