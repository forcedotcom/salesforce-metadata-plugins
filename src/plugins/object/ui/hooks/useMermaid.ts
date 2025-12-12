/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useState, useEffect } from 'react';

// Declare Mermaid on window
declare global {
  interface Window {
    mermaid: {
      initialize: (config: Record<string, unknown>) => void;
      run: (options: { nodes: NodeListOf<Element> | Element[] }) => Promise<void>;
    };
  }
}

export function useMermaid() {
  const [mermaidLoaded, setMermaidLoaded] = useState(false);

  useEffect(() => {
    if (window.mermaid) {
      setMermaidLoaded(true);
      initializeMermaid();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js';
    script.onload = () => {
      setMermaidLoaded(true);
      initializeMermaid();
    };
    script.onerror = () => {
      console.error('Failed to load Mermaid library');
    };
    document.head.appendChild(script);

    return () => {
      // Cleanup if needed
    };
  }, []);

  return mermaidLoaded;
}

function initializeMermaid() {
  if (!window.mermaid) return;

  window.mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    themeVariables: {
      primaryColor: '#2d3748',
      primaryTextColor: '#e0e0e0',
      primaryBorderColor: '#4a5568',
      lineColor: '#667eea',
      secondaryColor: '#1a202c',
      tertiaryColor: '#2d3748',
      fontSize: '14px',
      fontFamily: 'Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
    },
    er: {
      fontSize: 14,
      useMaxWidth: true,
      diagramPadding: 30,
      entityPadding: 15,
      minEntityWidth: 100,
      minEntityHeight: 75,
      wrap: true,
    },
    class: {
      useMaxWidth: true,
      wrap: true,
      diagramPadding: 30,
    },
  });
}
