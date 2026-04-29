/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Pure helpers for ERDCanvas restore state resolution.
 *
 * Extracted into their own module so they can be unit-tested without mounting
 * the full React tree (no DOM / ReactFlow / dagre needed). The component uses
 * these to decide whether persisted positions/viewport from the host should be
 * applied to the incoming data model.
 *
 * Why this matters: viewport persistence (added to survive VS Code theme
 * changes) was originally applied unconditionally on mount, which caused
 * stale positions/zoom to leak across model switches. The fingerprint guards
 * here ensure we only restore when the saved fingerprint matches the model
 * the component is about to render.
 */
import { SchemaERDData } from '../../../types/SchemaERDData';

export type Position = { x: number; y: number; zIndex: number };

export type PersistedViewState = {
  fingerprint: string;
  positionCache: Record<string, Position>;
  viewport?: { x: number; y: number; zoom: number };
};

export type RestoreResolution = {
  /** Map of apiName -> position to seed the first render with. */
  seed: Map<string, Position> | undefined;
  /** Optional viewport to apply via ReactFlow defaultViewport. */
  viewport: { x: number; y: number; zoom: number } | undefined;
  /** Whether a usable layout was restored (skips initial dagre run). */
  hasLayout: boolean;
};

/**
 * Compute a stable fingerprint for the data model. Used to decide whether
 * persisted state belongs to the same model the component is rendering.
 */
export function computeFingerprint(data: SchemaERDData): string {
  return data.objects
    .map((o) => o.apiName)
    .sort()
    .join(',');
}

/**
 * Resolve the seed positions / viewport for the first render. Pure -- the
 * caller is responsible for any module-level mutation in a commit-time effect.
 *
 * @param dataFingerprint Fingerprint of the data model the component is about to render.
 * @param currentFingerprint Fingerprint of whatever is in the live module cache.
 * @param hasInitialLayoutRun Whether the live module cache already holds a valid layout.
 * @param savedViewport Live module-level viewport (used when fingerprints match).
 * @param pendingRestore Persisted state staged at module init (one-shot).
 */
export function resolveInitialRestore(
  dataFingerprint: string,
  currentFingerprint: string,
  hasInitialLayoutRun: boolean,
  savedViewport: { x: number; y: number; zoom: number } | undefined,
  pendingRestore: PersistedViewState | undefined
): RestoreResolution {
  if (currentFingerprint === dataFingerprint) {
    // Same model already in memory (e.g., filter change). Caller's live cache
    // is the source of truth; we just report the viewport / hasLayout flag.
    return { seed: undefined, viewport: savedViewport, hasLayout: hasInitialLayoutRun };
  }

  // New model. Apply staged restore only if it belongs to this exact model.
  if (pendingRestore && pendingRestore.fingerprint === dataFingerprint) {
    const seed = new Map<string, Position>();
    try {
      for (const [key, value] of Object.entries(pendingRestore.positionCache || {})) {
        seed.set(key, value);
      }
      return { seed, viewport: pendingRestore.viewport, hasLayout: true };
    } catch {
      // Malformed persisted positionCache (non-iterable or throwing entry).
      // Fall through to a fresh layout instead of corrupting the cache.
    }
  }

  return { seed: new Map(), viewport: undefined, hasLayout: false };
}
