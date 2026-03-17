import React from 'react';
import { BaseEdge, getSmoothStepPath, type EdgeProps } from '@xyflow/react';

interface RelationshipEdgeData {
  relType: 'Lookup' | 'MasterDetail';
  fieldApiName: string;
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

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 16,
  });

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: isMasterDetail ? '#3e3e3c' : '#706e6b',
          strokeWidth: isMasterDetail ? 2.5 : 2,
          strokeDasharray: isMasterDetail ? 'none' : '8 4',
        }}
      />
      {/* Crow's foot at target end */}
      <g transform={`translate(${targetX - 16}, ${targetY})`}>
        <line x1="0" y1="-6" x2="12" y2="0" stroke={isMasterDetail ? '#3e3e3c' : '#706e6b'} strokeWidth="1.5" />
        <line x1="0" y1="6" x2="12" y2="0" stroke={isMasterDetail ? '#3e3e3c' : '#706e6b'} strokeWidth="1.5" />
        <line x1="0" y1="0" x2="12" y2="0" stroke={isMasterDetail ? '#3e3e3c' : '#706e6b'} strokeWidth="1.5" />
      </g>
      {/* Edge label */}
      <foreignObject
        width={120}
        height={24}
        x={labelX - 60}
        y={labelY - 12}
        requiredExtensions="http://www.w3.org/1999/xhtml"
      >
        <div
          style={{
            background: 'rgba(255,255,255,0.9)',
            border: `1px solid ${isMasterDetail ? '#3e3e3c' : '#c9c9c9'}`,
            borderRadius: 4,
            padding: '1px 6px',
            fontSize: 9,
            fontWeight: 600,
            color: isMasterDetail ? '#3e3e3c' : '#706e6b',
            textAlign: 'center',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {isMasterDetail ? 'Master-Detail' : 'Lookup'}
        </div>
      </foreignObject>
    </>
  );
};
