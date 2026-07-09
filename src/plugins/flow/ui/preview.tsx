/**
 * Standalone browser preview for the Flow visualization (NOT shipped).
 * Renders a mock FlowModelView so layout/centering and the 264 group container
 * states can be eyeballed without the VS Code host. Run with:
 *   UI_DIR=src/plugins/flow/ui npx vite --config vite.dev.config.ts
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { FlowVisualization } from './components/FlowVisualization/FlowVisualization';
import type { FlowModelView } from '../types/FlowData';

// Mirrors the attached screenshot: a screen flow with a Decision that forks into
// two branches (Update Existing / Create New), each ending in its own End.
const model: FlowModelView = {
  flowName: 'Contact_Upsert',
  label: 'Screen Flow',
  processType: 'Flow',
  status: 'Active',
  canvasMode: 'AUTO_LAYOUT_CANVAS',
  hasDesignerCoordinates: false,
  variables: [],
  formulas: [],
  constants: [],
  nodes: [
    { id: 'start', kind: 'start', label: 'Screen Flow', typeLabel: 'Start' },
    { id: 'contactInfo', kind: 'screen', label: 'Contact Info', typeLabel: 'Screen' },
    { id: 'findMatch', kind: 'recordLookup', label: 'Find a Match', typeLabel: 'Get Records' },
    { id: 'decision', kind: 'decision', label: 'Update or Create?', typeLabel: 'Decision' },
    { id: 'setContactId', kind: 'assignment', label: 'Set Contact ID', typeLabel: 'Assignment' },
    { id: 'updateContact', kind: 'recordUpdate', label: 'Update Contact', typeLabel: 'Update Records' },
    { id: 'createContact', kind: 'recordCreate', label: 'Create Contact', typeLabel: 'Create Records' },
    { id: 'endA', kind: 'end', label: 'End', typeLabel: 'End' },
    { id: 'endB', kind: 'end', label: 'End', typeLabel: 'End' },
  ],
  edges: [
    { from: 'start', to: 'contactInfo' },
    { from: 'contactInfo', to: 'findMatch' },
    { from: 'findMatch', to: 'decision' },
    { from: 'decision', to: 'setContactId', label: 'Update Existing' },
    { from: 'decision', to: 'createContact', label: 'Create New' },
    { from: 'setContactId', to: 'updateContact' },
    { from: 'updateContact', to: 'endA' },
    { from: 'createContact', to: 'endB' },
  ],
};

const el = document.getElementById('root')!;
el.style.height = '100vh';
createRoot(el).render(
  <FlowVisualization model={model} fileName="Contact_Upsert.flow-meta.xml" pluginName="Salesforce Flow" />
);
