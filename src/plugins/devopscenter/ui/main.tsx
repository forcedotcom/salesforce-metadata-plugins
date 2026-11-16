/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { DevOpsCenterView } from './components/DevOpsCenterView';
import type { DevOpsCenterViewData } from '../types';
import './styles.css';

runPluginAppWhenReady<DevOpsCenterViewData, 'payload'>({
  pluginName: 'DevOpsCenter',
  rootClass: 'devopscenter-app',
  expectedSourceKind: 'payload',
  render: (data) => <DevOpsCenterView data={data} />,
  // The parser validates before transport; createPluginApp also runs this
  // check on the initial data and on every live update.
  validateData: (data) =>
    Array.isArray(data?.workItems) ? null : 'DevOps Center data has no work items',
});
