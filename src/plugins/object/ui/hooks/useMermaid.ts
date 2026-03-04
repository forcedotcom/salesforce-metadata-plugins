/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useEffect, useState } from 'react';
import {
  colorTokens,
  fontFamilyTokens,
  fontSizeTokens,
  resolveTokens,
} from '@salesforce/metadata-core-sdk/design-system';
import { ErrorBuilder, ErrorCategory } from '@salesforce/metadata-core-sdk';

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

        // Report network error to framework
        ErrorBuilder.create()
          .category(ErrorCategory.Network)
          .message('Failed to load Mermaid library from CDN')
          .context({
            cdnUrl: script.src,
            reason: 'Script load error',
          })
          .send();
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

          // Report timeout error to framework
          ErrorBuilder.create()
            .category(ErrorCategory.Timeout)
            .message('Mermaid library failed to initialize after maximum attempts')
            .context({
              attemptsCount: maxAttempts,
              waitTimeMs: maxAttempts * 100,
            })
            .send();
        }
      };

      checkMermaid();
    };

    // Initialize Mermaid configuration
    const initializeMermaid = () => {
      if (!window.mermaid) return;

      // Resolve design tokens to actual values
      const tokens = resolveTokens(colorTokens);
      const fontTokens = resolveTokens(fontFamilyTokens);
      const sizeTokens = resolveTokens(fontSizeTokens);

      window.mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        themeVariables: {
          // Primary node styling using node tokens
          primaryColor: tokens.node.bg,
          primaryTextColor: tokens.node.fg,
          primaryBorderColor: tokens.node.border,

          // Secondary colors for variations
          secondaryColor: tokens.backgrounds.elevated,
          tertiaryColor: tokens.backgrounds.surface,

          // Text colors
          mainBkg: tokens.node.bg,
          textColor: tokens.text.primary,
          labelTextColor: tokens.text.primary,
          lineColor: tokens.edge.neutral,

          // Borders and strokes
          border1: tokens.node.border,
          border2: tokens.borders.default,

          // Accent for data entities (objects are persistence layer)
          accentColor: tokens.functionalAccents.data,

          // Class diagram specific
          classText: tokens.text.primary,

          // Additional customization
          background: tokens.backgrounds.primary,

          // Font configuration
          fontSize: sizeTokens.sm,
          fontFamily: fontTokens.default,
        },
        er: {
          fontSize: parseInt(sizeTokens.sm, 10) || 14,
          useMaxWidth: true,
          diagramPadding: 30,
          entityPadding: 15,
          minEntityWidth: 100,
          minEntityHeight: 75,
        },
        class: {
          useMaxWidth: true,
          diagramPadding: 30,
        },
      });
    };

    loadMermaid();
  }, []);

  return mermaidLoaded;
}
