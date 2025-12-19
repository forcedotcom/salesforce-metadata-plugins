/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useEffect, useState } from 'react';

// Declare Mermaid on window
declare global {
  interface Window {
    mermaid: {
      initialize: (config: Record<string, unknown>) => void;
      run: (options?: { nodes?: ArrayLike<HTMLElement> }) => Promise<void>;
    };
  }
}

export function useMermaid() {
  const [mermaidLoaded, setMermaidLoaded] = useState(false);

  useEffect(() => {
    // Load Mermaid from CDN
    const loadMermaid = () => {
      // Check if Mermaid is already loaded
      if (window.mermaid) {
        initializeMermaid();
        setMermaidLoaded(true);
        return;
      }

      // Check if script is already being loaded
      const existingScript = document.querySelector('script[src*="mermaid"]');
      if (existingScript) {
        // Wait for existing script to load
        existingScript.addEventListener('load', () => {
          waitForMermaid();
        });
        return;
      }

      // Create and inject script tag
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js';
      script.async = true;
      script.onload = () => {
        waitForMermaid();
      };
      script.onerror = () => {
        console.error('Failed to load Mermaid from CDN');
      };
      document.head.appendChild(script);
    };

    // Wait for Mermaid to be available on window
    const waitForMermaid = () => {
      const maxAttempts = 50;
      let attempts = 0;

      const checkMermaid = () => {
        if (window.mermaid) {
          initializeMermaid();
          setMermaidLoaded(true);
        } else if (attempts < maxAttempts) {
          attempts++;
          setTimeout(checkMermaid, 100);
        } else {
          console.error('Mermaid failed to load after maximum attempts');
        }
      };

      checkMermaid();
    };

    // Initialize Mermaid configuration
    const initializeMermaid = () => {
      if (!window.mermaid) return;

      window.mermaid.initialize({
        startOnLoad: false,
        theme: 'dark',
        themeVariables: {
          primaryColor: '#2d3748',
          primaryTextColor: '#e0e0e0',
          primaryBorderColor: '#4a5568',
          lineColor: '#22d3ee',
          secondaryColor: '#1a202c',
          tertiaryColor: '#2d3748',
          fontSize: '14px',
          fontFamily: 'Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
          // Node type colors matching legend
          startColor: '#10b981',
          screenColor: '#3b82f6',
          decisionColor: '#f59e0b',
          recordColor: '#8b5cf6',
          assignmentColor: '#06b6d4',
        },
        flowchart: {
          useMaxWidth: true,
          diagramPadding: 30,
          nodeSpacing: 50,
          curve: 'basis',
          padding: 20,
        },
      });
    };

    loadMermaid();
  }, []);

  return mermaidLoaded;
}
