/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { IntentFlowNode, IntentNodeType } from '../../types/index.js';
import { CARD_WIDTH, type LayoutedNode } from '../layout/computeIntentFlowLayout.js';
import { FlowIcon } from '@shared/components/FlowIcons';

/**
 * Human-readable label for each node type. The glyph stays decorative; this
 * value is emitted once as visually-hidden plain text before the visible label.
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

type NodeCardProps = {
  node: LayoutedNode;
  registerCard: (id: string, element: HTMLLIElement | null) => void;
  branchDescription?: string;
};

type NodeCardContentProps = {
  node: Pick<IntentFlowNode, 'label' | 'intent' | 'type'>;
};

type NodeMeasurementLayerProps = {
  nodes: IntentFlowNode[];
  registerNode: (nodeId: string, element: HTMLDivElement | null) => void;
};

/** Shared visible content so measurement clones cannot drift from real cards. */
function NodeCardContent({ node }: NodeCardContentProps): React.ReactElement {
  return (
    <>
      <div className="node-card__title">
        <span className="node-card__icon" aria-hidden="true">
          <FlowIcon kind={FLOW_ICON_KIND[node.type]} size={28} />
        </span>
        <span className="node-card__label">{node.label}</span>
      </div>
      {node.intent ? (
        <div className="node-card__body">
          <div className="node-card__intent">{node.intent}</div>
        </div>
      ) : null}
    </>
  );
}

/**
 * A single flow node, absolutely positioned by the layout. Two bands: a title
 * band (type icon + label) and an optional body band (the node's intent).
 *
 * All user-supplied strings (`label`, `intent`) render as React children, so
 * they are auto-escaped; no raw-HTML injection API is used, and the glyph is
 * rendered by the approved first-party FlowIcon component, so no untrusted
 * markup is ever injected into the DOM.
 */
export function NodeCard({
  node,
  registerCard,
  branchDescription,
}: NodeCardProps): React.ReactElement {
  const left = node.x - node.width / 2;
  const cardRef = React.useCallback(
    (card: HTMLLIElement | null) => registerCard(node.id, card),
    [node.id, registerCard]
  );
  // `listitem` does not take an author-supplied accessible name (ARIA), so the
  // spoken summary is real text inside the card instead of an aria-label. The
  // visible content is hidden from assistive tech so the card is announced once.
  const announcement = [
    `${TYPE_LABEL[node.type]} step: ${node.label.trim()}`,
    node.intent?.trim(),
    branchDescription,
  ]
    .filter((part): part is string => Boolean(part))
    .map((part, index, parts) =>
      index === parts.length - 1 || /[.!?]$/.test(part) ? part : `${part}.`
    )
    .join(' ');
  return (
    <li
      ref={cardRef}
      className={`node-card node-card--${node.type}`}
      data-flow-intent-node-id={node.id}
      tabIndex={0}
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
      <span className="visually-hidden node-card__announcement">{announcement}</span>
      <div className="node-card__visible" aria-hidden="true">
        <NodeCardContent node={node} />
      </div>
    </li>
  );
}

/**
 * Natural-height clones used only for browser measurement. They stay mounted
 * so late font substitution and ResizeObserver can correct the layout.
 */
export function NodeMeasurementLayer({
  nodes,
  registerNode,
}: NodeMeasurementLayerProps): React.ReactElement {
  return (
    <div className="node-measurement-layer" aria-hidden="true">
      {nodes.map((node) => (
        <div
          key={node.id}
          ref={(element) => registerNode(node.id, element)}
          className={`node-card node-card--${node.type} node-card--measurement`}
          data-node-measurement-id={node.id}
          style={{ width: `${CARD_WIDTH}px` }}
        >
          <NodeCardContent node={node} />
        </div>
      ))}
    </div>
  );
}
