/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useState, memo, useCallback, useMemo, useRef, useEffect } from 'react';
import type { UemMetadata, UEMFragment, TransformMetadata } from '../../../types/UemMetadata';
import { PropertyRenderer } from '../PropertyRenderer/PropertyRenderer';
import './UEMVisualization.css';
import '../PropertyRenderer/PropertyRenderer.css';

interface VisualizationProps {
  data: UemMetadata;
  context: {
    filePath: string;
    fileName: string;
  };
}

interface NodeTypeLabels {
  block?: string | ((node: TreeNode) => string);
  region?: string | ((node: TreeNode) => string);
  field?: string | ((node: TreeNode) => string);
  dataProvider?: string | ((node: TreeNode) => string);
}

interface TreeNode {
  id: string;
  type: 'block' | 'region' | 'dataProvider' | 'field';
  definition?: string;
  name?: string;
  attributes?: Record<string, unknown>;
  children?: TreeNode[];
}

function convertToTreeNode(node: any, parentId = ''): TreeNode {
  const id = `${parentId}-${node.definition || node.name || node.type}-${Math.random()}`;
  
  return {
    id,
    type: node.type,
    definition: node.definition,
    name: node.name,
    attributes: node.attributes,
    children: node.children?.map((child: any, index: number) => 
      convertToTreeNode(child, `${id}-${index}`)
    )
  };
}

export default function UEMVisualization({ data, context }: VisualizationProps) {
  const [selectedNode, setSelectedNode] = useState<TreeNode | null>(null);

  const handleSelectNode = useCallback((node: TreeNode | null) => {
    setSelectedNode(node);
  }, []);

    // Debug logging
    console.log('[UEMVisualization] Received data:', data);
    console.log('[UEMVisualization] data.fragment:', data?.fragment);
    console.log('[UEMVisualization] fragment type:', typeof data?.fragment);
    console.log('[UEMVisualization] fragment children:', data?.fragment?.children);
  
    const fragment = data.fragment;
    const metadata = data.metadata;

  return (
    <div className="uem-visualizer">
      <OverviewPanel 
        fragment={fragment} 
        metadata={metadata}
      />
      <div className="visualizer-main">
        <StructureTree 
          fragment={fragment} 
          selectedNode={selectedNode}
          onSelectNode={handleSelectNode}
        />
        <DetailsPanel 
          selectedNode={selectedNode}
        />
      </div>
    </div>
  );
}

interface OverviewPanelProps {
  fragment: UEMFragment;
  metadata: TransformMetadata;
}

