import React from 'react';
import type { IntentFlow } from '../../types/index.js';
import { computeIntentFlowLayout } from '../layout/computeIntentFlowLayout.js';
import { NodeCard } from './NodeCard.js';
import { EdgeLayer, EndpointLayer } from './Edge.js';
import { GroupBox } from './GroupBox.js';

type IntentFlowCanvasProps = { data: IntentFlow };

/**
 * Header block: title, an optional flow-type badge, the optional description,
 * and the optional bulleted intent summary. All user text renders as React
 * children (auto-escaped).
 */
function Header({ data }: IntentFlowCanvasProps): React.ReactElement {
  return (
    <header id="intent-header">
      <h1>
        <span className="intent-icon" aria-hidden="true">
          {/* Decorative compass mark for the diagram title. */}
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
            <path d="M12 12 L16 8 L13 13 L8 16 Z" fill="currentColor" />
          </svg>
        </span>
        <span className="intent-title">{data.flowLabel}</span>
        {data.flowType ? <span className="flow-type-badge">{data.flowType}</span> : null}
      </h1>
      {data.flowDescription ? <p className="intent-alt">{data.flowDescription}</p> : null}
      {data.intentSummary && data.intentSummary.length > 0 ? (
        <ul className="intent-summary">
          {data.intentSummary.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      ) : null}
    </header>
  );
}

/**
 * The full FlowIntent read-only diagram: a header plus an absolutely-positioned
 * canvas. Layout is computed client-side here (the parser emits typed data
 * only). Paint order matches z-index intent: group outlines (back), connector
 * lines, node cards, then endpoint dots (front) so dots are never clipped.
 */
export function IntentFlowCanvas({ data }: IntentFlowCanvasProps): React.ReactElement {
  const layout = computeIntentFlowLayout(data);
  return (
    <div className="flow-intent-app">
      <Header data={data} />
      <div id="intent-root">
        <div
          className="intent-canvas"
          style={{ width: `${layout.canvasWidth}px`, height: `${layout.canvasHeight}px` }}
        >
          {layout.groups.map((g) => (
            <GroupBox key={g.id} group={g} />
          ))}
          <EdgeLayer edges={layout.edges} width={layout.canvasWidth} height={layout.canvasHeight} />
          {layout.nodes.map((n) => (
            <NodeCard key={n.id} node={n} />
          ))}
          <EndpointLayer
            edges={layout.edges}
            width={layout.canvasWidth}
            height={layout.canvasHeight}
          />
        </div>
      </div>
    </div>
  );
}
