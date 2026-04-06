/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import ReactDOM from 'react-dom/client';
import FlowVisualization from './components/FlowVisualization/FlowVisualization';
import {
  ErrorBoundary,
  setupErrorHandlers,
  ErrorBuilder,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import { FlowMetadata } from '../types/FlowMetadata';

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
  const pluginData = window.__PLUGIN_DATA__ as FlowMetadata;
  const currentContext = window.__PLUGIN_CONTEXT__ || { filePath: '', fileName: '' };

  if (!pluginData) {
    ErrorBuilder.create()
      .category(ErrorCategory.Rendering)
      .message('Flow data is missing or invalid')
      .context({
        filePath: currentContext.filePath,
        reason: 'Failed to receive plugin data from host',
      })
      .send();
    return null;
  }

  if (!pluginData.nodes || !pluginData.edges) {
    console.error('[Flow React App] Invalid data structure:', pluginData);
    ErrorBuilder.create()
      .category(ErrorCategory.Rendering)
      .message('Flow data structure is missing required properties (nodes or edges)')
      .context({
        filePath: currentContext.filePath,
        hasNodes: String(!!pluginData.nodes),
        hasEdges: String(!!pluginData.edges),
      })
      .send();
    return null;
  }

  return (
    <ErrorBoundary>
      <FlowVisualization data={pluginData} />
    </ErrorBoundary>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
