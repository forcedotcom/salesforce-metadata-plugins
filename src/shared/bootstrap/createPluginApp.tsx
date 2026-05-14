/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import ReactDOM from 'react-dom/client';
import { ErrorBoundary } from '@shared/components/ErrorBoundary';
import {
  ErrorBuilder,
  ErrorCategory,
  getPluginData,
  onDataUpdate,
  setupErrorHandlers,
} from '@salesforce/metadata-core-sdk';

let currentRoot: ReactDOM.Root | null = null;
let currentFileId: string | null = null;
let currentUnsubscribe: (() => void) | null = null;

/**
 * Context passed to the plugin's render function. Provides file metadata from the host.
 */
export interface PluginAppContext {
  filePath: string;
  fileName: string;
}

/**
 * Renders a user-visible error message into the root element when the plugin cannot render
 * (e.g. missing data, validation failure). Uses innerHTML so the app shows a clear message
 * instead of a blank or broken UI. The rootClass ensures error styling matches the plugin's theme.
 */
function showErrorInDOM(
  rootElement: HTMLElement,
  options: {
    rootClass: string;
    title: string;
    message: string;
    filePath?: string;
  }
): void {
  const { rootClass, title, message, filePath } = options;
  const fileLine = filePath ? `<p>File: ${filePath}</p>` : '';
  rootElement.innerHTML = `
    <div class="${rootClass}">
      <div class="error-message">
        <h2>${title}</h2>
        <p>${message}</p>
        ${fileLine}
      </div>
    </div>
  `;
}

/**
 * Logs the error, reports it via ErrorBuilder, then shows a friendly
 * message in the DOM. Use for any bootstrap failure (no data, invalid data, host error) so
 * users see what went wrong and the host can track rendering failures.
 */
function reportAndShowError(
  rootElement: HTMLElement,
  opts: {
    logPrefix: string;
    rootClass: string;
    title: string;
    consoleMessage: string;
    errorBuilderMessage: string;
    context?: Record<string, unknown>;
    domMessage: string;
    filePath?: string;
  }
): void {
  const {
    logPrefix,
    rootClass,
    title,
    consoleMessage,
    errorBuilderMessage,
    context = {},
    domMessage,
    filePath,
  } = opts;
  console.error(`${logPrefix} ${consoleMessage}`);
  ErrorBuilder.create()
    .category(ErrorCategory.Rendering)
    .message(errorBuilderMessage)
    .context(context)
    .send();
  showErrorInDOM(rootElement, {
    rootClass,
    title,
    message: domMessage,
    filePath,
  });
}

/**
 * Options for bootstrapping a plugin app via runPluginAppWhenReady or createPluginApp.
 *
 * @typeParam T - Type of the plugin data received from the host (e.g. flow data, flexipage data).
 */
export interface CreatePluginAppOptions<T = unknown> {
  /** Plugin name for logs and error reporting (e.g. "Flow", "FlexiPage"). */
  pluginName: string;
  /** CSS class applied to the root/error container for scoped styling. */
  rootClass: string;
  /** Renders the main visualization. Called only after data is loaded and validated. */
  render: (data: T, context: PluginAppContext) => React.ReactNode;
  /**
   * Optional validator. Return a string (error message to show) or null if data is valid.
   * Use to fail fast with a clear message when required fields or shape are missing.
   */
  validateData?: (data: T) => string | null;
}

/**
 * Bootstraps the plugin React app: fetches data from the host, validates it, manages the React root
 * lifecycle, and renders your component inside StrictMode and ErrorBoundary.
 *
 * Flow:
 * 1. Resolves the #root element (exits if missing).
 * 2. Fetches plugin data via getPluginData() (host provides data, context, fileId).
 * 3. On missing/invalid response: reports error and shows message in DOM; no render.
 * 4. If fileId is unchanged and a root already exists, skips re-mount (idempotent).
 * 5. Unmounts any existing root, clears #root, then runs optional validateData.
 * 6. On validation failure: reports and shows error in DOM; no render.
 * 7. Creates a new React root, stores it and fileId, and renders render(data, context).
 *
 * Prefer calling this indirectly via runPluginAppWhenReady so DOM readiness and global error
 * handlers are set up first.
 *
 * @typeParam T - Type of the plugin data.
 * @param options - Plugin name, root class, render function, and optional validateData.
 */
