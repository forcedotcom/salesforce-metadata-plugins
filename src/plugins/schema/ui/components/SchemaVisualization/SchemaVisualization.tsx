import React from 'react';
import type { SelectableNode } from '@salesforce/metadata-core-sdk';
import { ERDCanvas } from '../ERDCanvas/ERDCanvas';
import { SchemaERDData } from '../../../types/SchemaERDData';
import './SchemaVisualization.css';

interface SchemaVisualizationProps {
  data: SchemaERDData;
  activeObjectName?: string;
  /**
   * Host-forwarded SelectionGraph nodes (vibe-edit). Passed straight through to
   * ERDCanvas → useVibeEdit; undefined/empty means the host gated the feature
   * off (or emits none), so the canvas renders without selection UI.
   */
  selectableNodes?: SelectableNode[];
}

export default function SchemaVisualization({
  data,
  activeObjectName,
  selectableNodes,
}: SchemaVisualizationProps) {
  return (
    <div className="schema-visualization">
      <ERDCanvas
        data={data}
        activeObjectName={activeObjectName}
        selectableNodes={selectableNodes}
      />
    </div>
  );
}
