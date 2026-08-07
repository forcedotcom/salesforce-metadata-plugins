/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { ChevronRight } from './icons';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { NESTED_HEADER_PAD } from '../constants';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * The uppercase eyebrow that opens one subgroup (Field Permissions / Tab
 * Settings / Record Types) inside an expanded object. Its own accordion: a
 * chevron rotates and clicking toggles just this subgroup. `count` shows how
 * many rows the subgroup holds — once an object is expanded, the per-subgroup
 * count carries the tally that the object row's inline summary showed while
 * collapsed, so nothing is lost and the number sits where it's actionable.
 */
export function SubgroupHeader({
  label,
  count,
  open,
  onToggle,
  controlsId,
  id,
}: {
  label: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  /** Id of the `Collapse` body this header expands/collapses (for `aria-controls`). */
  controlsId?: string;
  /** Id assigned to this button so the paired `Collapse` can label itself via `aria-labelledby`. */
  id?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <button
      id={id}
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={controlsId}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        padding: `7px 16px 7px ${NESTED_HEADER_PAD}px`,
        borderTop: `1px solid rgba(128, 128, 128, 0.35)`,
        borderLeft: 'none',
        borderRight: 'none',
        borderBottom: 'none',
        background: 'none',
        textAlign: 'left',
        fontSize: V.fontSizeXs,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: 0.6,
        color: V.textSecondary,
        font: 'inherit',
      }}
    >
      <ChevronRight
        size={12}
        aria-hidden="true"
        style={{
          transition: reducedMotion ? 'none' : 'transform 200ms cubic-bezier(0.4, 0, 0.2, 1)',
          transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
        }}
      />
      {label}
      <span style={{ fontWeight: 600, letterSpacing: 0, color: V.textSecondary, opacity: 0.85 }}>
        {count}
      </span>
    </button>
  );
}
