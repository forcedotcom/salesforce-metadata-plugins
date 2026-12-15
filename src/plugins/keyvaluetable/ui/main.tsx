/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { KeyValuePanel } from './components/KeyValuePanel';
import type { KeyValueTableData } from '../types/KeyValueTableData';
import './styles.css';

runPluginAppWhenReady<KeyValueTableData, 'file'>({
  pluginName: 'KeyValueTable',
  rootClass: 'keyvaluetable-app',
  expectedSourceKind: 'file',
  render: (data, context) => (
    <KeyValuePanel
      data={data}
      selectableNodes={context.selectableNodes}
      fileName={context.fileName}
    />
  ),
  validateData: (data) =>
    data?.apiName && Array.isArray(data.entries) && Array.isArray(data.lists)
      ? null
      : 'Metadata data is missing required "apiName", "entries" or "lists"',
});
