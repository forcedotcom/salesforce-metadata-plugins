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
}

export const PropertyRenderer: React.FC<PropertyRendererProps> = ({
  name,
  value,
  depth = 0,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const type = getValueType(value);

  const renderValue = () => {
    switch (type) {
      case 'null':
      case 'undefined':
        return <NullRenderer />;

      case 'boolean': {
        // Handle both native boolean and string "true"/"false" from XML
        const boolValue = typeof value === 'string'
          ? value === 'true'
          : value as boolean;
        return <BooleanRenderer value={boolValue} />;
      }

      case 'number': {
        // Handle both native number and numeric string from XML
        const numValue = typeof value === 'string'
          ? parseFloat(value)
          : value as number;
        return <NumberRenderer value={numValue} />;
      }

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
          />
        );

      case 'object':
        return (
          <ObjectRenderer
            value={value as Record<string, unknown>}
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded(!isExpanded)}
            depth={depth}
          />
        );

      default:
        return <DefaultRenderer value={value} />;
    }
  };

  const isExpandable = type === 'object' || type === 'array';
  const isPrimitive = !isExpandable;

  // Generate item count badge for arrays/objects (both collapsed and expanded)
  const getItemCountBadge = () => {
    if (!isExpandable) return null;

    if (type === 'array') {
      const arr = value as unknown[];
      const count = arr.length;
      return count === 1 ? `${count} item` : `${count} items`;
    }

    if (type === 'object') {
      const obj = value as Record<string, unknown>;
      const count = Object.keys(obj).length;
      return count === 1 ? `${count} property` : `${count} properties`;
    }

    return null;
  };

  return (
    <div className={`property-renderer depth-${depth} ${isPrimitive ? 'inline' : 'block'}`} data-type={type}>
      {isPrimitive ? (
        // Inline layout for primitives: "key: value" on same line
        <div className="property-inline">
          <span className="property-name">{name}</span>
          <div className="property-value-inline">
            {renderValue()}
          </div>
        </div>
      ) : (
        // Block layout for complex types: header on one line, children indented below
        <>
          <div
            className="property-header"
            onClick={() => setIsExpanded(!isExpanded)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setIsExpanded(!isExpanded);
              }
            }}
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${name}`}
          >
            <button
              className="expand-toggle"
              tabIndex={-1}
              aria-hidden="true"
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
            {getItemCountBadge() && (
              <span className="property-item-count">{getItemCountBadge()}</span>
            )}
          </div>

          {isExpanded && (
            <div className="property-value-block">
              {renderValue()}
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ============================================================================
// Type Detection
// ============================================================================

/**
 * Helper function to evaluate raw XML string values and determine semantic type
 */
function detectTypeFromString(value: string): 'boolean' | 'number' | 'string' | 'binding' {
  // Check for data binding first
  if (value.includes('{!$')) return 'binding';

  // Check for boolean literals
  if (value === 'true' || value === 'false') return 'boolean';

  // Check for numeric values (integer or float, including negative)
  if (/^-?\d+\.?\d*$/.test(value) && value !== '') return 'number';

  // Everything else is a string
  return 'string';
}

function getValueType(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';

  const jsType = typeof value;

  if (jsType === 'boolean') return 'boolean';
  if (jsType === 'number') return 'number';

  if (jsType === 'string') {
    // For string values from XML, detect their semantic type
    return detectTypeFromString(value as string);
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
    <span className={`syntax-boolean ${value ? 'true' : 'false'}`}>
      <span className="boolean-icon">{value ? '✓' : '✗'}</span>
      {value ? 'true' : 'false'}
    </span>
  );
}

function NumberRenderer({ value }: { value: number }) {
  return <span className="syntax-number">{value.toLocaleString()}</span>;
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
  return <span className="syntax-string">{value}</span>;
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
}

function ArrayRenderer({ value, isExpanded, depth }: ArrayRendererProps) {
  if (value.length === 0) {
    return <span className="value-empty-array">[ ]</span>;
  }

  return (
    <div className="value-array">
      {value.map((item, index) => (
        <ArrayItemRenderer
          key={index}
          index={index}
          value={item}
          depth={depth + 1}
        />
      ))}
    </div>
  );
}

interface ArrayItemRendererProps {
  index: number;
  value: unknown;
  depth: number;
}

function ArrayItemRenderer({ index, value, depth }: ArrayItemRendererProps) {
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
        />
      ) : (
        // For primitive types, show index inline with value
        <div className="array-item-inline">
          <span className="array-index">[{index}]:</span>
          {type === 'boolean' && (
            <BooleanRenderer
              value={typeof value === 'string' ? value === 'true' : value as boolean}
            />
          )}
          {type === 'number' && (
            <NumberRenderer
              value={typeof value === 'string' ? parseFloat(value as string) : value as number}
            />
          )}
          {type === 'string' && <StringRenderer value={value as string} />}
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
}

function ObjectRenderer({ value, isExpanded, depth }: ObjectRendererProps) {
  const entries = Object.entries(value);

  if (entries.length === 0) {
    return <span className="value-empty-object">{'{ }'}</span>;
  }

  return (
    <div className="value-object">
      {entries.map(([key, val]) => (
        <PropertyRenderer
          key={key}
          name={key}
          value={val}
          depth={depth + 1}
        />
      ))}
    </div>
  );
}

