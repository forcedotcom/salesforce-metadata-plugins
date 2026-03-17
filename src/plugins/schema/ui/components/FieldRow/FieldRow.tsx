import React, { useState } from 'react';
import { SchemaField } from '../../../types/SchemaERDData';
import { NewBadge } from '../NewBadge/NewBadge';

interface FieldRowProps {
  field: Pick<SchemaField, 'apiName' | 'label' | 'dataType' | 'isNew' | 'isRelationship' | 'description' | 'helpText'>;
  isNameField?: boolean;
}

export const FieldRow: React.FC<FieldRowProps> = ({ field, isNameField }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const hasTooltip = field.description || field.helpText;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '4px 12px',
        fontSize: 12,
        borderBottom: '1px solid #f0f0f0',
        position: 'relative',
        cursor: hasTooltip ? 'help' : 'default',
        background: showTooltip ? '#f8f9fa' : 'transparent',
        transition: 'background 0.15s',
      }}
      onMouseEnter={() => hasTooltip && setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flex: 1 }}>
        {isNameField && <span style={{ fontSize: 11 }}>🔑</span>}
        {field.isRelationship && <span style={{ fontSize: 10, color: '#706e6b' }}>🔗</span>}
        <span
          style={{
            color: '#3e3e3c',
            fontWeight: field.isRelationship ? 500 : 400,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {field.apiName}
        </span>
        {field.isNew && <NewBadge />}
      </div>
      <span
        style={{
          color: '#706e6b',
          fontSize: 11,
          flexShrink: 0,
          marginLeft: 8,
        }}
      >
        {field.dataType}
      </span>

      {/* Tooltip */}
      {showTooltip && hasTooltip && (
        <div
          style={{
            position: 'absolute',
            bottom: '100%',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#032d60',
            color: '#fff',
            padding: '8px 12px',
            borderRadius: 6,
            fontSize: 11,
            lineHeight: 1.5,
            maxWidth: 280,
            zIndex: 1000,
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
            pointerEvents: 'none',
            whiteSpace: 'normal',
          }}
        >
          {field.description && (
            <div>
              <strong>Description:</strong> {field.description}
            </div>
          )}
          {field.helpText && (
            <div style={{ marginTop: field.description ? 4 : 0 }}>
              <strong>Help Text:</strong> {field.helpText}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
