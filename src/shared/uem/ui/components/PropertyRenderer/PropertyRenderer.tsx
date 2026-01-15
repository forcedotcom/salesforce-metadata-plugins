/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useState } from 'react';
import './PropertyRenderer.css';

interface PropertyRendererProps {
  name: string;
  value: unknown;
  depth?: number;
  theme?: 'light' | 'dark';
}

export const PropertyRenderer: React.FC<PropertyRendererProps> = ({ 
  name, 
  value, 
  depth = 0,
  theme = 'light'
}) => {
  const [isExpanded, setIsExpanded] = useState(depth < 2);
  const type = getValueType(value);

  const renderValue = () => {
    switch (type) {
      case 'null':
      case 'undefined':
        return <NullRenderer />;
      
      case 'boolean':
        return <BooleanRenderer value={value as boolean} />;
      
      case 'number':
        return <NumberRenderer value={value as number} />;
      
      case 'string':
        return <StringRenderer value={value as string} />;
      
      case 'binding':
        return <BindingRenderer value={value as string} />;
      
      case 'array':
        return (
          <ArrayRenderer 
            value={value as unknown[]} 
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded(!isExpanded)}
            depth={depth}
            theme={theme}
          />
        );
      
      case 'object':
        return (
          <ObjectRenderer 
            value={value as Record<string, unknown>} 
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded(!isExpanded)}
            depth={depth}
            theme={theme}
          />
        );
      
      default:
        return <DefaultRenderer value={value} />;
    }
  };

  const isExpandable = type === 'object' || type === 'array';
  const isPrimitive = !isExpandable;
  const showTypeTag = isExpandable; // Only show type tag for complex types

  return (
    <div className={`property-renderer depth-${depth} ${isPrimitive ? 'inline' : 'block'}`} data-type={type}>
      {isPrimitive ? (
        // Inline layout for primitives: "key: value" on same line
        <div className="property-inline">
          <span className="property-name">{name}</span>
          <span className="property-colon">:</span>
          <div className="property-value-inline">
            {renderValue()}
          </div>
        </div>
      ) : (
        // Block layout for complex types: header on one line, children indented below
        <>
          <div className="property-header">
            <button 
              className="expand-toggle"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-label={isExpanded ? 'Collapse' : 'Expand'}
            >
              {isExpanded ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              )}
            </button>
            
            <span className="property-name">{name}</span>
            {showTypeTag && <span className="property-type-tag">{type}</span>}
          </div>
          
          <div className="property-value-block">
            {renderValue()}
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================================
// Type Detection
// ============================================================================

function getValueType(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  
  const jsType = typeof value;
  
  if (jsType === 'boolean') return 'boolean';
  if (jsType === 'number') return 'number';
  
  if (jsType === 'string') {
    // Check if it's a data binding
    if ((value as string).includes('{!$')) return 'binding';
    return 'string';
  }
  
  if (Array.isArray(value)) return 'array';
  if (jsType === 'object') return 'object';
  
  return jsType;
}

// ============================================================================
// Primitive Type Renderers
// ============================================================================

function NullRenderer() {
  return <span className="value-null">null</span>;
}

function BooleanRenderer({ value }: { value: boolean }) {
  return (
    <span className={`value-boolean ${value ? 'true' : 'false'}`}>
      <span className="boolean-icon">{value ? '✓' : '✗'}</span>
      {value ? 'true' : 'false'}
    </span>
  );
}

function NumberRenderer({ value }: { value: number }) {
  return <span className="value-number">{value.toLocaleString()}</span>;
}

function StringRenderer({ value }: { value: string }) {
  // Handle URLs
  if (value.startsWith('http://') || value.startsWith('https://')) {
    return (
      <a href={value} target="_blank" rel="noopener noreferrer" className="value-url">
        {value}
      </a>
    );
  }
  
  // Regular string
  return <span className="value-string">"{value}"</span>;
}

function BindingRenderer({ value }: { value: string }) {
  // Extract the binding expression - support various formats
  const match = value.match(/\{!(\$[\w.]+)\}/);
  const expression = match ? match[1] : value;
  
  return (
    <span className="value-binding">
      <span className="binding-icon">⚡</span>
      <span className="binding-expression">{expression}</span>
    </span>
  );
}

function DefaultRenderer({ value }: { value: unknown }) {
  return <span className="value-default">{String(value)}</span>;
}

// ============================================================================
// Complex Type Renderers
// ============================================================================

interface ArrayRendererProps {
  value: unknown[];
  isExpanded: boolean;
  onToggle: () => void;
  depth: number;
  theme: 'light' | 'dark';
}

function ArrayRenderer({ value, isExpanded, depth, theme }: ArrayRendererProps) {
  if (value.length === 0) {
    return <span className="value-empty-array">[ ]</span>;
  }

  if (!isExpanded) {
    const preview = value.length === 1 
      ? `[ ${value.length} item ]` 
      : `[ ${value.length} items ]`;
    return (
      <span className="value-collapsed">
        {preview}
      </span>
    );
  }

  return (
    <div className="value-array">
      {value.map((item, index) => (
        <ArrayItemRenderer
          key={index}
          index={index}
          value={item}
          depth={depth + 1}
          theme={theme}
        />
      ))}
    </div>
  );
}

interface ArrayItemRendererProps {
  index: number;
  value: unknown;
  depth: number;
  theme: 'light' | 'dark';
}

function ArrayItemRenderer({ index, value, depth, theme }: ArrayItemRendererProps) {
  const type = getValueType(value);
  const isComplex = type === 'object' || type === 'array';

  return (
    <div className="array-item">
      {isComplex ? (
        // For complex types, render them with full property renderer and show index
        <PropertyRenderer
          name={`[${index}]`}
          value={value}
          depth={depth}
          theme={theme}
        />
      ) : (
        // For primitive types, show index inline with value
        <div className="array-item-inline">
          <span className="array-index">[{index}]:</span>
          {type === 'string' && <StringRenderer value={value as string} />}
          {type === 'number' && <NumberRenderer value={value as number} />}
          {type === 'boolean' && <BooleanRenderer value={value as boolean} />}
          {type === 'binding' && <BindingRenderer value={value as string} />}
          {type === 'null' && <NullRenderer />}
          {type === 'undefined' && <NullRenderer />}
          {!['string', 'number', 'boolean', 'binding', 'null', 'undefined'].includes(type) && (
            <DefaultRenderer value={value} />
          )}
        </div>
      )}
    </div>
  );
}

interface ObjectRendererProps {
  value: Record<string, unknown>;
  isExpanded: boolean;
  onToggle: () => void;
  depth: number;
  theme: 'light' | 'dark';
}

function ObjectRenderer({ value, isExpanded, depth, theme }: ObjectRendererProps) {
  const entries = Object.entries(value);
  
  if (entries.length === 0) {
    return <span className="value-empty-object">{'{ }'}</span>;
  }

  if (!isExpanded) {
    const preview = entries.length === 1 
      ? `{ ${entries.length} property }` 
      : `{ ${entries.length} properties }`;
    return (
      <span className="value-collapsed">
        {preview}
      </span>
    );
  }

  return (
    <div className="value-object">
      {entries.map(([key, val]) => (
        <PropertyRenderer
          key={key}
          name={key}
          value={val}
          depth={depth + 1}
          theme={theme}
        />
      ))}
    </div>
  );
}

