import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { ObjectNode } from '../../../types/SchemaERDData';
import { FieldRow } from '../FieldRow/FieldRow';
import { useSchemaSelection } from '../../selectionContext';
import './ObjectCard.css';

interface ObjectCardProps {
  data: ObjectNode;
}

export const ObjectCard: React.FC<ObjectCardProps> = ({ data }) => {
  const typeClass = data.type === 'standard' ? 'standard' : 'custom';
  const activeClass = data.isActive ? 'object-card--active' : '';
  const inactiveClass = data.isInactive ? 'object-card--inactive' : '';

  // Marquee selection: the vibe-edit hook auto-tags this card as a selectable
  // 'object' (via the data-object-id hint below) while select-mode is on, so no
  // manual data-mv-* stamping is needed here. We only reflect selected state for
  // styling.
  const selection = useSchemaSelection();
  const isSelected = !!selection?.isSelected('object', data.apiName);
  const selectedClass = isSelected ? 'object-card--selected' : '';

  // Semantic id the smart hook discovers + tags by (always present).
  const semanticAttrs = { 'data-object-id': data.apiName };

  const nameField = {
    apiName: 'Name',
    label: 'Name',
    dataType: data.nameFieldType === 'AutoNumber' ? 'Auto-Number' : 'Text (255)',
    isRelationship: false,
  };

  const relationshipFields = data.fields.filter((f) => f.isRelationship);
  const customNonRelFields = data.fields.filter((f) => !f.isRelationship);

  return (
    <div
      className={`object-card object-card--${typeClass} ${activeClass} ${inactiveClass} ${selectedClass}`}
      {...semanticAttrs}
    >
      {data.isActive && (
        <div className="object-card__active-badge">{data.apiName}.object-meta.xml</div>
      )}
      <div className="object-card__header">
        <div className="object-card__title" title="API Name">
          {data.apiName}
        </div>
        <div className="object-card__subtitle" title="Master Label">
          <span className="object-card__subtitle-prefix">Label: </span>
          {data.label}
        </div>
      </div>

      <div className="object-card__fields nowheel">
        <FieldRow field={nameField} isNameField objectApiName={data.apiName} />

        {relationshipFields.map((f) => (
          <FieldRow key={f.apiName} field={f} objectApiName={data.apiName} />
        ))}

        {customNonRelFields.map((f) => (
          <FieldRow key={f.apiName} field={f} objectApiName={data.apiName} />
        ))}
      </div>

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
