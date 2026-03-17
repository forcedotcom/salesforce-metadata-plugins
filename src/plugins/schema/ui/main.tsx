/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import ReactDOM from 'react-dom/client';
import SchemaVisualization from './components/SchemaVisualization/SchemaVisualization';
import { ErrorBoundary, setupErrorHandlers } from '@salesforce/metadata-core-sdk';
import { SchemaERDData } from '../types/SchemaERDData';

setupErrorHandlers();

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

function App() {
  const pluginData = window.__PLUGIN_DATA__ as SchemaERDData;

  if (!pluginData) {
    return (
      <div style={{ padding: 'var(--mv-spacing-lg)', color: 'var(--mv-text-primary)' }}>
        <p>Loading Schema visualization...</p>
      </div>
    );
  }

  if (!pluginData.objects || !pluginData.relationships) {
    console.error('Invalid Schema data structure:', pluginData);
    return (
      <div style={{ padding: 'var(--mv-spacing-lg)', color: 'var(--mv-text-primary)' }}>
        <h2>Error: Invalid Schema Data</h2>
        <p>The Schema data structure is missing required properties.</p>
        <pre style={{ fontSize: 'var(--mv-font-size-sm)', overflow: 'auto' }}>
          {JSON.stringify(pluginData, null, 2)}
        </pre>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <SchemaVisualization data={pluginData} />
    </ErrorBoundary>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
