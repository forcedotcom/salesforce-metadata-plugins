/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import ReactDOM from 'react-dom/client';
import SchemaVisualization from './components/SchemaVisualization/SchemaVisualization';
import {
  ErrorBoundary,
  setupErrorHandlers,
  ErrorBuilder,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import { SchemaERDData } from '../types/SchemaERDData';

setupErrorHandlers();

declare global {
  interface Window {
    __PLUGIN_DATA__: unknown;
    __PLUGIN_CONTEXT__: {
      filePath: string;
      fileName: string;
    };
    __FILE_ID__?: string;
  }
}

function App() {
  const pluginData = window.__PLUGIN_DATA__ as SchemaERDData;
  const currentContext = window.__PLUGIN_CONTEXT__ || { filePath: '', fileName: '' };

  if (!pluginData) {
    ErrorBuilder.create()
      .category(ErrorCategory.Rendering)
      .message('Schema data is missing or invalid')
      .context({
        filePath: currentContext.filePath,
        reason: 'Failed to receive plugin data from host',
      })
      .send();
    return null;
  }

  if (!pluginData.objects || !pluginData.relationships) {
    console.error('[Schema React App] Invalid data structure:', pluginData);
    ErrorBuilder.create()
      .category(ErrorCategory.Rendering)
      .message('Schema data structure is missing required properties (objects or relationships)')
      .context({
        filePath: currentContext.filePath,
        hasObjects: String(!!pluginData.objects),
        hasRelationships: String(!!pluginData.relationships),
      })
      .send();
    return null;
  }

  // Extract active object name from the file context
  const activeObjectName = extractObjectNameFromFilePath(currentContext.filePath);

  return (
    <ErrorBoundary>
      <SchemaVisualization data={pluginData} activeObjectName={activeObjectName} />
    </ErrorBoundary>
  );
}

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

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
