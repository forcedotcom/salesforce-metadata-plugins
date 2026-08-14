/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import UEMVisualization from '../../../shared/uem/ui/components/UEMVisualization/UEMVisualization';
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';

runPluginAppWhenReady({
  pluginName: 'FlexiPage',
  rootClass: 'flexipage-app',
  expectedSourceKind: 'file',
  render: (data, context) => (
    <UEMVisualization data={data} context={context} selectableNodes={context.selectableNodes} />
  ),
});
