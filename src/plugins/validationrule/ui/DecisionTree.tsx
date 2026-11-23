/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useState } from 'react';
import type { DecisionDiagram } from '../formula/decisionDiagram';

export function DecisionTree({ diagram }: { diagram: DecisionDiagram }) {
  return <Branch diagram={diagram} id={diagram.entry} depth={0} />;
}

function Branch({
  diagram,
  id,
  depth,
  edge,
}: {
  diagram: DecisionDiagram;
  id: number;
  depth: number;
  edge?: string;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const node = diagram.nodes[id];
  return (
    <li className="vr-branch vr-decision-branch">
      {edge && <span className="vr-edge">{edge}</span>}
      {node.kind === 'outcome' ? (
        <div className={'vr-outcome' + (node.blocksSave ? ' vr-blocks' : '')}>
          {node.blocksSave ? 'Blocks the save' : 'Doesn’t block the save'}
        </div>
      ) : (
        <>
          <button
            type="button"
            className="vr-check"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <span>{node.label}</span>
            {node.kind === 'match' && <span>Match: {node.match}</span>}
            <small>{expanded ? 'Collapse branches' : 'Expand branches'}</small>
          </button>
          {!!node.inputs?.length && (
            <details className="vr-inputs">
              <summary>Inputs</summary>
              <ol>
                {node.inputs.map((input, index) => (
                  <li key={index}>
                    <code>{input}</code>
                  </li>
                ))}
              </ol>
            </details>
          )}
          {expanded && (
            <ul className="vr-children vr-decision-children">
              <Branch
                diagram={diagram}
                id={node.no}
                depth={depth + 1}
                edge={node.kind === 'match' ? 'No match' : 'No'}
              />
              <Branch
                diagram={diagram}
                id={node.yes}
                depth={depth + 1}
                edge={node.kind === 'match' ? 'Match' : 'Yes'}
              />
            </ul>
          )}
        </>
      )}
    </li>
  );
}
