import React, { useState } from 'react';

interface StandardFieldAccordionProps {
  count: number;
}

const STANDARD_FIELDS = [
  { name: 'Id', type: 'ID' },
  { name: 'OwnerId', type: 'Lookup(User)' },
  { name: 'CreatedById', type: 'Lookup(User)' },
  { name: 'CreatedDate', type: 'DateTime' },
  { name: 'LastModifiedById', type: 'Lookup(User)' },
  { name: 'LastModifiedDate', type: 'DateTime' },
  { name: 'SystemModstamp', type: 'DateTime' },
  { name: 'IsDeleted', type: 'Checkbox' },
];

export const StandardFieldAccordion: React.FC<StandardFieldAccordionProps> = ({ count }) => {
  const [expanded, setExpanded] = useState(false);

  if (count <= 0) return null;

  const fieldsToShow = STANDARD_FIELDS.slice(0, count);

  return (
    <div style={{ borderTop: '1px solid #e5e5e5' }}>
      <div
        style={{
          padding: '6px 12px',
          cursor: 'pointer',
          userSelect: 'none',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 11,
          color: '#706e6b',
          background: expanded ? '#fafafa' : 'transparent',
          transition: 'background 0.15s',
        }}
        onClick={(e) => {
          e.stopPropagation();
          setExpanded(!expanded);
        }}
      >
        <span style={{ fontSize: 8, transition: 'transform 0.2s', transform: expanded ? 'rotate(90deg)' : 'none' }}>
          ▶
        </span>
        <span>Standard Fields ({count})</span>
      </div>

      {expanded && (
        <div style={{ background: '#fafafa' }}>
          {fieldsToShow.map((f) => (
            <div
              key={f.name}
              style={{
                padding: '3px 12px 3px 28px',
                fontSize: 11,
                color: '#706e6b',
                display: 'flex',
                justifyContent: 'space-between',
                borderTop: '1px solid #f0f0f0',
              }}
            >
              <span>{f.name}</span>
              <span style={{ fontSize: 10, opacity: 0.8 }}>{f.type}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
