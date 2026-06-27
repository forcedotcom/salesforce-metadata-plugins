/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useState, memo, useCallback, useMemo, useRef, useEffect } from 'react';
import type { UemMetadata, UEMFragment, TransformMetadata } from '../../../types/UemMetadata';
import { PropertyRenderer } from '../PropertyRenderer/PropertyRenderer';
import { convertToTreeNode, formatFieldLabel, formatFieldValue, findNodeById, type TreeNode } from '../../../../utils/uemTreeUtils';
import { useVibeEdit, type SelectableProps } from '@salesforce/metadata-core-sdk';
import { flexipageSelectionToContext } from '../../../../../plugins/flexipage/ui/vibeEdit';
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


export default function UEMVisualization({ data, context }: VisualizationProps) {
  const [selectedNode, setSelectedNode] = useState<TreeNode | null>(null);

  const handleSelectNode = useCallback((node: TreeNode | null) => {
    setSelectedNode(node);
  }, []);

  const fragment = data.fragment;
  const metadata = data.metadata;

  // The full tree (data providers + root) is the lookup root for resolving
  // marquee selections back to nodes. Built once and shared with the tree
  // renderer so the DOM ids (which embed Math.random()) match selection lookups.
  const rootNode = useMemo(() => convertToTreeNode(fragment, 'root'), [fragment]);
  const dataProviderNodes = useMemo<TreeNode[]>(
    () =>
      (fragment.dataProviders || []).map((dp, index) => ({
        id: `dp-${index}`,
        type: 'dataProvider' as const,
        definition: dp.definition,
        name: dp.expressionKey,
        attributes: dp.attributes,
      })),
    [fragment.dataProviders]
  );
  const lookupRoots = useMemo<TreeNode[]>(
    () => [...dataProviderNodes, rootNode],
    [dataProviderNodes, rootNode]
  );

  // Vibe-edit: the core-sdk hook owns the marquee overlay, the prompt panel, the
  // select-mode toggle, chip generation, and the SUBMIT_EDIT handoff. FlexiPage
  // supplies only the ~3-line mapper (selection → SpatialContext[]) and tags its
  // tree rows via getSelectableProps.
  // Stable mapper reference so the hook's contexts/chips memoization holds across renders.
  // Pass fileName (not filePath) for portability across all host environments.
  const mapSelection = useCallback(
    (selected: Parameters<typeof flexipageSelectionToContext>[0]) =>
      flexipageSelectionToContext(selected, lookupRoots, context.fileName),
    [lookupRoots, context.fileName]
  );
  const { toggleButton, overlay, panel, selectMode, isSelected, getSelectableProps } = useVibeEdit({
    data,
    spec: { map: mapSelection },
    options: {
      placeholder:
        'Describe the change you want… (e.g. “remove the Activities region” or “add a Related Lists component”)',
    },
  });

  return (
    <div className="uem-visualizer">
      <OverviewPanel
        fragment={fragment}
        metadata={metadata}
        toggleButton={toggleButton}
      />
      <div className="visualizer-main">
        <div className="structure-tree-region" style={{ position: 'relative', display: 'flex', minWidth: 0, flex: 1 }}>
          <StructureTree
            selectedNode={selectedNode}
            onSelectNode={handleSelectNode}
            selectMode={selectMode}
            isSelected={isSelected}
            getSelectableProps={getSelectableProps}
            rootNode={rootNode}
            dataProviderNodes={dataProviderNodes}
          />
          {overlay}
        </div>
        <DetailsPanel
          selectedNode={selectedNode}
        />
      </div>
      {panel}
    </div>
  );
}

interface OverviewPanelProps {
  fragment: UEMFragment;
  metadata: TransformMetadata;
  /** The select-mode toggle button provided by the useVibeEdit() hook. */
  toggleButton: React.ReactNode;
}

