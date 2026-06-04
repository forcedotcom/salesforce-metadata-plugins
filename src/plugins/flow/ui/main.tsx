/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import FlowVisualization from './components/FlowVisualization/FlowVisualization';
import {
  setupErrorHandlers,
  ErrorBuilder,
  ErrorCategory,
  getPluginData,
} from '@salesforce/metadata-core-sdk';
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary';
import { FlowMetadata } from '../types/FlowMetadata';

setupErrorHandlers();

function App() {
  const [pluginData, setPluginData] = useState<FlowMetadata | null>(null);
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
            .message('Flow data is missing or invalid')
            .context({
              reason: errorMsg,
            })
            .send();
          return;
        }

        const flowData = data.data as FlowMetadata;
        const fileContext = data.context;

        if (!flowData.nodes || !flowData.edges) {
          const errorMsg = 'Flow data structure is missing required properties (nodes or edges)';
          setError(errorMsg);
          ErrorBuilder.create()
            .category(ErrorCategory.Rendering)
            .message(errorMsg)
            .context({
              filePath: fileContext.filePath,
              hasNodes: String(!!flowData.nodes),
              hasEdges: String(!!flowData.edges),
            })
            .send();
          return;
        }

        setPluginData(flowData);
        setContext(fileContext);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        setError(errorMsg);
        ErrorBuilder.create()
          .category(ErrorCategory.Rendering)
          .message('Error loading flow data')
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
        <p>Loading flow visualization...</p>
      </div>
    );
  }

  if (error || !pluginData) {
    return (
      <div style={{ padding: '20px', color: 'red' }}>
        <h3>Error</h3>
        <p>{error || 'Unknown error'}</p>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <FlowVisualization data={pluginData} />
    </ErrorBoundary>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
