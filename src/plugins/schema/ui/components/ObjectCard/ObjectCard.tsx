import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { ObjectNode } from '../../../types/SchemaERDData';
import { FieldRow } from '../FieldRow/FieldRow';
import { objectNodeId } from '../../../schemaSelectionGraph';
import './ObjectCard.css';
import { t } from '../../i18n';

interface ObjectCardProps {
  data: ObjectNode;
}

export const ObjectCard: React.FC<ObjectCardProps> = ({ data }) => {
  const typeClass = data.type === 'standard' ? 'standard' : 'custom';
  const activeClass = data.isActive ? 'object-card--active' : '';
  const inactiveClass = data.isInactive ? 'object-card--inactive' : '';

  const nameField = {
    apiName: 'Name',
    label: t('card.nameLabel'),
    dataType:
      data.nameFieldType === 'AutoNumber' ? t('card.autoNumber') : t('card.text255'),
    isRelationship: false,
  };

  const relationshipFields = data.fields.filter((f) => f.isRelationship);
  const customNonRelFields = data.fields.filter((f) => !f.isRelationship);

  return (
    <div
      className={`object-card object-card--${typeClass} ${activeClass} ${inactiveClass}`}
      // SelectionGraph (C1): deterministic id === the object node the parser emits,
      // so vibe-edit selection resolves by lookup (no per-element resolver).
      data-mv-id={objectNodeId(data.apiName)}
    >
      {data.isActive && (
        <div className="object-card__active-badge">{data.apiName}.object-meta.xml</div>
      )}
      <div className="object-card__header">
        <div className="object-card__title" title={t('card.apiName')}>
          {data.apiName}
        </div>
        <div className="object-card__subtitle" title={t('card.masterLabel')}>
          <span className="object-card__subtitle-prefix">{t('card.label')}</span>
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
