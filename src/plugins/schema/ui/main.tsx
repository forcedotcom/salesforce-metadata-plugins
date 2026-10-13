/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import SchemaVisualization from './components/SchemaVisualization/SchemaVisualization';
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { SchemaERDData } from '../types/SchemaERDData';

/**
 * Extract object name from a .object-meta.xml file path.
 * e.g., "Broker__c.object-meta.xml" -> "Broker__c"
 */
function extractObjectNameFromFilePath(filePath: string): string | undefined {
  if (!filePath) return undefined;
  const fileName = filePath.split('/').pop() || filePath.split('\\').pop() || '';
  const objectMatch = fileName.match(/^(.+)\.object-meta\.xml$/);
  return objectMatch ? objectMatch[1] : undefined;
}

runPluginAppWhenReady<SchemaERDData, 'file' | 'payload'>({
  pluginName: 'Schema',
  rootClass: 'schema-app',
  expectedSourceKind: ['file', 'payload'],
  render: (data, context) => {
    const activeObjectName =
      context.kind === 'file'
        ? extractObjectNameFromFilePath(context.filePath)
        : data.metadata?.objectName;
    return (
      <SchemaVisualization
        data={data}
        activeObjectName={activeObjectName}
        selectableNodes={context.selectableNodes}
      />
    );
  },
  validateData: (data) => {
    if (!data.objects || !data.relationships) {
      return 'Schema data structure is missing required properties (objects or relationships)';
    }
    return null;
  },
});
