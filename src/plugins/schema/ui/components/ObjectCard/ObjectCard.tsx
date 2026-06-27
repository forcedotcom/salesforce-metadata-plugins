import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { ObjectNode } from '../../../types/SchemaERDData';
import { FieldRow } from '../FieldRow/FieldRow';
import {
  SELECTABLE_ATTR,
  TYPE_ATTR,
  ID_ATTR,
} from '@shared/selection';
import { useSchemaSelection, objectElementId } from '../../selectionContext';
import './ObjectCard.css';

interface ObjectCardProps {
  data: ObjectNode;
}

export const ObjectCard: React.FC<ObjectCardProps> = ({ data }) => {
  const typeClass = data.type === 'standard' ? 'standard' : 'custom';
  const activeClass = data.isActive ? 'object-card--active' : '';
  const inactiveClass = data.isInactive ? 'object-card--inactive' : '';

  // Marquee selection: tag the card as a selectable 'object' and reflect its
  // selected state. Active only in select mode.
  // Also add semantic data-object-id attribute for smart auto-discovery.
  const selection = useSchemaSelection();
  const selectMode = !!selection?.active;
  const isSelected = !!selection?.isSelected('object', data.apiName);
  const selectedClass = isSelected ? 'object-card--selected' : '';
  const selectableAttrs = selectMode
    ? { [SELECTABLE_ATTR]: '', [TYPE_ATTR]: 'object', [ID_ATTR]: objectElementId(data.apiName) }
    : {};

  // Semantic data attributes for smart auto-discovery (always present, not just in select mode)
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
      {...selectableAttrs}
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
