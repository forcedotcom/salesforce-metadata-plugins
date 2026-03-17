import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { ObjectNode } from '../../../types/SchemaERDData';
import { FieldRow } from '../FieldRow/FieldRow';
import { NewBadge } from '../NewBadge/NewBadge';
import { StandardFieldAccordion } from '../StandardFieldAccordion/StandardFieldAccordion';

interface ObjectCardProps {
  data: ObjectNode;
}

const COLORS = {
  standard: { header: '#0176d3', border: '#0176d3' },
  custom: { header: '#9050e9', border: '#9050e9' },
};

export const ObjectCard: React.FC<ObjectCardProps> = ({ data }) => {
  const colors = COLORS[data.type];

  const nameField = {
    apiName: 'Name',
    label: 'Name',
    dataType: data.nameFieldType === 'AutoNumber' ? 'Auto-Number' : 'Text (255)',
    isNew: false,
    isRelationship: false,
  };

  const relationshipFields = data.fields.filter((f) => f.isRelationship);
  const customNonRelFields = data.fields.filter((f) => !f.isRelationship);

  return (
    <div
      style={{
        background: '#fff',
        borderRadius: 8,
        border: `2px solid ${colors.border}`,
        minWidth: 240,
        maxWidth: 280,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        fontSize: 13,
      }}
    >
      {/* Header */}
      <div
        style={{
          background: colors.header,
          padding: '8px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>{data.apiName}</span>
        {data.isNew && <NewBadge />}
      </div>

      {/* Label subtitle */}
      {data.label !== data.apiName && (
        <div style={{ padding: '2px 12px 0', fontSize: 10, color: '#706e6b', background: '#fafafa' }}>
          {data.label}
        </div>
      )}

      {/* Name field */}
      <FieldRow field={nameField} isNameField />

      {/* Relationship fields */}
      {relationshipFields.map((f) => (
        <FieldRow key={f.apiName} field={f} />
      ))}

      {/* Custom non-relationship fields */}
      {customNonRelFields.map((f) => (
        <FieldRow key={f.apiName} field={f} />
      ))}

      {/* Standard fields accordion */}
      <StandardFieldAccordion count={data.standardFieldCount} />

      {/* React Flow handles */}
      <Handle type="target" position={Position.Left} style={{ background: colors.header, width: 8, height: 8 }} />
      <Handle type="source" position={Position.Right} style={{ background: colors.header, width: 8, height: 8 }} />
    </div>
  );
};
