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
 * value is exposed as part of the card description.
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
  registerCard: (id: string, element: HTMLDivElement | null) => void;
  keyboardHelpId: string;
  branchDescription?: string;
};

type NodeCardContentProps = {
  node: Pick<IntentFlowNode, 'label' | 'intent' | 'type'>;
  labelId?: string;
  intentId?: string;
};

type NodeMeasurementLayerProps = {
  nodes: IntentFlowNode[];
  registerNode: (nodeId: string, element: HTMLDivElement | null) => void;
};

/** Shared visible content so measurement clones cannot drift from real cards. */
function NodeCardContent({ node, labelId, intentId }: NodeCardContentProps): React.ReactElement {
  return (
    <>
      <div className="node-card__title">
        <span className="node-card__icon" aria-hidden="true">
          <FlowIcon kind={FLOW_ICON_KIND[node.type]} size={28} />
        </span>
        <span className="node-card__label" id={labelId}>
          {node.label}
        </span>
      </div>
      {node.intent ? (
        <div className="node-card__body">
          <div className="node-card__intent" id={intentId}>
            {node.intent}
          </div>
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
  keyboardHelpId,
  branchDescription,
}: NodeCardProps): React.ReactElement {
  const left = node.x - node.width / 2;
  const cardRef = React.useCallback(
    (card: HTMLDivElement | null) => registerCard(node.id, card),
    [node.id, registerCard]
  );
  const id = React.useId();
  const labelId = `${id}-label`;
  const typeId = `${id}-type`;
  const intentId = node.intent ? `${id}-intent` : undefined;
  const branchesId = branchDescription ? `${id}-branches` : undefined;

  return (
    <li>
      <div
        ref={cardRef}
        className={`node-card node-card--${node.type}`}
        data-flow-intent-node-id={node.id}
        role="group"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-describedby={[typeId, intentId, branchesId, keyboardHelpId].filter(Boolean).join(' ')}
        style={{
          left: `${left}px`,
          top: `${node.y}px`,
          width: `${node.width}px`,
          // Pin the rendered height to the layout so endpoint dots land on the card border.
          height: `${node.height}px`,
        }}
      >
        <span className="visually-hidden" id={typeId}>
          {TYPE_LABEL[node.type]} step.
        </span>
        <div className="node-card__visible">
          <NodeCardContent node={node} labelId={labelId} intentId={intentId} />
        </div>
        {branchesId && (
          <span className="visually-hidden" id={branchesId}>
            {branchDescription}
          </span>
        )}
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
