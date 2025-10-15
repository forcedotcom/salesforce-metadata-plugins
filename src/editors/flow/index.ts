/**
 * sfdx-flow-editor
 * 
 * A custom metadata editor plugin for Salesforce Flow metadata files (.flow-meta.xml)
 * 
 * This plugin is automatically discovered by the salesforce-metadata-editors extension
 * when installed in an SFDX project.
 * 
 * Features:
 * - View flow structure and elements
 * - Edit flow metadata (label, description, API version, process type, status)
 * - Visualize flow elements, variables, and choices
 * - Browse flow elements by type
 * - Modern tabbed UI with overview statistics
 * - Automatic XML synchronization
 * 
 * Note: This editor focuses on metadata editing. For full flow design,
 * use the Salesforce Flow Builder in the Salesforce UI.
 */

// Export the plugin class
export { FlowEditorPlugin } from './plugin';

// Export the editor
export { FlowMetadataEditor } from './editor';

// Export types for consumers
export * from './types';

// Export utilities
export { FlowMetadataParser } from './parser';
export { FlowMetadataWriter } from './writer';

// Default export for easy importing
export { FlowEditorPlugin as default } from './plugin';

