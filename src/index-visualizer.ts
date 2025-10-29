/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

// Import visualizers for use in getAllVisualizers function
import { FlexipageVisualizer } from './plugins/flexipage/visualizer/FlexipageVisualizer';
import { FlowVisualizer } from './plugins/flow/visualizer/FlowVisualizer';
import { ObjectVisualizer } from './plugins/object/visualizer/ObjectVisualizer';
import { PermissionSetVisualizer } from './plugins/permissionset/visualizer/PermissionSetVisualizer';
import { LwcComponentVisualizer } from './plugins/lwc';
import { ReactComponentVisualizer } from './plugins/react';

// Export all visualizers
export { FlexipageVisualizer } from './plugins/flexipage/visualizer/FlexipageVisualizer';
export { FlowVisualizer } from './plugins/flow/visualizer/FlowVisualizer';
export { ObjectVisualizer } from './plugins/object/visualizer/ObjectVisualizer';
export { PermissionSetVisualizer } from './plugins/permissionset/visualizer/PermissionSetVisualizer';
export { LwcComponentVisualizer } from './plugins/lwc';
export { ReactComponentVisualizer } from './plugins/react';

// Export parsers
export { FlexipageParser } from './plugins/flexipage/visualizer/FlexipageParser';
export { FlowParser } from './plugins/flow/visualizer/FlowParser';
export { ObjectParser } from './plugins/object/visualizer/ObjectParser';
export { PermissionSetParser } from './plugins/permissionset/visualizer/PermissionSetParser';

// Export renderers
export { FlexipageRenderer } from './plugins/flexipage/visualizer/FlexipageRenderer';
export { FlowRenderer } from './plugins/flow/visualizer/FlowRenderer';
export { ObjectRenderer } from './plugins/object/visualizer/ObjectRenderer';
export { PermissionSetRenderer } from './plugins/permissionset/visualizer/PermissionSetRenderer';

// Export types
export type { FlexipageMetadata } from './plugins/flexipage/visualizer/types/FlexipageMetadata';
export type { FlowMetadata } from './plugins/flow/visualizer/types/FlowMetadata';
export type { SalesforceObject } from './plugins/object/visualizer/types/SalesforceObject';
export type { PermissionSetMetadata } from './plugins/permissionset/visualizer/types/PermissionSetMetadata';
export type { LwcComponent } from './plugins/lwc';
export type { ReactComponent } from './plugins/react';

// Convenience function to get all visualizers
export function getAllVisualizers() {
  return [
    new FlexipageVisualizer(),
    new FlowVisualizer(),
    new ObjectVisualizer(),
    new PermissionSetVisualizer(),
    new LwcComponentVisualizer(),
    new ReactComponentVisualizer(),
  ];
}
