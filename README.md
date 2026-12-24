# @salesforce/metadata-plugins

Visualization plugin implementations for Salesforce metadata types, used with [`@salesforce/metadata-core-sdk`](https://www.npmjs.com/package/@salesforce/metadata-core-sdk).

## Overview

This package provides metadata visualization plugins that parse Salesforce XML metadata files and render interactive visualizations. Each plugin provides:

- **Parser** — Extracts structured data from XML metadata files
- **Visualizer** — Generates interactive React-based visualizations

## Supported Metadata Types

| Metadata Type   | File Pattern                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Plugin ID        | Description                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| FlexiPages      | `.flexipage-meta.xml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `flexipage`      | Lightning Page layout visualization                                                                                                 |
| Data Model      | `.object-meta.xml`, `.field-meta.xml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `schema`         | Interactive ERD visualization of objects, fields, and relationships                                                                 |
| Agent Script    | `.agent`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `agent`          | Agent script visualization                                                                                                          |
| Flow            | `.flow-meta.xml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `flow`           | Interactive Flow diagram with decisions, loops, and fault paths                                                                     |
| Permission Set  | `.permissionset-meta.xml`, `.permissionset`                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `permissionset`  | Permission set overview — object, field, tab, record-type, and named-access grants                                                  |
| Validation Rule | `.validationRule-meta.xml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `validationrule` | Standalone rule overview, configured error and placement, and highlighted formula text                                              |
| Key-Value Table | `.md`, `.labels`, `.listView`, `.globalValueSetTranslation`, `.tab`, `.fieldSet`, `.profile`, `.workflowAlert`, `.customPermission`, `.globalValueSet`, `.standardValueSetTranslation`, `.reportFolder`, `.standardValueSet`, `.documentFolder`, `.emailFolder`, `.businessProcess`, `.fieldSrcTrgtRelationship`, `.webLink`, `.workflowFieldUpdate`, `.remoteSite`, `.compactLayout`, `.featureParameterInteger`, `.role`, `.group`, `.featureParameterBoolean`, `.sharingReason` (each followed by `-meta.xml`) | `keyvaluetable`  | Overview, setting/value table and list tables for flat metadata such as custom metadata, labels, list views, value sets and folders |

## Installation

```bash
npm install @salesforce/metadata-plugins
```

**Peer dependency:** `@salesforce/metadata-core-sdk@^1.0.0` must be installed.

## Usage

### Loading All Plugins

```typescript
import { getAllVisualizers } from '@salesforce/metadata-plugins';

const plugins = getAllVisualizers();
```

### Filtering Plugins via Configuration

Plugins can be disabled at runtime using `PluginConfig`:

```typescript
import { getAllVisualizers } from '@salesforce/metadata-plugins';
import type { PluginConfig } from '@salesforce/metadata-core-sdk';

const config: PluginConfig = {
  pluginSettings: {
    flexipage: false, // Disable flexipage plugin
  },
};

const plugins = getAllVisualizers(config);
```

### Using Individual Plugins

```typescript
import {
  FlexipageVisualizer,
  SchemaVisualizer,
  AgentVisualizer,
  FlowVisualizer,
  PermissionSetVisualizer,
  KeyValueTableVisualizer,
} from '@salesforce/metadata-plugins';

const flexipageViz = new FlexipageVisualizer();
const schemaViz = new SchemaVisualizer();
const agentViz = new AgentVisualizer();
const flowViz = new FlowVisualizer();
const permissionSetViz = new PermissionSetVisualizer();
const keyValueTableViz = new KeyValueTableVisualizer();

// Check plugin metadata
const info = schemaViz.getMetadataPluginInfo();
console.log(info.id); // 'schema'
console.log(info.filePatterns); // ['.object-meta.xml', '.field-meta.xml']
```

## API

### Entry Point

- **`getAllVisualizers(config?)`** — Returns all plugin instances, optionally filtered by `PluginConfig.pluginSettings`

### Plugins

- **`FlexipageVisualizer`** — Implements `IVisualizationPlugin<FlexipageMetadata>` for Lightning Page metadata
- **`SchemaVisualizer`** — Implements `IVisualizationPlugin<SchemaERDData>` for Custom Object and Field metadata
- **`AgentVisualizer`** — Implements `IVisualizationPlugin<AgentScriptData>` for Agent script metadata
- **`FlowVisualizer`** — Implements `IVisualizationPlugin<FlowModel>` for Flow metadata
- **`PermissionSetVisualizer`** — Implements `IVisualizationPlugin<PermissionSetData>` for Permission Set metadata
- **`KeyValueTableVisualizer`** — Implements `IVisualizationPlugin<KeyValueTableData>` for 26 flat metadata types (custom metadata, labels, list views, value sets, folders, ...)

### Parsers

- **`FlexipageParser`** — Implements `IMetadataParser<FlexipageMetadata>`
- **`SchemaParser`** — Implements `IMetadataParser<SchemaERDData>`
- **`AgentParser`** — Implements `IMetadataParser<AgentScriptData>`
- **`FlowParser`** — Implements `IMetadataParser<FlowModel>`
- **`PermissionSetParser`** — Implements `IMetadataParser<PermissionSetData>`
- **`KeyValueTableParser`** — Implements `IMetadataParser<KeyValueTableData>`

### Types

- **`FlexipageMetadata`** — Parsed FlexiPage structure
- **`SchemaERDData`** — Parsed ERD data with objects, fields, and relationships
- **`AgentScriptData`** — Parsed Agent script structure
- **`FlowModel`** — Parsed Flow structure with nodes, connectors, and metadata
- **`PermissionSetData`** — Parsed Permission Set structure with object, field, tab, record-type, and named-access grants
- **`KeyValueTableData`** — Parsed flat metadata: scalar `entries`, repeated-child `lists`, and nested `trees`

## Package Exports

```typescript
// Plugins
import {
  FlexipageVisualizer,
  SchemaVisualizer,
  AgentVisualizer,
  FlowVisualizer,
  PermissionSetVisualizer,
  KeyValueTableVisualizer,
  ValidationRuleVisualizer,
  getAllVisualizers,
} from '@salesforce/metadata-plugins';

// Parsers
import {
  FlexipageParser,
  SchemaParser,
  AgentParser,
  FlowParser,
  PermissionSetParser,
  KeyValueTableParser,
  ValidationRuleParser,
} from '@salesforce/metadata-plugins';

// Types
import type {
  FlexipageMetadata,
  SchemaERDData,
  AgentScriptData,
  FlowModel,
  PermissionSetData,
  KeyValueTableData,
  ValidationRuleData,
} from '@salesforce/metadata-plugins';
```

## Creating a New Plugin

1. Create a folder under `src/plugins/<type>/`
2. Implement `IVisualizationPlugin` from `@salesforce/metadata-core-sdk`
3. The plugin `id` in `MetadataPluginInfo` **must** match the folder name
4. Add a React UI in `ui/` (optional — framework auto-detects builds)
5. Export the plugin in `src/index.ts` and add it to `getAllVisualizers()`

## License

BSD-3-Clause

## Support

For issues or questions, please file an issue at:
https://github.com/forcedotcom/salesforce-metadata-visualizer-support/issues
