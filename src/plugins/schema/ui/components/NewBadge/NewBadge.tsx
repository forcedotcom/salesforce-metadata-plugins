import React from 'react';

interface NewBadgeProps {
  style?: React.CSSProperties;
}

export const NewBadge: React.FC<NewBadgeProps> = ({ style }) => (
  <span
    style={{
      display: 'inline-block',
      padding: '1px 8px',
      borderRadius: 10,
      background: '#2e844a',
      color: '#fff',
      fontSize: 9,
      fontWeight: 700,
      letterSpacing: 0.5,
      textTransform: 'uppercase' as const,
      lineHeight: '16px',
      verticalAlign: 'middle',
      marginLeft: 6,
      ...style,
    }}
  >
    New
  </span>
);
