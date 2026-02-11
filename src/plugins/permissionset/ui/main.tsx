/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import ReactDOM from 'react-dom/client';
import '@platform-styles.css';
import PermissionSetVisualization from './components/PermissionSetVisualization/PermissionSetVisualization';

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
    console.error('React app error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="permissionset-app theme-light">
          <div className="error-message">
            <h2>Error rendering visualization</h2>
            <p>{this.state.error?.message || 'An unexpected error occurred'}</p>
            <details>
              <summary>Error details</summary>
              <pre>{this.state.error?.stack}</pre>
            </details>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Store current React root for cleanup
let currentRoot: ReactDOM.Root | null = null;
let currentFileId: string | null = null;

// Function to initialize React app
function initializeApp() {
  // Get plugin data from window (injected by HtmlVizGenerator)
  const currentData = window.__PLUGIN_DATA__;
  const currentContext = window.__PLUGIN_CONTEXT__ || { filePath: 'Unknown', fileName: 'Unknown' };
  const fileId = window.__FILE_ID__ || `${Date.now()}`;

  // Check if this is the same file (avoid unnecessary re-renders)
  if (currentFileId === fileId && currentRoot) {
    return;
  }

  // Unmount previous root if exists
  if (currentRoot) {
    try {
      currentRoot.unmount();
    } catch (e) {
      console.warn('[PermissionSet React App] Error unmounting previous root:', e);
    }
    currentRoot = null;
  }

  // Clear root element
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    console.error('[PermissionSet React App] Root element not found');
    return;
  }

  // Clear root element content
  rootElement.innerHTML = '';

  if (!currentData) {
    console.error('[PermissionSet React App] No data found in window.__PLUGIN_DATA__');
    // Show error in DOM
    rootElement.innerHTML = `
      <div class="permissionset-app theme-light">
        <div class="error-message">
          <h2>Error: No data provided</h2>
          <p>Permission set data is missing or invalid.</p>
          <p>File: ${currentContext.filePath || 'Unknown'}</p>
        </div>
      </div>
    `;
    return;
  }

  // Create new root (React 18+)
  const root = ReactDOM.createRoot(rootElement);
  currentRoot = root;
  currentFileId = fileId;

  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <PermissionSetVisualization data={currentData} context={currentContext} />
      </ErrorBoundary>
    </React.StrictMode>
  );
}

// Wait for data to be available before initializing
function waitForDataAndInitialize() {
  // Check if data is available (check __PLUGIN_DATA__ directly, as it's more reliable)
  if (window.__PLUGIN_DATA__) {
    initializeApp();
    return;
  }

  // Wait a bit and retry (data script might execute after this script in some cases)
  let retries = 0;
  const maxRetries = 50; // 5 seconds max wait
  
  const checkInterval = setInterval(() => {
    retries++;
    // Check for __PLUGIN_DATA__ directly (more reliable than __PLUGIN_DATA_READY__)
    if (window.__PLUGIN_DATA__) {
      clearInterval(checkInterval);
      initializeApp();
    } else if (retries >= maxRetries) {
      clearInterval(checkInterval);
      console.error('[PermissionSet React App] Timeout waiting for plugin data');
      const rootElement = document.getElementById('root');
      if (rootElement) {
        rootElement.innerHTML = `
          <div class="permissionset-app theme-light">
            <div class="error-message">
              <h2>Error: Data not available</h2>
              <p>Permission set data failed to load. Please try again.</p>
            </div>
          </div>
        `;
      }
    }
  }, 100);
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', waitForDataAndInitialize);
} else {
  // DOM already loaded
  waitForDataAndInitialize();
}

// Listen for custom event from data injection script
if (typeof window !== 'undefined') {
  window.addEventListener('pluginDataUpdated', () => {
    // Small delay to ensure data script has executed
    setTimeout(initializeApp, 50);
  });
}
