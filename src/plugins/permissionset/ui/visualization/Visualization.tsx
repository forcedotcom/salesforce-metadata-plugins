/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { PermissionSetMetadata } from '../../types/PermissionSetMetadata';
import './Visualization.css';

interface VisualizationProps {
  data: PermissionSetMetadata;
  context: {
    filePath: string;
    fileName: string;
    theme?: 'light' | 'dark';
  };
}

export default function Visualization({ data, context }: VisualizationProps) {
  // Safety checks - ensure data exists and arrays are defined
  if (!data) {
    return (
      <div className="permissionset-app theme-light">
        <div className="error-message">
          <h2>Error: No data provided</h2>
          <p>Permission set data is missing or invalid.</p>
        </div>
      </div>
    );
  }

  const theme = context?.theme || 'light';

  // Ensure arrays exist, default to empty arrays
  const objectPermissions = data.objectPermissions || [];
  const fieldPermissions = data.fieldPermissions || [];
  const flowAccesses = data.flowAccesses || [];
  const userPermissions = data.userPermissions || [];

  // Calculate totals
  const totalPermissions =
    objectPermissions.length +
    fieldPermissions.length +
    flowAccesses.length +
    userPermissions.length;

  // Group field permissions by object
  const fieldGroups = groupFieldPermissions(fieldPermissions);

  return (
    <div className="permissionset-app">
      <header className="permissionset-app-header">
        <div className="header-top">
          <h1>
            <span className="header-icon">🔐</span>
            {data.label || data.name}
          </h1>
        </div>
        <div className="header-label">{data.name}</div>
        {data.description && (
          <div className="header-description-wrapper">
            <div className="header-description">{data.description}</div>
          </div>
        )}
        <div className="summary">
          {data.license && (
            <div className="summary-item">
              <span className="summary-label">License:</span>
              <span className="summary-value">{data.license}</span>
            </div>
          )}
          <div className="summary-item">
            <span className="summary-label">Total Permissions:</span>
            <span className="summary-value">{totalPermissions}</span>
          </div>
        </div>
      </header>

      <main className="permissionset-app-content">
        {/* Flow Accesses Section */}
        {(data.hasFlowPermissions || flowAccesses.length > 0) && (
          <section className="permission-section flow-section">
            <h2 className="section-title">
              <span className="section-icon">⚡</span>
              Flow Accesses
              <span className="count-badge">{flowAccesses.length}</span>
            </h2>
            <div className="permissions-container">
              {flowAccesses.map((flow, index) => (
                <div key={index} className="permission-card flow-access">
                  <div className="card-body">
                    <div className="flow-info">
                      <span className="flow-icon">⚡</span>
                      <span className="flow-name">{flow.flow}</span>
                      <span className={`access-badge ${flow.enabled ? 'badge-enabled' : 'badge-disabled'}`}>
                        Enabled
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Object Permissions Section */}
        {(data.hasObjectPermissions || objectPermissions.length > 0) ? (
          <section className="permission-section object-section">
            <h2 className="section-title">
              <span className="section-icon">🗂️</span>
              Object Permissions
              <span className="count-badge">{objectPermissions.length}</span>
            </h2>
            <div className="permissions-container">
              {objectPermissions.map((perm, index) => (
                <div key={index} className="permission-card object-permission">
                  <div className="card-header">
                    <h3 className="object-name">{perm.object}</h3>
                  </div>
                  <div className="card-body">
                    <div className="permission-grid">
                      <div className="permission-item">
                        {perm.allowRead ? (
                          <span className="icon-check">✓</span>
                        ) : (
                          <span className="icon-cross">✗</span>
                        )}
                        <span className="permission-label">Read</span>
                      </div>
                      <div className="permission-item">
                        {perm.allowCreate ? (
                          <span className="icon-check">✓</span>
                        ) : (
                          <span className="icon-cross">✗</span>
                        )}
                        <span className="permission-label">Create</span>
                      </div>
                      <div className="permission-item">
                        {perm.allowEdit ? (
                          <span className="icon-check">✓</span>
                        ) : (
                          <span className="icon-cross">✗</span>
                        )}
                        <span className="permission-label">Edit</span>
                      </div>
                      <div className="permission-item">
                        {perm.allowDelete ? (
                          <span className="icon-check">✓</span>
                        ) : (
                          <span className="icon-cross">✗</span>
                        )}
                        <span className="permission-label">Delete</span>
                      </div>
                      <div className="permission-item">
                        {perm.viewAllRecords ? (
                          <span className="icon-check">✓</span>
                        ) : (
                          <span className="icon-cross">✗</span>
                        )}
                        <span className="permission-label">View All</span>
                      </div>
                      <div className="permission-item">
                        {perm.modifyAllRecords ? (
                          <span className="icon-check">✓</span>
                        ) : (
                          <span className="icon-cross">✗</span>
                        )}
                        <span className="permission-label">Modify All</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="permission-section object-section">
            <h2 className="section-title">
              <span className="section-icon">🗂️</span>
              Object Permissions
              <span className="count-badge">0</span>
            </h2>
            <div className="empty-section">No object permissions defined</div>
          </section>
        )}

        {/* Field Permissions Section */}
        {(data.hasFieldPermissions || fieldPermissions.length > 0) ? (
          <section className="permission-section field-section">
            <h2 className="section-title">
              <span className="section-icon">📋</span>
              Field Permissions
              <span className="count-badge">{fieldPermissions.length}</span>
            </h2>
            <div className="permissions-container">
              {fieldGroups.map((group, groupIndex) => (
                <div key={groupIndex} className="permission-card field-permission">
                  <div className="card-header">
                    <h3 className="object-name">{group.objectName}</h3>
                    <span className="field-count">{group.fields.length} fields</span>
                  </div>
                  <div className="card-body">
                    <div className="field-permissions-list">
                      {group.fields.map((field, fieldIndex) => (
                        <div key={fieldIndex} className="field-permission-row">
                          <div className="field-name-col">
                            <span className="field-name">{field.fieldName || field.field}</span>
                          </div>
                          <div className="field-access-col">
                            <span className={`access-badge ${field.readable ? 'badge-enabled' : 'badge-disabled'}`}>
                              Read
                            </span>
                            <span className={`access-badge ${field.editable ? 'badge-enabled' : 'badge-disabled'}`}>
                              Edit
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="permission-section field-section">
            <h2 className="section-title">
              <span className="section-icon">📋</span>
              Field Permissions
              <span className="count-badge">0</span>
            </h2>
            <div className="empty-section">No field permissions defined</div>
          </section>
        )}

        {/* User Permissions Section */}
        {(data.hasUserPermissions || userPermissions.length > 0) && (
          <section className="permission-section user-section">
            <h2 className="section-title">
              <span className="section-icon">👤</span>
              User Permissions
              <span className="count-badge">{userPermissions.length}</span>
            </h2>
            <div className="permissions-container">
              {userPermissions.map((userPerm, index) => (
                <div key={index} className="permission-card user-permission">
                  <div className="card-body">
                    <div className="user-perm-info">
                      <span className="user-perm-icon">👤</span>
                      <span className="user-perm-name">{userPerm.name}</span>
                      <span className={`access-badge ${userPerm.enabled ? 'badge-enabled' : 'badge-disabled'}`}>
                        Enabled
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

// Helper function to group field permissions by object
function groupFieldPermissions(
  fields: PermissionSetMetadata['fieldPermissions']
): Array<{ objectName: string; fields: PermissionSetMetadata['fieldPermissions'] }> {
  const grouped = new Map<string, PermissionSetMetadata['fieldPermissions']>();
  fields.forEach((field) => {
    const objectName = field.objectName || field.field.split('.')[0] || 'Unknown';
    if (!grouped.has(objectName)) {
      grouped.set(objectName, []);
    }
    grouped.get(objectName)!.push(field);
  });

  return Array.from(grouped.entries()).map(([objectName, groupFields]) => ({
    objectName,
    fields: groupFields,
  }));
}
