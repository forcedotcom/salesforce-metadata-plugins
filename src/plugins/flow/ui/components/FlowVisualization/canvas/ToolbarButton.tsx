/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The generic pill button used in the canvas's top-right overlay (e.g. the
 * "Collapse All / Expand All" control). Uses the elevated-surface style by
 * default; `primary` swaps it to the interactive accent for a stronger call
 * to action if a future toolbar action needs it.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';

export function ToolbarButton({
  icon,
  label,
  onClick,
  primary,
  title,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  primary?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        backgroundColor: primary ? T.interactivePrimary : T.bgElevated,
        color: primary ? T.interactivePrimaryFg : T.textPrimary,
        border: primary ? 'none' : `1px solid ${T.borderDefault}`,
        borderRadius: T.radiusMd,
        padding: '8px 14px',
        fontSize: 13,
        fontWeight: 600,
        fontFamily: T.fontFamily,
        cursor: 'pointer',
        boxShadow: T.shadowMd,
      }}
    >
      {icon}
      {label}
    </button>
  );
}