function OverviewPanel({ fragment, metadata, toggleButton }: OverviewPanelProps) {
  const rootAttributes = fragment.attributes || {};
  const allFields = Object.entries(rootAttributes);

  const label = String(rootAttributes.label || rootAttributes.masterLabel || '');
  const apiName = String(rootAttributes.apiName || rootAttributes.name || '');

  const primaryFields = ['label', 'masterLabel', 'apiName', 'name', 'type'];
  const secondaryFields = allFields.filter(([key]) => !primaryFields.includes(key));

  if (allFields.length === 0) {
    return (
      <div className="overview-panel" role="banner">
        <div className="overview-header-left">
          <svg className="header-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="9" x2="9" y2="21" /></svg>
          <div className="overview-identity-stack">
            <h2 className="overview-main-title">FlexiPage Visualization</h2>
            <p className="overview-subtitle">{metadata.sourceType}</p>
          </div>
        </div>
        <div className="overview-header-right">
          <div className="overview-badge">
            <span className="badge-label">Components:</span>
            <span className="badge-value">{metadata.blockCount}</span>
          </div>
          {toggleButton}
        </div>
      </div>
    );
  }

  return (
    <div className="overview-panel" role="banner">
      <div className="overview-header-left">
        <svg className="header-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="9" x2="9" y2="21" /></svg>
        <div className="overview-identity-stack">
          <h2 className="overview-main-title">{label || apiName || 'FlexiPage'}</h2>
          {label && apiName && label !== apiName && (
            <p className="overview-subtitle">{apiName}</p>
          )}
        </div>
      </div>

      <div className="overview-header-right">
        {secondaryFields.map(([key, value]) => (
          <div key={key} className="overview-badge">
            <span className="badge-label">{formatFieldLabel(key)}:</span>
            <span className="badge-value mv-truncate">{formatFieldValue(value)}</span>
          </div>
        ))}
        {toggleButton}
      </div>
    </div>
  );
}


interface StructureTreeProps {
  selectedNode: TreeNode | null;
  onSelectNode: (node: TreeNode | null) => void;
  selectMode: boolean;
  isSelected: (type: string, id: string) => boolean;
  /** Tagging helper from useVibeEdit() — stamps data-mv-* in select mode. */
  getSelectableProps: (type: string, id: string) => SelectableProps | Record<string, never>;
  /** Pre-built tree nodes (shared with the parent so DOM ids match selection lookups). */
  rootNode: TreeNode;
  dataProviderNodes: TreeNode[];
}

