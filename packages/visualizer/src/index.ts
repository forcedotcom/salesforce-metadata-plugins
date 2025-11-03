/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

// Import visualizers for use in getAllVisualizers function
import { FlexipageVisualizer } from '../../../src/plugins/flexipage/visualizer/FlexipageVisualizer';
import { FlowVisualizer } from '../../../src/plugins/flow/visualizer/FlowVisualizer';
import { ObjectVisualizer } from '../../../src/plugins/object/visualizer/ObjectVisualizer';
import { PermissionSetVisualizer } from '../../../src/plugins/permissionset/visualizer/PermissionSetVisualizer';
// LwcComponentVisualizer is kept in src/plugins/lwc but not exported/enabled in visualizer package
import { ReactComponentVisualizer } from '../../../src/plugins/react';

// Export all visualizers
export { FlexipageVisualizer } from '../../../src/plugins/flexipage/visualizer/FlexipageVisualizer';
export { FlowVisualizer } from '../../../src/plugins/flow/visualizer/FlowVisualizer';
export { ObjectVisualizer } from '../../../src/plugins/object/visualizer/ObjectVisualizer';
export { PermissionSetVisualizer } from '../../../src/plugins/permissionset/visualizer/PermissionSetVisualizer';
// export { LwcComponentVisualizer } from '../../../src/plugins/lwc'; // Disabled - kept in codebase but not enabled
export { ReactComponentVisualizer } from '../../../src/plugins/react';

// Export parsers
export { FlexipageParser } from '../../../src/plugins/flexipage/visualizer/FlexipageParser';
export { FlowParser } from '../../../src/plugins/flow/visualizer/FlowParser';
export { ObjectParser } from '../../../src/plugins/object/visualizer/ObjectParser';
export { PermissionSetParser } from '../../../src/plugins/permissionset/visualizer/PermissionSetParser';

// Export renderers
export { FlexipageRenderer } from '../../../src/plugins/flexipage/visualizer/FlexipageRenderer';
export { FlowRenderer } from '../../../src/plugins/flow/visualizer/FlowRenderer';
export { ObjectRenderer } from '../../../src/plugins/object/visualizer/ObjectRenderer';
export { PermissionSetRenderer } from '../../../src/plugins/permissionset/visualizer/PermissionSetRenderer';

// Export types
export type { FlexipageMetadata } from '../../../src/plugins/flexipage/visualizer/types/FlexipageMetadata';
export type { FlowMetadata } from '../../../src/plugins/flow/visualizer/types/FlowMetadata';
export type { SalesforceObject } from '../../../src/plugins/object/visualizer/types/SalesforceObject';
export type { PermissionSetMetadata } from '../../../src/plugins/permissionset/visualizer/types/PermissionSetMetadata';
// export type { LwcComponent } from '../../../src/plugins/lwc'; // Disabled - kept in codebase but not enabled
export type { ReactComponent } from '../../../src/plugins/react';

// Convenience function to get all visualizers
export function getAllVisualizers() {
  return [
    new FlexipageVisualizer(),
    new FlowVisualizer(),
    new ObjectVisualizer(),
    new PermissionSetVisualizer(),
    // new LwcComponentVisualizer(), // Disabled - LWC code kept in src/plugins/lwc but not enabled
    new ReactComponentVisualizer(),
  ];
}
