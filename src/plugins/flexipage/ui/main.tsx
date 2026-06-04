/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import UEMVisualization from '../../../shared/uem/ui/components/UEMVisualization/UEMVisualization';
import {
  setupErrorHandlers,
  ErrorBuilder,
  ErrorCategory,
  getPluginData,
} from '@salesforce/metadata-core-sdk';
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary';

setupErrorHandlers();

function App() {
  const [pluginData, setPluginData] = useState<any | null>(null);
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
            .message('Flexipage data is missing or invalid')
            .context({
              reason: errorMsg,
            })
            .send();
          return;
        }

        setPluginData(data.data);
        setContext(data.context);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        setError(errorMsg);
        ErrorBuilder.create()
          .category(ErrorCategory.Rendering)
          .message('Error loading flexipage data')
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
        <p>Loading flexipage visualization...</p>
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

  return (
    <ErrorBoundary>
      <UEMVisualization data={pluginData} context={context} />
    </ErrorBoundary>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

