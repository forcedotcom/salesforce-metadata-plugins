/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ErrorBuilder, ErrorCategory } from '@salesforce/metadata-core-sdk';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * React error boundary component for catching and reporting errors in plugin UIs
 *
 * This component wraps plugin React apps and catches any errors that occur during
 * rendering, in lifecycle methods, or in constructors of the whole tree below them.
 * When an error is caught, it reports it to the host and displays a fallback UI.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[ErrorBoundary] Caught error:', error, errorInfo);

    // Report error to host
    ErrorBuilder.create()
      .category(ErrorCategory.Rendering)
      .message(error.message || 'React component error')
      .stackTrace(error.stack)
      .context({
        componentStack: errorInfo.componentStack,
        errorName: error.name,
      })
      .send();
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '20px', color: 'red' }}>
          <h2>Something went wrong</h2>
          <p>{this.state.error?.message || 'An unexpected error occurred'}</p>
          <details style={{ marginTop: '10px', whiteSpace: 'pre-wrap' }}>
            <summary>Error details</summary>
            {this.state.error?.stack}
          </details>
        </div>
      );
    }

    return this.props.children;
  }
}
