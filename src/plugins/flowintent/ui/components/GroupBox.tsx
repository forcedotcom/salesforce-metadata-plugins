/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { LayoutedGroup } from '../layout/computeIntentFlowLayout.js';

type GroupBoxProps = { group: LayoutedGroup };

/**
 * A dashed, fieldset-style outline around a group's member cards, with the
 * group description as a small label riding the top border. Purely decorative
 * grouping affordance (`pointer-events: none`); the description text renders as
 * a React child, so it is auto-escaped.
 */
export function GroupBox({ group }: GroupBoxProps): React.ReactElement {
  return (
    <div
      className="group-outline"
      aria-hidden="true"
      style={{
        left: `${group.x}px`,
        top: `${group.y}px`,
        width: `${group.width}px`,
        height: `${group.height}px`,
      }}
    >
      {group.description ? <div className="group-outline__label">{group.description}</div> : null}
    </div>
  );
}
