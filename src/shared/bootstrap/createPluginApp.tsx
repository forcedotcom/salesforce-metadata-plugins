/**
 * Copyright (c) 2026, Salesforce, Inc.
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
  type PluginDataContext,
} from '@salesforce/metadata-core-sdk';

let currentRoot: ReactDOM.Root | null = null;
let currentSourceIdentity: string | null = null;
let currentUnsubscribe: (() => void) | null = null;
let pageHideListenerInstalled = false;

type PluginDataResponseT = NonNullable<Awaited<ReturnType<typeof getPluginData>>>;
type PluginSourceKind = PluginDataContext['kind'];

/**
 * Normalizes the file context shape sent by hosts that predate the source-kind
 * discriminator. Keep this compatibility at the untrusted message boundary so
 * every downstream consumer still receives the current discriminated union.
 */
function normalizeLegacyFileContext(context: unknown): PluginDataContext {
  if (typeof context !== 'object' || context === null) {
    return context as PluginDataContext;
  }
  const runtimeContext = context as Record<string, unknown>;
  if (
    runtimeContext.kind === undefined &&
    typeof runtimeContext.filePath === 'string' &&
    typeof runtimeContext.fileName === 'string'
  ) {
    return {
      ...runtimeContext,
      kind: 'file',
      filePath: runtimeContext.filePath,
      fileName: runtimeContext.fileName,
    };
  }
  return context as PluginDataContext;
}

/**
 * Source-specific context passed to a plugin render function.
 */
export type PluginAppContext<K extends PluginSourceKind> = Extract<
  PluginDataContext,
  { kind: K }
> & {
  /**
   * SelectionGraph (vibe-edit): the host-forwarded selectable nodes for this
   * file, taken verbatim from `PLUGIN_DATA_RESPONSE.selectableNodes`. Present
   * only when the host produced them AND has vibe-edit enabled — a host that
   * gates the feature off simply omits the field. The plugin passes these
   * straight to `useVibeEdit`; their ABSENCE (undefined / empty) is the
   * feature-off signal, so the hook renders no selection UI and the
   * visualization degrades gracefully to a plain diagram. Undefined for plugins
   * / hosts that don't participate in the SelectionGraph path.
   */
  selectableNodes?: PluginDataResponseT['selectableNodes'];
};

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
export interface CreatePluginAppOptions<
  T = unknown,
  K extends PluginSourceKind = PluginSourceKind,
> {
  /** Plugin name for logs and error reporting (e.g. "Flow", "FlexiPage"). */
  pluginName: string;
  /** CSS class applied to the root/error container for scoped styling. */
  rootClass: string;
  /**
   * Host source contract(s) this bundle supports. Enforced before rendering.
   * Pass a single kind for plugins that only accept one source, or an array to
   * accept multiple (e.g. a visualizer that renders either from a parsed file
   * or from a payload the host has already assembled).
   */
  expectedSourceKind: K | readonly K[];
  /** Renders the main visualization. Called only after data is loaded and validated. */
  render: (data: T, context: PluginAppContext<K>) => React.ReactNode;
  /**
   * Optional validator. Return a string (error message to show) or null if data is valid.
   * Use to fail fast with a clear message when required fields or shape are missing.
   */
  validateData?: (data: T) => string | null;
}

/**
 * Bootstraps the plugin React app: fetches data from the host, validates it, manages the
 * React root lifecycle, and renders your component inside StrictMode and ErrorBoundary.
 *
 * Flow:
 * 1. Resolves the #root element (exits if missing).
 * 2. Tears down any prior subscription and root from a previous bootstrap.
 * 3. Subscribes to onDataUpdate *before* fetching initial data, buffering events that
 *    arrive during the await (latest wins) and replaying them after initial render.
 * 4. Fetches initial data via getPluginData(); on missing response, shows an error and
 *    leaves the subscription installed so the host can push corrected data to recover.
 * 5. Validates data (if validator provided); on failure, shows error.
 * 6. Creates a React root keyed by filePath: same file → re-render into existing root
 *    (preserves component state); different file → unmount + recreate.
 * 7. Live updates flow through the same handler, so initial and update paths share
 *    validation, error handling, and remount logic.
 *
 * Prefer calling this indirectly via runPluginAppWhenReady so DOM readiness and global
 * error handlers are set up first.
 *
 * @typeParam T - Type of the plugin data.
 * @param options - Plugin name, root class, render function, and optional validateData.
 */