function OverviewPanel({ fragment, metadata }: OverviewPanelProps) {
  // Get root node attributes
  const rootAttributes = fragment.attributes || {};
  const allFields = Object.entries(rootAttributes);

  // If no attributes, show metadata info
  if (allFields.length === 0) {
    return (
      <div className="overview-panel">
        <h3>Overview</h3>
        <div className="overview-fields">
          <div className="overview-field">
            <label>Source Type</label>
            <span>{metadata.sourceType}</span>
          </div>
          <div className="overview-field">
            <label>Components</label>
            <span>{metadata.blockCount}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overview-panel">
      <h3>Overview</h3>
      <div className="overview-fields">
        {allFields.map(([key, value]) => (
          <div key={key} className="overview-field">
            <label>{formatFieldLabel(key)}</label>
            <span>{formatFieldValue(value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatFieldLabel(key: string): string {
  // Convert camelCase or snake_case to Title Case
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^./, str => str.toUpperCase())
    .trim();
}

function formatFieldValue(value: unknown): string {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'string' && value.includes('{!$')) {
    // It's a data binding
    return value;
  }
  return String(value);
}

interface StructureTreeProps {
  fragment: UEMFragment;
  selectedNode: TreeNode | null;
  onSelectNode: (node: TreeNode | null) => void;
}

function StructureTree({ fragment, selectedNode, onSelectNode }: StructureTreeProps) {
  const treeContainerRef = useRef<HTMLDivElement>(null);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);

  // Memoize tree structure to prevent recreating node objects
  const rootNode = useMemo(() => convertToTreeNode(fragment, 'root'), [fragment]);

  // Memoize data provider nodes to prevent recreating objects
  const dataProviderNodes = useMemo(() =>
    (fragment.dataProviders || []).map((dp, index) => ({
      id: `dp-${index}`,
      type: 'dataProvider' as const,
      definition: dp.definition,
      name: dp.expressionKey,
      attributes: dp.attributes
    })),
    [fragment.dataProviders]
  );

  const findNodeById = useCallback((nodeId: string): { node: TreeNode | null; parent: TreeNode | null } => {
    const search = (current: TreeNode, parent: TreeNode | null = null): { node: TreeNode | null; parent: TreeNode | null } => {
      if (current.id === nodeId) {
        return { node: current, parent };
      }
      if (current.children) {
        for (const child of current.children) {
          const result = search(child, current);
          if (result.node) return result;
        }
      }
      return { node: null, parent: null };
    };

    for (const dpNode of dataProviderNodes) {
      const result = search(dpNode);
      if (result.node) return result;
    }

    return search(rootNode);
  }, [dataProviderNodes, rootNode]);

  const getTreeItems = useCallback((): HTMLElement[] => {
    if (!treeContainerRef.current) return [];
    return Array.from(treeContainerRef.current.querySelectorAll('[role="treeitem"]')) as HTMLElement[];
  }, []);

  // Keep one node at a time in the tab order, all others with tabIndex={-1} 
  // so that we can focus programatically
  useEffect(() => {
    const treeItems = getTreeItems();
    if (treeItems.length === 0) {
      if (focusedNodeId !== null) {
        setFocusedNodeId(null);
      }
      return;
    }

    if (!focusedNodeId) {
      const firstId = treeItems[0].getAttribute('data-node-id');
      if (firstId) {
        setFocusedNodeId(firstId);
      }
      return;
    }

    const stillVisible = treeItems.some(item => item.getAttribute('data-node-id') === focusedNodeId);
    if (!stillVisible) {
      const firstId = treeItems[0].getAttribute('data-node-id');
      if (firstId) {
        setFocusedNodeId(firstId);
      }
    }
  }, [focusedNodeId, dataProviderNodes, rootNode, getTreeItems]);

  // Handle keyboard navigation based on W3C ARIA Tree View Pattern
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const treeItems = getTreeItems();
    const currentIndex = focusedNodeId
      ? treeItems.findIndex(item => item.getAttribute('data-node-id') === focusedNodeId)
      : -1;
    const currentItem = currentIndex >= 0 ? treeItems[currentIndex] : null;

    switch (e.key) {
      case 'ArrowDown':
        // Move focus to next focusable node without changing expansion
        e.preventDefault();
        if (currentIndex >= 0 && currentIndex < treeItems.length - 1) {
          const nextId = treeItems[currentIndex + 1].getAttribute('data-node-id');
          if (!nextId) break;
          setFocusedNodeId(nextId);
          treeItems[currentIndex + 1].focus();
        }
        break;

      case 'ArrowUp':
        // Move focus to previous focusable node without changing expansion
        e.preventDefault();
        if (currentIndex > 0) {
          const prevId = treeItems[currentIndex - 1].getAttribute('data-node-id');
          if (!prevId) break;
          setFocusedNodeId(prevId);
          treeItems[currentIndex - 1].focus();
        }
        break;

      case 'ArrowRight':
        // If focus is on a closed node -> open node (focus stays)
        // If focus is on an open node -> move focus to first child
        // If focus is on the last node -> do nothing
        e.preventDefault();
        if (focusedNodeId && currentItem) {
          const { node } = findNodeById(focusedNodeId);
          const hasChildren = !!(node && node.children && node.children.length > 0);
          if (hasChildren) {
            const isExpanded = currentItem.getAttribute('aria-expanded') === 'true';
            if (!isExpanded) {
              const expandBtn = currentItem.querySelector('.expand-button') as HTMLButtonElement | null;
              expandBtn?.click();
            } else {
              const currentLevel = Number(currentItem.getAttribute('aria-level') || '0');
              const nextItem = treeItems[currentIndex + 1];
              if (!nextItem) break;
              const nextLevel = Number(nextItem.getAttribute('aria-level') || '0');
              if (nextLevel === currentLevel + 1) {
                const childId = nextItem.getAttribute('data-node-id');
                if (!childId) break;
                setFocusedNodeId(childId);
                nextItem.focus();
              }
            }
          }
        }
        break;

      case 'ArrowLeft':
        // If focus is on an open node -> close node
        // If focus is on a child node that is also either an end node or a closed node -> moves focus to its parent node.
        // If focus is on a root node that is also either an end node or a closed node -> do nothing.
        e.preventDefault();
        if (focusedNodeId && currentItem) {
          const { node, parent } = findNodeById(focusedNodeId);
          const hasChildren = !!(node && node.children && node.children.length > 0);
          if (hasChildren) {
            const isExpanded = currentItem.getAttribute('aria-expanded') === 'true';
            if (isExpanded) {
              const expandBtn = currentItem.querySelector('.expand-button') as HTMLButtonElement | null;
              expandBtn?.click();
              break;
            }
          }
          if (parent) {
            setFocusedNodeId(parent.id);
            const parentElement = treeContainerRef.current?.querySelector(`[data-node-id="${parent.id}"]`);
            (parentElement as HTMLElement)?.focus();
          }
        }
        break;

      case 'Home':
        // Move to first node
        e.preventDefault();
        if (treeItems.length > 0) {
          const firstId = treeItems[0].getAttribute('data-node-id');
          if (!firstId) break;
          setFocusedNodeId(firstId);
          treeItems[0].focus();
        }
        break;

      case 'End':
        // Move to last visible/focusable node
        e.preventDefault();
        if (treeItems.length > 0) {
          const lastItem = treeItems[treeItems.length - 1];
          const lastId = lastItem.getAttribute('data-node-id');
          if (!lastId) break;
          setFocusedNodeId(lastId);
          lastItem.focus();
        }
        break;

      case 'Enter':
        // Perform default action (select node)
        e.preventDefault();
        if (focusedNodeId) {
          const { node } = findNodeById(focusedNodeId);
          if (node) {
            onSelectNode(node);
          }
        }
        break;

      case ' ':
        // Toggle selection state of focused node
        e.preventDefault();
        if (focusedNodeId) {
          if (selectedNode?.id === focusedNodeId) {
            onSelectNode(null);
          } else {
            const { node } = findNodeById(focusedNodeId);
            if (node) {
              onSelectNode(node);
            }
          }
        }
        break;
    }
  }, [focusedNodeId, getTreeItems, findNodeById, onSelectNode, selectedNode]);

  return (
    <div className="structure-tree">
      <h3>Structure</h3>
      
      <div
        className="tree-content"
        ref={treeContainerRef}
        onKeyDown={handleKeyDown}
        role="tree"
        aria-label="Component structure tree"
      >
        {dataProviderNodes.length > 0 && (
          <div className="data-providers-section">
            <div className="section-header">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <ellipse cx="12" cy="5" rx="9" ry="3" />
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
              </svg>
              <span>Data Providers ({dataProviderNodes.length})</span>
            </div>
            {dataProviderNodes.map((node) => (
              <TreeNodeComponent
                key={node.id}
                node={node}
                depth={1}
                selectedNodeId={selectedNode?.id || null}
                focusedNodeId={focusedNodeId}
                onSelectNode={onSelectNode}
                onFocusNode={setFocusedNodeId}
              />
            ))}
          </div>
        )}
        <TreeNodeComponent
          node={rootNode}
          depth={0}
          selectedNodeId={selectedNode?.id || null}
          focusedNodeId={focusedNodeId}
          onSelectNode={onSelectNode}
          onFocusNode={setFocusedNodeId}
        />
      </div>
    </div>
  );
}

interface TreeNodeComponentProps {
  node: TreeNode;
  depth: number;
  selectedNodeId: string | null;
  focusedNodeId: string | null;
  onSelectNode: (node: TreeNode) => void;
  onFocusNode: (nodeId: string) => void;
}

const TreeNodeComponent = memo(({ node, depth, selectedNodeId, focusedNodeId, onSelectNode, onFocusNode }: TreeNodeComponentProps) => {
  const [isExpanded, setIsExpanded] = useState(depth < 2);
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = node.id === selectedNodeId;
  const isFocused = node.id === focusedNodeId;
  const nodeRef = useRef<HTMLDivElement>(null);

  // Auto-focus when this becomes the focused node
  useEffect(() => {
    if (isFocused && nodeRef.current) {
      nodeRef.current.focus();
    }
  }, [isFocused]);

  const getIcon = () => {
    switch (node.type) {
      case 'block':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            <path d="m3.3 7 8.7 5 8.7-5" />
            <path d="M12 22V12" />
          </svg>
        );
      case 'region':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
            <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />
            <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
          </svg>
        );
      case 'field':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <line x1="7" y1="8" x2="17" y2="8" />
            <line x1="7" y1="12" x2="17" y2="12" />
            <line x1="7" y1="16" x2="13" y2="16" />
          </svg>
        );
      case 'dataProvider':
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="12" cy="5" rx="9" ry="3" />
            <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
          </svg>
        );
      default:
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" />
          </svg>
        );
    }
  };

  const getLabel = () => {
    if (node.definition) return node.definition;
    if (node.name) return node.name;
    return node.type;
  };

  const handleClick = useCallback(() => {
    onSelectNode(node);
    onFocusNode(node.id);
  }, [node, onSelectNode, onFocusNode]);

  const handleToggle = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(prev => !prev);
  }, []);

  const handleFocus = useCallback(() => {
    onFocusNode(node.id);
  }, [node.id, onFocusNode]);

  return (
    <div className="tree-node-wrapper" style={{ paddingLeft: depth * 16 }}>
      <div
        ref={nodeRef}
        className={`tree-node ${isSelected ? 'selected' : ''} ${isFocused ? 'focused' : ''}`}
        onClick={handleClick}
        onFocus={handleFocus}
        tabIndex={isFocused ? 0 : -1}
        role="treeitem"
        aria-level={depth + 1}
        aria-selected={isSelected}
        aria-expanded={hasChildren ? isExpanded : undefined}
        aria-label={`${getLabel()} (${node.type})`}
        data-node-id={node.id}
      >
        {hasChildren && (
          <button
            className="expand-button"
            onClick={handleToggle}
            tabIndex={-1}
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
        )}
        {!hasChildren && <span className="expand-spacer" />}

        <span className="node-icon">{getIcon()}</span>
        <span className="node-label">{getLabel()}</span>
        <span className={`node-type-badge ${node.type}`}>{node.type}</span>
      </div>

      {hasChildren && isExpanded && (
        <div className="tree-children" role="group">
          {node.children!.map((child) => (
            <TreeNodeComponent
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedNodeId={selectedNodeId}
              focusedNodeId={focusedNodeId}
              onSelectNode={onSelectNode}
              onFocusNode={onFocusNode}
            />
          ))}
        </div>
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // Check if this specific node's selection or focus state changed
  const wasSelected = prevProps.selectedNodeId === prevProps.node.id;
  const isNowSelected = nextProps.selectedNodeId === nextProps.node.id;
  const wasFocused = prevProps.focusedNodeId === prevProps.node.id;
  const isNowFocused = nextProps.focusedNodeId === nextProps.node.id;

  // Re-render if this node's selection or focus state changed
  if (wasSelected !== isNowSelected || wasFocused !== isNowFocused) {
    return false;
  }

  // Otherwise, only re-render if node data changed
  return prevProps.node === nextProps.node &&
         prevProps.depth === nextProps.depth &&
         prevProps.selectedNodeId === nextProps.selectedNodeId &&
         prevProps.focusedNodeId === nextProps.focusedNodeId &&
         prevProps.onSelectNode === nextProps.onSelectNode &&
         prevProps.onFocusNode === nextProps.onFocusNode;
});

interface DetailsPanelProps {
  selectedNode: TreeNode | null;
}

function DetailsPanel({ selectedNode }: DetailsPanelProps) {
  const emptyMessage = 'Select a node to view details';
  
  if (!selectedNode) {
    return (
      <div className="details-panel">
        <h3>Details</h3>
        <div className="details-content">
          <p className="details-empty">{emptyMessage}</p>
        </div>
      </div>
    );
  }

  const getNodeTitle = () => {
    if (selectedNode.definition) return selectedNode.definition;
    if (selectedNode.name) return selectedNode.name;
    return selectedNode.type;
  };

  const hasAttributes = selectedNode.attributes && Object.keys(selectedNode.attributes).length > 0;

  return (
    <div className="details-panel">
      <h3>Details</h3>
      <div className="details-content-filled">
        <div className="details-header">
          <span className={`details-type-badge ${selectedNode.type}`}>
            {selectedNode.type}
          </span>
          <h4 className="details-title">{getNodeTitle()}</h4>
        </div>

        {hasAttributes && (
          <div className="details-section">
            <h5>Attributes</h5>
            <div className="attributes-list-new">
              {Object.entries(selectedNode.attributes!).map(([key, value]) => (
                <PropertyRenderer 
                  key={key}
                  name={key}
                  value={value}
                  depth={0}
                />
              ))}
            </div>
          </div>
        )}

        {!hasAttributes && (
          <div className="details-section">
            <p className="no-details">No additional details available</p>
          </div>
        )}
      </div>
    </div>
  );
}