function StructureTree({ selectedNode, onSelectNode, selectMode, isSelected, getSelectableProps, rootNode, dataProviderNodes }: StructureTreeProps) {
  const treeContainerRef = useRef<HTMLDivElement>(null);
  const [collapseKey, setCollapseKey] = useState(0);

  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);

  // Select the root node by default on initial load
  useEffect(() => {
    if (!selectedNode && rootNode) {
      onSelectNode(rootNode);
    }
  }, [selectedNode, rootNode, onSelectNode]);

  const findNodeByIdInTree = useCallback((nodeId: string): { node: TreeNode | null; parent: TreeNode | null } => {
    return findNodeById(nodeId, [...dataProviderNodes, rootNode]);
  }, [dataProviderNodes, rootNode]);

  const getTreeItems = useCallback((): HTMLElement[] => {
    if (!treeContainerRef.current) return [];
    return Array.from(treeContainerRef.current.querySelectorAll('[role="treeitem"]')) as HTMLElement[];
  }, []);

  useEffect(() => {
    const treeItems = getTreeItems();
    if (treeItems.length === 0) {
      if (focusedNodeId !== null) {
        setFocusedNodeId(null);
      }
      return;
    }

    if (!focusedNodeId) return;

    const stillVisible = treeItems.some(item => item.getAttribute('data-node-id') === focusedNodeId);
    if (!stillVisible) {
      const firstId = treeItems[0].getAttribute('data-node-id');
      if (firstId) {
        setFocusedNodeId(firstId);
      }
    }
  }, [focusedNodeId, dataProviderNodes, rootNode, getTreeItems]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const treeItems = getTreeItems();
    const currentIndex = focusedNodeId
      ? treeItems.findIndex(item => item.getAttribute('data-node-id') === focusedNodeId)
      : -1;
    const currentItem = currentIndex >= 0 ? treeItems[currentIndex] : null;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (currentIndex >= 0 && currentIndex < treeItems.length - 1) {
          const nextId = treeItems[currentIndex + 1].getAttribute('data-node-id');
          if (!nextId) break;
          setFocusedNodeId(nextId);
          treeItems[currentIndex + 1].focus();
        }
        break;

      case 'ArrowUp':
        e.preventDefault();
        if (currentIndex > 0) {
          const prevId = treeItems[currentIndex - 1].getAttribute('data-node-id');
          if (!prevId) break;
          setFocusedNodeId(prevId);
          treeItems[currentIndex - 1].focus();
        }
        break;

      case 'ArrowRight':
        e.preventDefault();
        if (focusedNodeId && currentItem) {
          const { node } = findNodeByIdInTree(focusedNodeId);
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
        e.preventDefault();
        if (focusedNodeId && currentItem) {
          const { node, parent } = findNodeByIdInTree(focusedNodeId);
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

      case 'Enter':
        e.preventDefault();
        if (focusedNodeId) {
          const { node } = findNodeByIdInTree(focusedNodeId);
          if (node) {
            onSelectNode(node);
          }
        }
        break;

      case ' ':
        e.preventDefault();
        if (focusedNodeId) {
          if (selectedNode?.id === focusedNodeId) {
            onSelectNode(null);
          } else {
            const { node } = findNodeByIdInTree(focusedNodeId);
            if (node) {
              onSelectNode(node);
            }
          }
        }
        break;
    }
  }, [focusedNodeId, getTreeItems, findNodeByIdInTree, onSelectNode, selectedNode]);

  const handleCollapseAll = useCallback(() => {
    setCollapseKey(prev => prev + 1);
  }, []);

  const handleTreeFocus = useCallback(() => {
    if (focusedNodeId) return;

    const treeItems = getTreeItems();
    if (treeItems.length === 0) return;

    const firstId = treeItems[0].getAttribute('data-node-id');
    if (firstId) {
      setFocusedNodeId(firstId);
    }
  }, [focusedNodeId, getTreeItems]);

  const handleTreeBlur = useCallback((e: React.FocusEvent<HTMLDivElement>) => {
    const nextTarget = e.relatedTarget as Node | null;
    if (!nextTarget || !e.currentTarget.contains(nextTarget)) {
      setFocusedNodeId(null);
    }
  }, []);

  return (
    <div className="structure-tree">
      <div className="structure-tree-header">
        <h3>Structure</h3>
        <button
          className="collapse-all-button"
          onClick={handleCollapseAll}
          data-tooltip="Collapse all nodes"
          aria-label="Collapse all nodes"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9 9H4v1h5V9z" /><path fillRule="evenodd" clipRule="evenodd" d="M5 3l1-1h7l1 1v7l-1 1h-2v2l-1 1H3l-1-1V6l1-1h2V3zm1 2h4l1 1v4h2V3H6v2zm4 1H3v7h7V6z" /></svg>
        </button>
      </div>

      <div
        className="tree-content"
        ref={treeContainerRef}
        onKeyDown={handleKeyDown}
        onFocus={handleTreeFocus}
        onBlur={handleTreeBlur}
        role="tree"
        aria-label="Component structure tree"
        tabIndex={0}
      >
        <div className="tree-scroll-inner">
          {dataProviderNodes.length > 0 && (
            <div className="data-providers-section">
              <div className="section-header">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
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
                  collapseKey={collapseKey}
                  selectMode={selectMode}
                  isSelected={isSelected}
                  getSelectableProps={getSelectableProps}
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
            collapseKey={collapseKey}
            selectMode={selectMode}
            isSelected={isSelected}
            getSelectableProps={getSelectableProps}
          />
        </div>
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
  collapseKey: number;
  selectMode: boolean;
  isSelected: (type: string, id: string) => boolean;
  getSelectableProps: (type: string, id: string) => SelectableProps | Record<string, never>;
}

const TreeNodeComponent = memo(({ node, depth, selectedNodeId, focusedNodeId, onSelectNode, onFocusNode, collapseKey, selectMode, isSelected, getSelectableProps }: TreeNodeComponentProps) => {
  const [isExpanded, setIsExpanded] = useState(depth < 2);
  const hasChildren = node.children && node.children.length > 0;
  const isSelected_nav = node.id === selectedNodeId;
  const isMarqueeSelected = selectMode && isSelected(node.type, node.id);
  const isFocused = node.id === focusedNodeId;
  const nodeRef = useRef<HTMLDivElement>(null);

  // In select mode, the marquee overlay owns gestures; tag this row as a
  // selectable element (data-mv-*) so it's hit-testable by id. The hook's
  // helper returns empty props when select mode is off.
  const selectableAttrs = getSelectableProps(node.type, node.id);

  useEffect(() => {
    if (isFocused && nodeRef.current) {
      nodeRef.current.focus();
    }
  }, [isFocused]);

  useEffect(() => {
    if (collapseKey > 0) {
      setIsExpanded(false);
    }
  }, [collapseKey]);

  const getIconClass = () => {
    switch (node.type) {
      case 'block':
        return 'component';
      case 'field':
        return 'field';
      case 'region':
      case 'dataProvider':
      default:
        return 'structural';
    }
  };

  const getIcon = () => {
    switch (node.type) {
      case 'block':
        return (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            <path d="m3.3 7 8.7 5 8.7-5" />
            <path d="M12 22V12" />
          </svg>
        );
      case 'region':
        return (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
            <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />
            <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
          </svg>
        );
      case 'field':
        return (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <line x1="7" y1="8" x2="17" y2="8" />
            <line x1="7" y1="12" x2="17" y2="12" />
            <line x1="7" y1="16" x2="13" y2="16" />
          </svg>
        );
      case 'dataProvider':
        return (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <ellipse cx="12" cy="5" rx="9" ry="3" />
            <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
          </svg>
        );
      default:
        return (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
    if (hasChildren) {
      setIsExpanded(prev => !prev);
    }
  }, [node, onSelectNode, onFocusNode, hasChildren]);

  const handleToggle = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(prev => !prev);
  }, []);

  const handleFocus = useCallback(() => {
    onFocusNode(node.id);
  }, [node.id, onFocusNode]);

  const indentWidth = depth * 12;

  return (
    <div className="tree-node-wrapper">
      <div
        ref={nodeRef}
        className={`tree-node ${isSelected_nav ? 'selected' : ''} ${isFocused ? 'focused' : ''} ${isMarqueeSelected ? 'marquee-selected' : ''}`}
        onClick={handleClick}
        onFocus={handleFocus}
        tabIndex={isFocused ? 0 : -1}
        role="treeitem"
        aria-level={depth + 1}
        aria-selected={isSelected_nav}
        aria-expanded={hasChildren ? isExpanded : undefined}
        aria-label={`${getLabel()} (${node.type})`}
        data-node-id={node.id}
        {...selectableAttrs}
      >
        {indentWidth > 0 && <div className="indent-spacer" style={{ width: `${indentWidth}px` }} />}

        <div className="node-content">
          {hasChildren && (
            <button
              className="expand-button"
              onClick={handleToggle}
              tabIndex={-1}
              aria-label={isExpanded ? 'Collapse' : 'Expand'}
            >
              {isExpanded ? (
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              ) : (
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              )}
            </button>
          )}
          {!hasChildren && <span className="expand-spacer" />}

          <span className={`node-icon ${getIconClass()}`}>{getIcon()}</span>
          <span className="node-label">{getLabel()}</span>
        </div>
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
              collapseKey={collapseKey}
              selectMode={selectMode}
              isSelected={isSelected}
              getSelectableProps={getSelectableProps}
            />
          ))}
        </div>
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  const wasSelected = prevProps.selectedNodeId === prevProps.node.id;
  const isNowSelected = nextProps.selectedNodeId === nextProps.node.id;
  const wasFocused = prevProps.focusedNodeId === prevProps.node.id;
  const isNowFocused = nextProps.focusedNodeId === nextProps.node.id;

  if (wasSelected !== isNowSelected || wasFocused !== isNowFocused) {
    return false;
  }

  if (prevProps.collapseKey !== nextProps.collapseKey) {
    return false;
  }

  // Re-render when select mode toggles or this node's marquee-selected state changes.
  if (prevProps.selectMode !== nextProps.selectMode) {
    return false;
  }
  const wasMarquee = prevProps.selectMode && prevProps.isSelected(prevProps.node.type, prevProps.node.id);
  const isNowMarquee = nextProps.selectMode && nextProps.isSelected(nextProps.node.type, nextProps.node.id);
  if (wasMarquee !== isNowMarquee) {
    return false;
  }

  return prevProps.node === nextProps.node &&
         prevProps.depth === nextProps.depth &&
         prevProps.selectedNodeId === nextProps.selectedNodeId &&
         prevProps.focusedNodeId === nextProps.focusedNodeId &&
         prevProps.onSelectNode === nextProps.onSelectNode &&
         prevProps.onFocusNode === nextProps.onFocusNode &&
         prevProps.isSelected === nextProps.isSelected &&
         prevProps.getSelectableProps === nextProps.getSelectableProps;
});

interface DetailsPanelProps {
  selectedNode: TreeNode | null;
}

function DetailsPanel({ selectedNode }: DetailsPanelProps) {
  const emptyMessage = 'Select a node to view details';

  if (!selectedNode) {
    return (
      <div className="details-panel">
        <div className="details-panel-header">
          <h3>Details</h3>
        </div>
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
      <div className="details-panel-header">
        <h3>Details</h3>
        <div className="details-badge">
          <span className="badge-value mv-truncate">{getNodeTitle()}</span>
        </div>
      </div>
      <div className="details-content-filled">
        {hasAttributes && (
          <div className="details-attributes">
            {Object.entries(selectedNode.attributes!).map(([key, value]) => (
              <PropertyRenderer
                key={key}
                name={key}
                value={value}
                depth={0}
              />
            ))}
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
