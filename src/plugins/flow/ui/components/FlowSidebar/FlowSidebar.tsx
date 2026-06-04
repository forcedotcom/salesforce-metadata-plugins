/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useState } from 'react';
import { FlowResources, FlowProperties } from '../../../types/FlowMetadata';
import './FlowSidebar.css';

interface FlowSidebarProps {
  resources: FlowResources;
  properties: FlowProperties;
  isOpen: boolean;
  onToggle: () => void;
}

export function FlowSidebar({ resources, properties, isOpen, onToggle }: FlowSidebarProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['properties']));

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  const getValueString = (value: any): string => {
    if (!value) return '';
    return (
      value.stringValue ||
      value.numberValue ||
      value.booleanValue ||
      value.elementReference ||
      value.formulaExpression ||
      value.dateValue ||
      value.dateTimeValue ||
      ''
    );
  };

  const hasResources =
    (resources.variables && resources.variables.length > 0) ||
    (resources.formulas && resources.formulas.length > 0) ||
    (resources.constants && resources.constants.length > 0) ||
    (resources.textTemplates && resources.textTemplates.length > 0) ||
    (resources.choices && resources.choices.length > 0) ||
    (resources.dynamicChoiceSets && resources.dynamicChoiceSets.length > 0) ||
    (resources.stages && resources.stages.length > 0);

  // Always show sidebar if there are properties or resources
  const hasContent = hasResources || properties;

  if (!hasContent) {
    return null;
  }

  return (
    <>
      <button
        className={`flow-sidebar-toggle ${isOpen ? 'hidden' : ''}`}
        onClick={onToggle}
        title="Toggle Resources Panel"
      >
        <span className="toggle-icon">▶</span>
        <span className="toggle-label">Resources</span>
      </button>

      <div className={`flow-sidebar ${isOpen ? 'open' : 'closed'}`}>
        <div className="flow-sidebar-header">
          <h3>Flow Information</h3>
          <button className="close-button" onClick={onToggle} title="Close">
            ✕
          </button>
        </div>

        <div className="flow-sidebar-content">
          {/* Flow Properties */}
          {properties && (
            <div className="resource-section">
              <button className="section-header" onClick={() => toggleSection('properties')}>
                <span className="section-arrow">
                  {expandedSections.has('properties') ? '▼' : '▶'}
                </span>
                <span className="section-title">Flow Properties</span>
              </button>
              {expandedSections.has('properties') && (
                <div className="section-content">
                  <div className="resource-item">
                    {properties.label && (
                      <div className="resource-props">
                        <span className="resource-prop">Label: {properties.label}</span>
                      </div>
                    )}
                    {properties.description && (
                      <div className="resource-props">
                        <span className="resource-prop">Description: {properties.description}</span>
                      </div>
                    )}
                    {properties.processType && (
                      <div className="resource-props">
                        <span className="resource-prop">Type: {properties.processType}</span>
                      </div>
                    )}
                    {properties.apiVersion && (
                      <div className="resource-props">
                        <span className="resource-prop">API Version: {properties.apiVersion}</span>
                      </div>
                    )}
                    {properties.triggerType && (
                      <div className="resource-props">
                        <span className="resource-prop">
                          Trigger Type: {properties.triggerType}
                        </span>
                      </div>
                    )}
                    {properties.recordTriggerType && (
                      <div className="resource-props">
                        <span className="resource-prop">
                          Record Trigger: {properties.recordTriggerType}
                        </span>
                      </div>
                    )}
                    {properties.triggerObject && (
                      <div className="resource-props">
                        <span className="resource-prop">
                          Trigger Object: {properties.triggerObject}
                        </span>
                      </div>
                    )}
                    {properties.runInMode && (
                      <div className="resource-props">
                        <span className="resource-prop">Run In Mode: {properties.runInMode}</span>
                      </div>
                    )}
                    {properties.interviewLabel && (
                      <div className="resource-props">
                        <span className="resource-prop">
                          Interview Label: {properties.interviewLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Variables */}
          {resources.variables && resources.variables.length > 0 && (
            <div className="resource-section">
              <button className="section-header" onClick={() => toggleSection('variables')}>
                <span className="section-arrow">
                  {expandedSections.has('variables') ? '▼' : '▶'}
                </span>
                <span className="section-title">Variables ({resources.variables.length})</span>
              </button>
              {expandedSections.has('variables') && (
                <div className="section-content">
                  {resources.variables.map((variable, index) => (
                    <div key={index} className="resource-item">
                      <div className="resource-name">{variable.name}</div>
                      <div className="resource-props">
                        <span className="resource-prop">Type: {variable.dataType}</span>
                        {variable.isCollection && (
                          <span className="resource-badge">Collection</span>
                        )}
                        {variable.isInput && <span className="resource-badge input">Input</span>}
                        {variable.isOutput && <span className="resource-badge output">Output</span>}
                        {variable.objectType && (
                          <span className="resource-prop">Object: {variable.objectType}</span>
                        )}
                        {variable.value && (
                          <div className="resource-value">
                            Default: {getValueString(variable.value)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Formulas */}
          {resources.formulas && resources.formulas.length > 0 && (
            <div className="resource-section">
              <button className="section-header" onClick={() => toggleSection('formulas')}>
                <span className="section-arrow">
                  {expandedSections.has('formulas') ? '▼' : '▶'}
                </span>
                <span className="section-title">Formulas ({resources.formulas.length})</span>
              </button>
              {expandedSections.has('formulas') && (
                <div className="section-content">
                  {resources.formulas.map((formula, index) => (
                    <div key={index} className="resource-item">
                      <div className="resource-name">{formula.name}</div>
                      <div className="resource-props">
                        <span className="resource-prop">Type: {formula.dataType}</span>
                        {formula.scale !== undefined && (
                          <span className="resource-prop">Scale: {formula.scale}</span>
                        )}
                        <div className="resource-formula">{formula.expression}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Constants */}
          {resources.constants && resources.constants.length > 0 && (
            <div className="resource-section">
              <button className="section-header" onClick={() => toggleSection('constants')}>
                <span className="section-arrow">
                  {expandedSections.has('constants') ? '▼' : '▶'}
                </span>
                <span className="section-title">Constants ({resources.constants.length})</span>
              </button>
              {expandedSections.has('constants') && (
                <div className="section-content">
                  {resources.constants.map((constant, index) => (
                    <div key={index} className="resource-item">
                      <div className="resource-name">{constant.name}</div>
                      <div className="resource-props">
                        <span className="resource-prop">Type: {constant.dataType}</span>
                        <div className="resource-value">
                          Value: {getValueString(constant.value)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Text Templates */}
          {resources.textTemplates && resources.textTemplates.length > 0 && (
            <div className="resource-section">
              <button className="section-header" onClick={() => toggleSection('textTemplates')}>
                <span className="section-arrow">
                  {expandedSections.has('textTemplates') ? '▼' : '▶'}
                </span>
                <span className="section-title">
                  Text Templates ({resources.textTemplates.length})
                </span>
              </button>
              {expandedSections.has('textTemplates') && (
                <div className="section-content">
                  {resources.textTemplates.map((template, index) => (
                    <div key={index} className="resource-item">
                      <div className="resource-name">{template.name}</div>
                      <div className="resource-props">
                        {template.isViewedAsPlainText && (
                          <span className="resource-badge">Plain Text</span>
                        )}
                        <div className="resource-text">{template.text}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Choices */}
          {resources.choices && resources.choices.length > 0 && (
            <div className="resource-section">
              <button className="section-header" onClick={() => toggleSection('choices')}>
                <span className="section-arrow">{expandedSections.has('choices') ? '▼' : '▶'}</span>
                <span className="section-title">Choices ({resources.choices.length})</span>
              </button>
              {expandedSections.has('choices') && (
                <div className="section-content">
                  {resources.choices.map((choice, index) => (
                    <div key={index} className="resource-item">
                      <div className="resource-name">{choice.name}</div>
                      <div className="resource-props">
                        <span className="resource-prop">Type: {choice.dataType}</span>
                        <div className="resource-value">Label: {choice.choiceText}</div>
                        {choice.value && (
                          <div className="resource-value">
                            Value: {getValueString(choice.value)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dynamic Choice Sets */}
          {resources.dynamicChoiceSets && resources.dynamicChoiceSets.length > 0 && (
            <div className="resource-section">
              <button className="section-header" onClick={() => toggleSection('dynamicChoiceSets')}>
                <span className="section-arrow">
                  {expandedSections.has('dynamicChoiceSets') ? '▼' : '▶'}
                </span>
                <span className="section-title">
                  Dynamic Choice Sets ({resources.dynamicChoiceSets.length})
                </span>
              </button>
              {expandedSections.has('dynamicChoiceSets') && (
                <div className="section-content">
                  {resources.dynamicChoiceSets.map((choiceSet, index) => (
                    <div key={index} className="resource-item">
                      <div className="resource-name">{choiceSet.name}</div>
                      <div className="resource-props">
                        <span className="resource-prop">Type: {choiceSet.dataType}</span>
                        {choiceSet.object && (
                          <span className="resource-prop">Object: {choiceSet.object}</span>
                        )}
                        {choiceSet.picklistObject && (
                          <span className="resource-prop">
                            Picklist Object: {choiceSet.picklistObject}
                          </span>
                        )}
                        {choiceSet.picklistField && (
                          <span className="resource-prop">
                            Picklist Field: {choiceSet.picklistField}
                          </span>
                        )}
                        {choiceSet.displayField && (
                          <span className="resource-prop">Display: {choiceSet.displayField}</span>
                        )}
                        {choiceSet.sortField && (
                          <span className="resource-prop">
                            Sort: {choiceSet.sortField} ({choiceSet.sortOrder || 'Asc'})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Stages (Path flows) */}
          {resources.stages && resources.stages.length > 0 && (
            <div className="resource-section">
              <button className="section-header" onClick={() => toggleSection('stages')}>
                <span className="section-arrow">{expandedSections.has('stages') ? '▼' : '▶'}</span>
                <span className="section-title">Stages ({resources.stages.length})</span>
              </button>
              {expandedSections.has('stages') && (
                <div className="section-content">
                  {resources.stages.map((stage, index) => (
                    <div key={index} className="resource-item">
                      <div className="resource-name">{stage.label}</div>
                      <div className="resource-props">
                        <span className="resource-prop">Order: {stage.stageOrder}</span>
                        <span
                          className={`resource-badge ${stage.isActive ? 'active' : 'inactive'}`}
                        >
                          {stage.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
