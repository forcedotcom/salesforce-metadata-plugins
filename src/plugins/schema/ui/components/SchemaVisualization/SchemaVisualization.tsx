import React from 'react';
import { ERDCanvas } from '../ERDCanvas/ERDCanvas';
import { SchemaERDData } from '../../../types/SchemaERDData';
import './SchemaVisualization.css';

interface SchemaVisualizationProps {
  data: SchemaERDData;
}

export default function SchemaVisualization({ data }: SchemaVisualizationProps) {
  return (
    <div className="schema-visualization">
      <ERDCanvas data={data} />
    </div>
  );
}
