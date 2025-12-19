/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useEffect } from 'react';
import mermaid from 'mermaid';

export function useMermaid() {
  useEffect(() => {
    // Expose mermaid to window for standalone HTML usage
    (window as any).mermaid = mermaid;
    initializeMermaid();
  }, []);

  return true; // Mermaid is always available when imported
}

function initializeMermaid() {
  mermaid.initialize({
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
