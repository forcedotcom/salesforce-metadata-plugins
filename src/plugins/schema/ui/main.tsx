/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import SchemaVisualization from './components/SchemaVisualization/SchemaVisualization';
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { SchemaERDData } from '../types/SchemaERDData';
import { applySchemaTranslations, collectSchemaTranslationItems } from '../localization';

/**
 * Extract object name from file path
 * e.g., "Broker__c.object-meta.xml" -> "Broker__c"
 */
function extractObjectNameFromFilePath(filePath: string): string | undefined {
  if (!filePath) return undefined;

  // Extract filename from path
  const fileName = filePath.split('/').pop() || filePath.split('\\').pop() || '';

  // Match .object-meta.xml files
  const objectMatch = fileName.match(/^(.+)\.object-meta\.xml$/);
  if (objectMatch) {
    return objectMatch[1];
  }

  return undefined;
}

runPluginAppWhenReady<SchemaERDData, 'file'>({
  pluginName: 'Schema',
  rootClass: 'schema-app',
  expectedSourceKind: 'file',
  render: (data, context) => {
    const activeObjectName = extractObjectNameFromFilePath(context.filePath);
    return (
      <SchemaVisualization
        data={data}
        activeObjectName={activeObjectName}
        selectableNodes={context.selectableNodes}
      />
    );
  },
  translate: {
    collect: collectSchemaTranslationItems,
    apply: applySchemaTranslations,
  },
  validateData: (data) => {
    if (!data.objects || !data.relationships) {
      return 'Schema data structure is missing required properties (objects or relationships)';
    }
    return null;
  },
});
