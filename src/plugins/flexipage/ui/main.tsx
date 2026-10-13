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
  expectedSourceKind: ['file', 'payload'],
  render: (data, context) => {
    const uemContext =
      context.kind === 'file'
        ? { filePath: context.filePath, fileName: context.fileName }
        : {};
    return (
      <UEMVisualization data={data} context={uemContext} selectableNodes={context.selectableNodes} />
    );
  },
});