export async function createPluginApp<T = unknown>(
  options: CreatePluginAppOptions<T>
): Promise<void> {
  const { pluginName, rootClass, render, validateData } = options;
  const logPrefix = `[${pluginName} React App]`;

  const rootElement = document.getElementById('root');
  if (!rootElement) {
    console.error(`${logPrefix} Root element not found`);
    return;
  }

  const pluginData = await getPluginData();

  if (!pluginData) {
    reportAndShowError(rootElement, {
      logPrefix,
      rootClass,
      title: 'Error: Failed to load data',
      consoleMessage: 'Failed to receive plugin data from host',
      errorBuilderMessage: `${pluginName} data is missing or invalid`,
      context: { reason: 'Failed to receive plugin data from host' },
      domMessage: `Could not receive ${pluginName} data from the extension host.`,
    });
    return;
  }

  const { data: currentData, context: currentContext, fileId } = pluginData;

  if (currentFileId === fileId && currentRoot) {
    return;
  }

  // Cleanup previous subscription and root
  if (currentUnsubscribe) {
    currentUnsubscribe();
    currentUnsubscribe = null;
  }

  if (currentRoot) {
    try {
      currentRoot.unmount();
    } catch (e) {
      console.warn(`${logPrefix} Error unmounting previous root:`, e);
    }
    currentRoot = null;
  }

  rootElement.innerHTML = '';

  if (!currentData) {
    reportAndShowError(rootElement, {
      logPrefix,
      rootClass,
      title: 'Error: No data provided',
      consoleMessage: 'No data provided',
      errorBuilderMessage: `${pluginName} data is missing or invalid`,
      context: {
        filePath: currentContext?.filePath,
        reason: 'No data provided in response',
      },
      domMessage: `${pluginName} data is missing or invalid.`,
      filePath: currentContext?.filePath || 'Unknown',
    });
    return;
  }

  const validationError =
    validateData != null ? validateData(currentData as T) : null;
  if (validationError != null) {
    reportAndShowError(rootElement, {
      logPrefix,
      rootClass,
      title: 'Error: Invalid Data',
      consoleMessage: `Validation failed: ${validationError}`,
      errorBuilderMessage: `${pluginName} data structure is invalid`,
      context: {
        filePath: currentContext?.filePath,
        reason: validationError,
      },
      domMessage: validationError,
    });
    return;
  }

  const root = ReactDOM.createRoot(rootElement);
  currentRoot = root;
  currentFileId = fileId;

  const context: PluginAppContext = {
    filePath: currentContext.filePath,
    fileName: currentContext.fileName,
  };

  // Initial render
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        {render(currentData as T, context)}
      </ErrorBoundary>
    </React.StrictMode>
  );

  // Subscribe to real-time data updates from the host
  currentUnsubscribe = onDataUpdate((freshPluginData) => {
    // Update file tracking if the file changed
    if (freshPluginData.fileId !== currentFileId) {
      currentFileId = freshPluginData.fileId;
    }

    const updatedContext: PluginAppContext = {
      filePath: freshPluginData.context.filePath,
      fileName: freshPluginData.context.fileName,
    };

    // Validate the updated data if validator is provided
    if (validateData != null) {
      const validationError = validateData(freshPluginData.data as T);
      if (validationError != null) {
        console.warn(`${logPrefix} Updated data validation failed:`, validationError);
        reportAndShowError(rootElement, {
          logPrefix,
          rootClass,
          title: 'Error: Invalid Updated Data',
          consoleMessage: `Updated data validation failed: ${validationError}`,
          errorBuilderMessage: `${pluginName} updated data structure is invalid`,
          context: {
            filePath: freshPluginData.context.filePath,
            reason: validationError,
          },
          domMessage: validationError,
          filePath: freshPluginData.context.filePath,
        });
        return;
      }
    }

    // Re-render with fresh data
    root.render(
      <React.StrictMode>
        <ErrorBoundary>
          {render(freshPluginData.data as T, updatedContext)}
        </ErrorBoundary>
      </React.StrictMode>
    );
  });
}

/**
 * Entry point for plugin UIs. Sets up global error handlers, waits for DOM readiness, then
 * runs createPluginApp so the plugin fetches data and renders.
 *
 * Why use it:
 * - Ensures the document (and #root) exist before running; avoids "root not found" in fast loads.
 * - Registers setupErrorHandlers() so uncaught errors are reported to the host instead of failing silently.
 * - Single call in main.tsx is all that's needed; no manual DOMContentLoaded or error handling.
 *
 * Behavior:
 * 1. Calls setupErrorHandlers() once (from @salesforce/metadata-core-sdk).
 * 2. If document.readyState === 'loading', schedules createPluginApp on 'DOMContentLoaded'.
 * 3. Otherwise runs createPluginApp immediately (e.g. script deferred or loaded after DOM ready).
 *
 * Usage in main.tsx:
 * @example
 * import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
 *
 * runPluginAppWhenReady({
 *   pluginName: 'MyPlugin',
 *   rootClass: 'myplugin-app',
 *   render: (data, context) => <MyVisualization data={data} context={context} />,
 *   validateData: (data) => (data?.id ? null : 'Missing required field: id'),
 * });
 *
 * @typeParam T - Type of the plugin data (inferred from render/validateData if used).
 * @param options - Same as CreatePluginAppOptions; passed through to createPluginApp.
 */
export function runPluginAppWhenReady<T = unknown>(
  options: CreatePluginAppOptions<T>
): void {
  setupErrorHandlers();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      void createPluginApp(options);
    });
  } else {
    void createPluginApp(options);
  }
}
