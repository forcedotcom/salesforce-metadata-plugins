import React from 'react';
import { ERDCanvas } from '../ERDCanvas/ERDCanvas';
import { SchemaERDData } from '../../../types/SchemaERDData';
import './SchemaVisualization.css';

interface SchemaVisualizationProps {
  data: SchemaERDData;
  activeObjectName?: string;
}

export default function SchemaVisualization({ data, activeObjectName }: SchemaVisualizationProps) {
  return (
    <div className="schema-visualization">
      <ERDCanvas data={data} activeObjectName={activeObjectName} />
    </div>
  );
}
