import React from 'react';
import { BaseEdge, getSmoothStepPath, type EdgeProps } from '@xyflow/react';
import './RelationshipEdge.css';

interface RelationshipEdgeData {
  relType: 'Lookup' | 'MasterDetail';
  fieldApiName: string;
  sourceType?: 'standard' | 'custom';
  targetType?: 'standard' | 'custom';
  [key: string]: unknown;
}

export const RelationshipEdge: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
}) => {
  const relData = data as RelationshipEdgeData | undefined;
  const isMasterDetail = relData?.relType === 'MasterDetail';

  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 16,
  });

  const edgeColor = isMasterDetail ? 'var(--mv-edge-active)' : 'var(--mv-edge-neutral)';

  // Dot colors based on object type
  const sourceDotColor = relData?.sourceType === 'standard' ? 'var(--mv-accent-logic)' : 'var(--mv-accent-data)';
  const targetDotColor = relData?.targetType === 'standard' ? 'var(--mv-accent-logic)' : 'var(--mv-accent-data)';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: edgeColor,
          strokeWidth: isMasterDetail ? 2.5 : 2,
          strokeDasharray: isMasterDetail ? 'none' : '8 4',
        }}
      />
      {/* Dot at source (start of arrow) */}
      <circle
        cx={sourceX}
        cy={sourceY}
        r={6}
        fill={sourceDotColor}
        stroke="var(--mv-bg-surface)"
        strokeWidth={2}
      />
      {/* Dot at target (end of arrow) */}
      <circle
        cx={targetX}
        cy={targetY}
        r={6}
        fill={targetDotColor}
        stroke="var(--mv-bg-surface)"
        strokeWidth={2}
      />
      {/* Crow's foot at target end */}
      <g transform={`translate(${targetX - 16}, ${targetY})`}>
        <line x1="0" y1="-6" x2="12" y2="0" style={{ stroke: edgeColor }} strokeWidth="1.5" />
        <line x1="0" y1="6" x2="12" y2="0" style={{ stroke: edgeColor }} strokeWidth="1.5" />
        <line x1="0" y1="0" x2="12" y2="0" style={{ stroke: edgeColor }} strokeWidth="1.5" />
      </g>
    </>
  );
};