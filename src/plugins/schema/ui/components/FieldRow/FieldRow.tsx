import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Handle, Position } from '@xyflow/react';
import { SchemaField } from '../../../types/SchemaERDData';
import './FieldRow.css';

interface FieldRowProps {
  field: Pick<SchemaField, 'apiName' | 'label' | 'dataType' | 'isRelationship' | 'description' | 'helpText'>;
  isNameField?: boolean;
  objectApiName?: string;
}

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
  ].filter(Boolean).join(' ');

  // Generate unique handle ID for relationship fields
  const handleId = field.isRelationship ? `${field.apiName}` : undefined;

  return (
    <div
      ref={rowRef}
      className={rowClass}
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
        <span className={`field-row__api-name ${field.isRelationship ? 'field-row__api-name--relationship' : ''}`}>
          {field.apiName}
        </span>
        {isNameField && <span className="field-row__icon">🔑</span>}
        {field.isRelationship && <span className="field-row__icon--rel">🔗</span>}
      </div>
      <span className="field-row__type">{field.dataType}</span>

      {showTooltip && hasTooltip && createPortal(
        <div
          className="field-row__tooltip"
          style={{ top: tooltipPos.top, left: tooltipPos.left }}
        >
          {field.description && (
            <div><strong>Description:</strong> {field.description}</div>
          )}
          {field.helpText && (
            <div style={{ marginTop: field.description ? 4 : 0 }}>
              <strong>Help Text:</strong> {field.helpText}
            </div>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
};
