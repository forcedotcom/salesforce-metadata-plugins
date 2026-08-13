/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { IntentNodeType } from '../../types/index.js';
import type { LayoutedNode } from '../layout/computeIntentFlowLayout.js';
import { FlowIcon } from '../../../flow/ui/components/FlowVisualization/FlowIcons.js';

/**
 * Human-readable label for each node type, used as the accessible name of the
 * icon container. Node type is otherwise conveyed ONLY by the glyph shape +
 * accent color, which assistive tech cannot perceive — this text is the fix
 * for the PR#45 a11y BLOCKER.
 */
const TYPE_LABEL: Record<IntentNodeType, string> = {
  start: 'Start',
  process: 'Process',
  decision: 'Decision',
  loop: 'Loop',
  end: 'End',
};

const FLOW_ICON_KIND = {
  start: 'start',
  process: 'action',
  decision: 'decision',
  loop: 'loop',
  end: 'end',
} as const;

type NodeCardProps = { node: LayoutedNode };

/**
 * A single flow node, absolutely positioned by the layout. Two bands: a title
 * band (type icon + label) and an optional body band (the node's intent).
 *
 * All user-supplied strings (`label`, `intent`) render as React children, so
 * they are auto-escaped; no raw-HTML injection API is used, and the glyph is
 * rendered by the approved first-party FlowIcon component, so no untrusted
 * markup is ever injected into the DOM.
 */
export function NodeCard({ node }: NodeCardProps): React.ReactElement {
  const left = node.x - node.width / 2;
  return (
    // A list item within the diagram's node list (see IntentFlowCanvas). Kept
    // non-interactive (no tabIndex / handlers): the card conveys information, it
    // is not a control, so list semantics — not focusability — are the correct
    // a11y affordance. Absolute positioning is unchanged; `list-style: none` in
    // CSS drops the marker.
    <li
      className={`node-card node-card--${node.type}`}
      style={{
        left: `${left}px`,
        top: `${node.y}px`,
        width: `${node.width}px`,
        // Pin the rendered height to the value the layout used to place the
        // endpoint circles. With `box-sizing: border-box`, the card's outer
        // border edge lands exactly at node.y (top) and node.y+height (bottom),
        // so entry/exit dots — drawn at those y's — sit exactly on the border.
        height: `${node.height}px`,
      }}
    >
      <div className="node-card__title">
        <span
          className="node-card__icon"
          role="img"
          aria-label={`${TYPE_LABEL[node.type]} step`}
        >
          <FlowIcon kind={FLOW_ICON_KIND[node.type]} size={28} />
        </span>
        <span className="node-card__label">{node.label}</span>
      </div>
      {node.intent ? (
        <div className="node-card__body">
          <div className="node-card__intent">{node.intent}</div>
        </div>
      ) : null}
    </li>
  );
}
