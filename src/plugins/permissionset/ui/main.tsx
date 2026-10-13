/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { PermissionSetPanel } from './components/PermissionSetPanel/PermissionSetPanel';
import { toPermissionSetView } from './components/PermissionSetPanel/toPermissionSetView';
import type { PermissionSetData } from '../types/PermissionSetData';
// Global stylesheet: gives html/body/#root/.permissionset-app `height: 100%` so
// the panel's flex column can distribute space to the scrollable list. Without
// this the sticky toolbar crowds the list.
import './styles.css';

runPluginAppWhenReady<PermissionSetData, 'file' | 'payload'>({
  pluginName: 'PermissionSet',
  rootClass: 'permissionset-app',
  expectedSourceKind: ['file', 'payload'],
  render: (data, context) => (
    <PermissionSetPanel
      fileName={context.kind === 'file' ? context.fileName : undefined}
      data={toPermissionSetView(data)}
      // undefined when the host feature-gates vibe-edit off — panel skips selection UI.
      selectableNodes={context.selectableNodes}
    />
  ),
  validateData: (data) =>
    data?.apiName ? null : 'Permission set data is missing required "apiName"',
});
