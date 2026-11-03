import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Handle, Position } from '@xyflow/react';
import { SchemaField } from '../../../types/SchemaERDData';
import { fieldNodeId } from '../../../schemaSelectionGraph';
import './FieldRow.css';
import { t, translateDataType } from '../../i18n';

interface FieldRowProps {
  field: Pick<
    SchemaField,
    'apiName' | 'label' | 'dataType' | 'isRelationship' | 'description' | 'helpText' | 'isExternalId'
  >;
  isNameField?: boolean;
  objectApiName: string;
}

const IdentityIcon: React.FC = () => (
  <svg
    className="field-row__icon"
    viewBox="0 0 52 52"
    width="14"
    height="14"
    aria-label={t('field.identity')}
  >
    <path
      fill="currentColor"
      d="M46 8H34.9l.1 1a7 7 0 0 1-7 7h-6a7 7 0 0 1-7-7l.1-1H6a4 4 0 0 0-4 4v30a4 4 0 0 0 4 4h40a4 4 0 0 0 4-4V12a4 4 0 0 0-4-4M21.7 38H10.3C9 38 8 36.8 8 35.5c0-2 2.1-3.1 4.3-4 1.5-.6 1.7-1.2 1.7-1.9 0-.6-.4-1.2-.9-1.7-.9-.8-1.4-2-1.4-3.3 0-2.5 1.5-4.6 4.2-4.6s4.2 2.1 4.2 4.6c0 1.3-.5 2.5-1.4 3.3-.5.5-.9 1.1-.9 1.7s.2 1.2 1.7 1.9c2.2.9 4.3 2 4.3 4 .2 1.3-.8 2.5-2.1 2.5M44 34a.94.94 0 0 1-1 1H29a.94.94 0 0 1-1-1v-2a.94.94 0 0 1 1-1h14a.94.94 0 0 1 1 1zm2-8a.94.94 0 0 1-1 1H29a.94.94 0 0 1-1-1v-2a.94.94 0 0 1 1-1h16a.94.94 0 0 1 1 1zM22 12h6c1.7 0 3-1.3 3-3s-1.3-3-3-3h-6c-1.7 0-3 1.3-3 3s1.3 3 3 3"
    />
  </svg>
);

export const FieldRow: React.FC<FieldRowProps> = ({ field, isNameField, objectApiName }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0 });
  const rowRef = useRef<HTMLDivElement>(null);
  const hasTooltip = field.description || field.helpText;

  const handleMouseEnter = () => {
    if (!hasTooltip || !rowRef.current) return;
    const rect = rowRef.current.getBoundingClientRect();
    setTooltipPos({
      top: rect.top,
      left: rect.left + rect.width / 2,
    });
    setShowTooltip(true);
  };

  const rowClass = [
    'field-row',
    hasTooltip ? 'field-row--hoverable' : '',
    showTooltip ? 'field-row--hovered' : '',
  ]
    .filter(Boolean)
    .join(' ');

  // Generate unique handle ID for relationship fields
  const handleId = field.isRelationship ? `${field.apiName}` : undefined;

  // SelectionGraph (C1): deterministic id === the field node the parser emits
  // (keyed on object + field apiName), so vibe-edit selection resolves by lookup.
  const mvId = fieldNodeId(objectApiName, field.apiName);

  return (
    <div
      ref={rowRef}
      className={rowClass}
      data-mv-id={mvId}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setShowTooltip(false)}
    >
      {/* Add source handle for relationship fields */}
      {field.isRelationship && handleId && (
        <Handle
          type="source"
          position={Position.Right}
          id={handleId}
          className="field-row__handle"
        />
      )}

      <div className="field-row__name">
        {isNameField && <IdentityIcon />}
        {field.isExternalId && <span className="field-row__ext-tag">{t('field.extTag')}</span>}
        <span
          className={`field-row__api-name ${field.isRelationship ? 'field-row__api-name--relationship' : ''}`}
        >
          {field.apiName}
        </span>
      </div>
      <span className="field-row__type">{translateDataType(field.dataType)}</span>

      {showTooltip &&
        hasTooltip &&
        createPortal(
          <div
            className="field-row__tooltip"
            style={{ top: tooltipPos.top, left: tooltipPos.left }}
          >
            {field.description && (
              <div>
                <strong>{t('field.description')}</strong> {field.description}
              </div>
            )}
            {field.helpText && (
              <div style={{ marginTop: field.description ? 4 : 0 }}>
                <strong>{t('field.helpText')}</strong> {field.helpText}
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
