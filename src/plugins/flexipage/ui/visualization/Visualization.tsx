/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useState, useEffect, useMemo } from 'react';
import type { SalesforceFlexipage } from '../../types/FlexipageMetadata';
import templateConfig from '../../assets/flexipage-templates-config-v2.json';
import './Visualization.css';

interface VisualizationProps {
  data: SalesforceFlexipage;
  context: {
    filePath: string;
    fileName: string;
    theme?: 'light' | 'dark';
  };
}

// Helper function to get form factor label
function getFormFactorLabel(code: string): string {
  switch (code) {
    case 'Large':
      return 'Desktop';
    case 'MediumLandscape':
      return 'Tablet Landscape';
    case 'Medium':
      return 'Tablet';
    case 'Small':
      return 'Mobile';
    default:
      return code;
  }
}

// SVG icons for form factors
const FormFactorIcons: Record<string, React.ReactNode> = {
  Large: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  ),
  MediumLandscape: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="5" width="20" height="14" rx="2" />
    </svg>
  ),
  Medium: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <line x1="9" y1="18" x2="15" y2="18" />
    </svg>
  ),
  Small: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <line x1="10" y1="18" x2="14" y2="18" />
    </svg>
  ),
};

export default function Visualization({ data, context }: VisualizationProps) {
  const [selectedFormFactor, setSelectedFormFactor] = useState<string>('Large');

  // Extract template info from config
  const templateName = (data.metadata as any).template?.name || '';
  const templateInfo = useMemo(() => {
    const config: any = templateConfig;
    return (config?.templates || []).find((t: any) => t.templateName === templateName) || null;
  }, [templateName]);

  // Determine supported form factors
  const supportedFormFactors = useMemo(() => {
    if (templateInfo?.cssGrid) {
      const order = ['Large', 'MediumLandscape', 'Medium', 'Small'];
      const supported = order.filter((ff) =>
        Object.prototype.hasOwnProperty.call(templateInfo.cssGrid, ff)
      );
      return supported.length > 0 ? supported : ['Large'];
    }
    return templateInfo?.supportedFormFactors || ['Large'];
  }, [templateInfo]);

  // Get grid config for current form factor
  const gridConfig = useMemo(() => {
    return templateInfo?.cssGrid?.[selectedFormFactor] || {};
  }, [templateInfo, selectedFormFactor]);

  // Validation warnings
  const validationWarnings = useMemo(() => {
    const warnings: string[] = [];
    if (!templateInfo) {
      warnings.push('Template configuration not found. Using default layout.');
    } else {
      const validRegionNames: string[] = (templateInfo.regions || []).map((r: any) => r.name);
      for (const region of data.regions) {
        if (!validRegionNames.includes(region.name)) {
          warnings.push(
            `Region "${region.name}" is not defined in template "${templateInfo.templateName}". Valid regions: ${validRegionNames.join(', ')}`
          );
        }
      }
    }
    return warnings;
  }, [templateInfo, data.regions]);

  // Calculate counts
  const regionsCount = data.regions.length;
  const componentsCount = data.regions.reduce((n, r) => {
    const compCount = r.componentInstances ? r.componentInstances.length : 0;
    const itemCompCount = r.itemInstances
      ? r.itemInstances.filter((i) => (i as any).componentInstance).length
      : 0;
    return n + compCount + itemCompCount;
  }, 0);

  // Apply grid styles dynamically
  useEffect(() => {
    const regionsContainer = document.querySelector('.regions-container') as HTMLElement;
    if (regionsContainer && gridConfig) {
      Object.entries(gridConfig).forEach(([key, value]) => {
        const cssKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
        regionsContainer.style.setProperty(cssKey, value as string);
      });
    }
  }, [gridConfig]);

  const title = (data.metadata as any).masterLabel || data.metadata.label;
  const objectName = (data.metadata as any).sobjectType;

  return (
    <div className="flexipage-app">
      <div className="container">
        <div className="header">
          <div className="title-row">
            <div className="title">
              <div className="icon">🧩</div>
              {title}
            </div>
            <div className="form-factor-controls">
              {supportedFormFactors.map((code) => (
                <button
                  key={code}
                  className={`form-factor-btn ${selectedFormFactor === code ? 'active' : ''}`}
                  onClick={() => setSelectedFormFactor(code)}
                  title={getFormFactorLabel(code)}
                >
                  <span className="icon">{FormFactorIcons[code]}</span>
                  <span className="label">{getFormFactorLabel(code)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="subtitle">{context.fileName}</div>
          <div className="meta">
            <div className="meta-item">
              <span className="label">Type</span>
              <span className="value">{data.metadata.type}</span>
            </div>
            {objectName && (
              <div className="meta-item">
                <span className="label">Object</span>
                <span className="value">{objectName}</span>
              </div>
            )}
            {templateName && (
              <div className="meta-item">
                <span className="label">Template</span>
                <span className="value">{templateName}</span>
              </div>
            )}
            <div className="meta-item">
              <span className="label">API</span>
              <span className="value">{data.metadata.apiVersion}</span>
            </div>
            <div className="meta-item">
              <span className="label">Regions</span>
              <span className="value">{regionsCount}</span>
            </div>
            <div className="meta-item">
              <span className="label">Components</span>
              <span className="value">{componentsCount}</span>
            </div>
          </div>
        </div>

        {validationWarnings.length > 0 && (
          <div className="validation-warnings">
            <div className="warning-header">⚠️ Template Validation Warnings</div>
            {validationWarnings.map((warning, index) => (
              <div key={index} className="warning-item">
                {warning}
              </div>
            ))}
          </div>
        )}

        <div className="viewport-container">
          <div className="viewport-wrapper">
            <div className={`viewport-frame ${selectedFormFactor.toLowerCase()}`}>
              <div className="regions-container">
                {data.regions && data.regions.length > 0 ? (
                  data.regions.map((region, index) => (
                    <section
                      key={index}
                      className="region"
                      data-region-name={region.name}
                      data-grid-area={region.name}
                      style={{ gridArea: region.name }}
                    >
                      <div className="region-title">
                        {region.name}
                        {region.type && <span className="region-type"> ({region.type})</span>}
                      </div>
                      {region.mode && <div className="region-sub">Mode: {region.mode}</div>}
                      <div className="components">
                        {region.componentInstances && region.componentInstances.length > 0 ? (
                          region.componentInstances.map((comp, compIndex) => (
                            <div key={compIndex} className="component">
                              <div className="component-header">
                                <div className="component-name">
                                  {comp.componentName || comp.identifier}
                                </div>
                                {comp.identifier && (
                                  <div className="component-type">{comp.identifier}</div>
                                )}
                              </div>
                              <div className="properties">
                                {comp.componentInstanceProperties &&
                                comp.componentInstanceProperties.length > 0 ? (
                                  comp.componentInstanceProperties.map((prop, propIndex) => (
                                    <div key={propIndex} className="prop">
                                      <span className="k">
                                        {prop.name}
                                        {prop.type && <span className="type"> ({prop.type})</span>}
                                      </span>
                                      <span className="v">{prop.value}</span>
                                    </div>
                                  ))
                                ) : (
                                  <div className="prop empty">No properties</div>
                                )}
                              </div>
                              {comp.visibility && comp.visibility.conditions && comp.visibility.conditions.length > 0 && (
                                <div className="visibility">
                                  <div className="vis-title">Visibility</div>
                                  {comp.visibility.conditionLogic && (
                                    <div className="logic">{comp.visibility.conditionLogic}</div>
                                  )}
                                  {comp.visibility.conditions.map((cond, condIndex) => (
                                    <div key={condIndex} className="cond">
                                      {cond.leftValue} <span className="op">{cond.operator}</span>{' '}
                                      {cond.rightValue}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="empty">No component instances in this region</div>
                        )}
                      </div>

                      {region.itemInstances && region.itemInstances.length > 0 && (
                        <>
                          {region.itemInstances.map((ii, itemIndex) => (
                            <div key={itemIndex} className="item-instance">
                              <div className="item-title">Item Instance</div>
                              {ii.fieldInstance && (
                                <div className="field-block">
                                  <div className="field-title">
                                    Field: {ii.fieldInstance.fieldItem}
                                  </div>
                                  {ii.fieldInstance.fieldInstanceProperties &&
                                  ii.fieldInstance.fieldInstanceProperties.length > 0 ? (
                                    ii.fieldInstance.fieldInstanceProperties.map((fp, fpIndex) => (
                                      <div key={fpIndex} className="prop">
                                        <span className="k">{fp.name}</span>
                                        <span className="v">{fp.value}</span>
                                      </div>
                                    ))
                                  ) : (
                                    <div className="prop empty">No field properties</div>
                                  )}
                                </div>
                              )}
                              {ii.componentInstance && (
                                <div className="component">
                                  <div className="component-header">
                                    <div className="component-name">
                                      {ii.componentInstance.componentName ||
                                        ii.componentInstance.identifier}
                                    </div>
                                    {ii.componentInstance.identifier && (
                                      <div className="component-type">
                                        {ii.componentInstance.identifier}
                                      </div>
                                    )}
                                  </div>
                                  <div className="properties">
                                    {ii.componentInstance.componentInstanceProperties &&
                                    ii.componentInstance.componentInstanceProperties.length > 0 ? (
                                      ii.componentInstance.componentInstanceProperties.map(
                                        (p2, p2Index) => (
                                          <div key={p2Index} className="prop">
                                            <span className="k">
                                              {p2.name}
                                              {p2.type && <span className="type"> ({p2.type})</span>}
                                            </span>
                                            <span className="v">{p2.value}</span>
                                          </div>
                                        )
                                      )
                                    ) : (
                                      <div className="prop empty">No properties</div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </>
                      )}
                    </section>
                  ))
                ) : (
                  <div className="empty">No regions found in this FlexiPage</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

