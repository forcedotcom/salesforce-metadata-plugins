/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import ReactDOM from 'react-dom/client';
import FlowVisualization from './components/FlowVisualization/FlowVisualization';
import { ErrorBoundary, setupErrorHandlers } from '@salesforce/metadata-core-sdk';

// Report uncaught errors and unhandled rejections to extension via window.getHostApi()
setupErrorHandlers();

// Get plugin data from window (injected by HtmlVizGenerator)
declare global {
  interface Window {
    __PLUGIN_DATA__: any;
    __PLUGIN_CONTEXT__: {
      filePath: string;
      fileName: string;
    };
    __FILE_ID__?: string;
  }
}

// Main app component
function App() {
  const pluginData = window.__PLUGIN_DATA__;
  const pluginContext = window.__PLUGIN_CONTEXT__ || { filePath: '', fileName: 'Unknown' };

  if (!pluginData) {
    return (
      <div style={{ padding: 'var(--mv-spacing-lg)', color: 'var(--mv-text-primary)' }}>
        <p>Loading Flow visualization...</p>
      </div>
    );
  }

  // Validate plugin data structure
  if (!pluginData.metadata || !pluginData.elements) {
    console.error('Invalid Flow data structure:', pluginData);
    return (
      <div style={{ padding: 'var(--mv-spacing-lg)', color: 'var(--mv-text-primary)' }}>
        <h2>Error: Invalid Flow Data</h2>
        <p>The Flow data structure is missing required properties.</p>
        <pre style={{ fontSize: 'var(--mv-font-size-sm)', overflow: 'auto' }}>{JSON.stringify(pluginData, null, 2)}</pre>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <FlowVisualization data={pluginData} context={pluginContext} />
    </ErrorBoundary>
  );
}

// Render the app
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);

