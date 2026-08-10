/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Pure, React-free helpers shared by the SelectionGraph projection (host/parser
 * graph) AND the panel UI. This module lives OUTSIDE `ui/` on purpose: Vite
 * builds the panel with `emptyOutDir` on `dist/plugins/permissionset/ui/`, so
 * anything under `ui/` is wiped from the published package after tsc emits it.
 * The parser statically imports the SelectionGraph, which imports this module —
 * so it must resolve at runtime from a non-`ui/` location. Keep it free of
 * React / DOM / Node `fs`.
 */

/** Field names arrive qualified as "Object.Field"; split into the two parts. */
export function splitFieldName(qualified: string): { object: string; field: string } {
  const dot = qualified.indexOf('.');
  return dot < 0
    ? { object: '—', field: qualified }
    : { object: qualified.slice(0, dot), field: qualified.slice(dot + 1) };
}
