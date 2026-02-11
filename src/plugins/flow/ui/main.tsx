/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import ReactDOM from 'react-dom/client';
import '@platform-styles.css';
import FlowVisualization from './components/FlowVisualization/FlowVisualization';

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

// Error boundary component
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Flow Visualization Error:', error, errorInfo);
    console.error('Error stack:', error.stack);
    console.error('Component stack:', errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      const error = this.state.error;
      return (
        <div style={{ padding: '20px', color: '#f1f5f9', fontFamily: 'monospace' }}>
          <h2>Error rendering Flow visualization</h2>
          <p><strong>Error:</strong> {error?.message || 'Unknown error occurred'}</p>
          {error?.stack && (
            <details style={{ marginTop: '10px' }}>
              <summary style={{ cursor: 'pointer', color: '#22d3ee' }}>Stack Trace</summary>
              <pre style={{ fontSize: '11px', overflow: 'auto', marginTop: '5px' }}>
                {error.stack}
              </pre>
            </details>
          )}
          {window.__PLUGIN_DATA__ && (
            <details style={{ marginTop: '10px' }}>
              <summary style={{ cursor: 'pointer', color: '#22d3ee' }}>Plugin Data</summary>
              <pre style={{ fontSize: '11px', overflow: 'auto', marginTop: '5px' }}>
                {JSON.stringify(window.__PLUGIN_DATA__, null, 2)}
              </pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}

// Main app component
function App() {
  const pluginData = window.__PLUGIN_DATA__;
  const pluginContext = window.__PLUGIN_CONTEXT__ || { filePath: '', fileName: 'Unknown' };

  if (!pluginData) {
    return (
      <div style={{ padding: '20px', color: '#f1f5f9' }}>
        <p>Loading Flow visualization...</p>
      </div>
    );
  }

  // Validate plugin data structure
  if (!pluginData.metadata || !pluginData.elements) {
    console.error('Invalid Flow data structure:', pluginData);
    return (
      <div style={{ padding: '20px', color: '#f1f5f9' }}>
        <h2>Error: Invalid Flow Data</h2>
        <p>The Flow data structure is missing required properties.</p>
        <pre style={{ fontSize: '12px', overflow: 'auto' }}>{JSON.stringify(pluginData, null, 2)}</pre>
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

