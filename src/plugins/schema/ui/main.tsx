/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import SchemaVisualization from './components/SchemaVisualization/SchemaVisualization';
import {
  setupErrorHandlers,
  ErrorBuilder,
  ErrorCategory,
  getPluginData,
} from '@salesforce/metadata-core-sdk';
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary';
import { SchemaERDData } from '../types/SchemaERDData';

setupErrorHandlers();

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

function App() {
  const [pluginData, setPluginData] = useState<SchemaERDData | null>(null);
  const [context, setContext] = useState<{ filePath: string; fileName: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const data = await getPluginData();

        if (!data) {
          const errorMsg = 'Failed to receive plugin data from host';
          setError(errorMsg);
          ErrorBuilder.create()
            .category(ErrorCategory.Rendering)
            .message('Schema data is missing or invalid')
            .context({
              reason: errorMsg,
            })
            .send();
          return;
        }

        const schemaData = data.data as SchemaERDData;
        const fileContext = data.context;

        if (!schemaData.objects || !schemaData.relationships) {
          const errorMsg =
            'Schema data structure is missing required properties (objects or relationships)';
          setError(errorMsg);
          ErrorBuilder.create()
            .category(ErrorCategory.Rendering)
            .message(errorMsg)
            .context({
              filePath: fileContext.filePath,
              hasObjects: String(!!schemaData.objects),
              hasRelationships: String(!!schemaData.relationships),
            })
            .send();
          return;
        }

        setPluginData(schemaData);
        setContext(fileContext);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        setError(errorMsg);
        ErrorBuilder.create()
          .category(ErrorCategory.Rendering)
          .message('Error loading schema data')
          .context({
            error: errorMsg,
          })
          .send();
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  if (loading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <p>Loading schema visualization...</p>
      </div>
    );
  }

  if (error || !pluginData || !context) {
    return (
      <div style={{ padding: '20px', color: 'red' }}>
        <h3>Error</h3>
        <p>{error || 'Unknown error'}</p>
      </div>
    );
  }

  const activeObjectName = extractObjectNameFromFilePath(context.filePath);

  return (
    <ErrorBoundary>
      <SchemaVisualization data={pluginData} activeObjectName={activeObjectName} />
    </ErrorBoundary>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