export async function createPluginApp<
  T = unknown,
  K extends PluginSourceKind = PluginSourceKind,
>(
  options: CreatePluginAppOptions<T, K>
): Promise<void> {
  const { pluginName, rootClass, expectedSourceKind, render, validateData } = options;
  const expectedSourceKinds: readonly K[] = Array.isArray(expectedSourceKind)
    ? expectedSourceKind
    : [expectedSourceKind as K];
  const logPrefix = `[${pluginName} React App]`;

  const rootElement = document.getElementById('root');
  if (!rootElement) {
    console.error(`${logPrefix} Root element not found`);
    return;
  }

  // Tear down any prior subscription. The new one is installed below, before the await,
  // so updates arriving during async bootstrap are not silently dropped: events that
  // fire before the handler is wired up are buffered (latest wins) and replayed.
  // Error return paths leave the subscription in place so the host can push corrected
  // data to recover.
  if (currentUnsubscribe) {
    currentUnsubscribe();
    currentUnsubscribe = null;
  }

  // Unmount any previous root synchronously. Doing this up front (rather than after the
  // await) avoids a window where two roots could try to render into the same element.
  if (currentRoot) {
    try {
      currentRoot.unmount();
    } catch (e) {
      console.warn(`${logPrefix} Error unmounting previous root:`, e);
    }
    currentRoot = null;
    currentSourceIdentity = null;
  }

  const handlerRef: { fn: ((data: PluginDataResponseT) => void) | null } = { fn: null };
  let pendingUpdate: PluginDataResponseT | null = null;
  let sourceContractFailed = false;
  const unsubscribe = onDataUpdate((freshPluginData: PluginDataResponseT) => {
    if (sourceContractFailed) {
      return;
    }
    if (handlerRef.fn) {
      try {
        handlerRef.fn(freshPluginData);
      } catch (e) {
        console.error(`${logPrefix} Update handler threw:`, e);
      }
    } else {
      pendingUpdate = freshPluginData;
    }
  });
  currentUnsubscribe = unsubscribe;

  const renderInto = (
    target: ReactDOM.Root,
    data: T,
    ctx: PluginAppContext<K>
  ): void => {
    target.render(
      <React.StrictMode>
        <ErrorBoundary>{render(data, ctx)}</ErrorBoundary>
      </React.StrictMode>
    );
  };

  // Unmount the current React root before painting an error message via innerHTML.
  // showErrorInDOM wipes the container React owns; if we leave currentRoot live, a later
  // valid update would render into a root whose DOM was clobbered, producing React
  // warnings and transient glitches. Clearing currentSourceIdentity also forces the next
  // valid update to take the recreate-root branch in handleData.
  const tearDownRootForError = (): void => {
    if (currentRoot) {
      try {
        currentRoot.unmount();
      } catch (e) {
        console.warn(`${logPrefix} Error unmounting previous root:`, e);
      }
      currentRoot = null;
    }
    currentSourceIdentity = null;
  };

  const hasExpectedSourceKind = (
    context: PluginDataContext
  ): context is Extract<PluginDataContext, { kind: K }> =>
    (expectedSourceKinds as readonly string[]).includes(context.kind);

  const stopAfterSourceMismatch = (): void => {
    sourceContractFailed = true;
    currentUnsubscribe?.();
    currentUnsubscribe = null;
    pendingUpdate = null;
  };

  const handleData = (incoming: PluginDataResponseT, isUpdate: boolean): void => {
    const incomingContext = incoming?.context
      ? normalizeLegacyFileContext(incoming.context)
      : undefined;
    const incomingData = incoming?.data as T | undefined;

    if (!incomingContext || incomingData == null) {
      tearDownRootForError();
      const filePath = incomingContext?.kind === 'file' ? incomingContext.filePath : undefined;
      reportAndShowError(rootElement, {
        logPrefix,
        rootClass,
        title: isUpdate ? 'Error: No updated data provided' : 'Error: No data provided',
        consoleMessage: 'No data provided',
        errorBuilderMessage: `${pluginName} data is missing or invalid`,
        context: {
          sourceKind: incomingContext?.kind,
          reason: 'No data provided in response',
        },
        domMessage: `${pluginName} data is missing or invalid.`,
        filePath,
      });
      return;
    }

    if (!hasExpectedSourceKind(incomingContext)) {
      tearDownRootForError();
      stopAfterSourceMismatch();
      reportAndShowError(rootElement, {
        logPrefix,
        rootClass,
        title: 'Error: Unsupported visualization source',
        consoleMessage: `Expected ${expectedSourceKinds.join('|')} context but received ${incomingContext.kind}`,
        errorBuilderMessage: `${pluginName} received an incompatible visualization source`,
        context: {
          expectedSourceKind: expectedSourceKinds.join('|'),
          actualSourceKind: incomingContext.kind,
        },
        domMessage: `${pluginName} cannot render data from this source.`,
      });
      return;
    }
    const sourceContext: PluginDataContext = incomingContext;

    const validationError =
      validateData != null ? validateData(incomingData) : null;
    if (validationError != null) {
      tearDownRootForError();
      reportAndShowError(rootElement, {
        logPrefix,
        rootClass,
        title: isUpdate ? 'Error: Invalid Updated Data' : 'Error: Invalid Data',
        consoleMessage: `Validation failed: ${validationError}`,
        errorBuilderMessage: `${pluginName} data structure is invalid`,
        context: {
          sourceKind: sourceContext.kind,
          reason: validationError,
        },
        domMessage: validationError,
        filePath: sourceContext.kind === 'file' ? sourceContext.filePath : undefined,
      });
      return;
    }

    const ctx: PluginAppContext<K> = {
      ...sourceContext,
      // Forward the host's selectable nodes verbatim (undefined when the host
      // gated vibe-edit off or produced none). Both the initial and live-update
      // paths run through handleData, so a gate flip on a later push is honored.
      selectableNodes: incoming.selectableNodes,
    } as PluginAppContext<K>;

    const sourceIdentity =
      sourceContext.kind === 'file'
        ? `file:${sourceContext.filePath}`
        : `payload:${sourceContext.pluginId}`;

    // Remount only when the source identity changes. File identity is its path;
    // payload identity is kind + plugin id. The page/bootstrap render envelope
    // owns generation correlation, so fileId/renderId must not become component
    // identity and discard state on every update.
    if (currentRoot == null || sourceIdentity !== currentSourceIdentity) {
      if (currentRoot) {
        try {
          currentRoot.unmount();
        } catch (e) {
          console.warn(`${logPrefix} Error unmounting previous root:`, e);
        }
        currentRoot = null;
      }
      rootElement.innerHTML = '';
      currentRoot = ReactDOM.createRoot(rootElement);
      currentSourceIdentity = sourceIdentity;
    }

    renderInto(currentRoot, incomingData, ctx);
  };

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
    // Leave the subscription installed so the host can push corrected data later.
    handlerRef.fn = (fresh) => handleData(fresh, true);
    if (pendingUpdate) {
      const buffered = pendingUpdate;
      pendingUpdate = null;
      handlerRef.fn(buffered);
    }
    return;
  }

  handleData(pluginData, false);
  if (sourceContractFailed) {
    return;
  }

  // Install the live update handler and replay any update buffered during the await.
  handlerRef.fn = (fresh) => handleData(fresh, true);
  if (pendingUpdate) {
    const buffered = pendingUpdate;
    pendingUpdate = null;
    handlerRef.fn(buffered);
  }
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
 *   expectedSourceKind: 'file',
 *   render: (data, context) => <MyVisualization data={data} context={context} />,
 *   validateData: (data) => (data?.id ? null : 'Missing required field: id'),
 * });
 *
 * @typeParam T - Type of the plugin data (inferred from render/validateData if used).
 * @param options - Same as CreatePluginAppOptions; passed through to createPluginApp.
 */
export function runPluginAppWhenReady<
  T = unknown,
  K extends PluginSourceKind = PluginSourceKind,
>(
  options: CreatePluginAppOptions<T, K>
): void {
  setupErrorHandlers();
  // Ensure the subscription is cleaned up on page teardown so listeners do not leak.
  // Guard against multiple bootstraps in the same page registering duplicate listeners.
  if (!pageHideListenerInstalled) {
    window.addEventListener('pagehide', () => {
      if (currentUnsubscribe) {
        currentUnsubscribe();
        currentUnsubscribe = null;
      }
    });
    pageHideListenerInstalled = true;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      void createPluginApp(options);
    });
  } else {
    void createPluginApp(options);
  }
}
