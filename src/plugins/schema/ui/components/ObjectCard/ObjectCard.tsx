import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { ObjectNode } from '../../../types/SchemaERDData';
import { FieldRow } from '../FieldRow/FieldRow';
import './ObjectCard.css';

interface ObjectCardProps {
  data: ObjectNode;
}

export const ObjectCard: React.FC<ObjectCardProps> = ({ data }) => {
  const typeClass = data.type === 'standard' ? 'standard' : 'custom';

  const nameField = {
    apiName: 'Name',
    label: 'Name',
    dataType: data.nameFieldType === 'AutoNumber' ? 'Auto-Number' : 'Text (255)',
    isRelationship: false,
  };

  const relationshipFields = data.fields.filter((f) => f.isRelationship);
  const customNonRelFields = data.fields.filter((f) => !f.isRelationship);

  return (
    <div className={`object-card object-card--${typeClass}`}>
      <div className="object-card__header">
        <span className="object-card__title">{data.apiName}</span>
      </div>

      {data.label !== data.apiName && (
        <div className="object-card__subtitle">{data.label}</div>
      )}

      <FieldRow field={nameField} isNameField />

      {relationshipFields.map((f) => (
        <FieldRow key={f.apiName} field={f} />
      ))}

      {customNonRelFields.map((f) => (
        <FieldRow key={f.apiName} field={f} />
      ))}

      <Handle
        type="target"
        position={Position.Left}
        className={`object-card__handle object-card__handle--${typeClass}`}
      />
      <Handle
        type="source"
        position={Position.Right}
        className={`object-card__handle object-card__handle--${typeClass}`}
      />
    </div>
  );
};
