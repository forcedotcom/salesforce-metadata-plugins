# @salesforce/metadata-plugins

> 🚀 Salesforce metadata visualization plugins library for different Salesforce metadata types.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![VS Code](https://img.shields.io/badge/VS%20Code-1.86+-blue)](https://code.visualstudio.com/)
[![Node](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org/)

This package provides visualization plugins that parse and render metadata for VS Code visualization (used with `@salesforce/metadata-core-sdk`).

## Overview

This library contains metadata visualization plugins that teams develop and maintain independently. Each plugin provides:

- **Parser** - Extracts structured data from XML metadata files
- **Visualizer** - Generates HTML visualizations (React-based)

## Supported Metadata Types

| Metadata Type   | File Pattern              | Visualizer                  | Owner Team         |
| --------------- | ------------------------- | --------------------------- | ------------------ |
| Custom Objects  | `.object-meta.xml`        | **ObjectVisualizer**        | Object Team        |
| Flows           | `.flow-meta.xml`          | **FlowVisualizer**          | Flow Team          |
| FlexiPages      | `.flexipage-meta.xml`     | **FlexipageVisualizer**     | FlexiPage Team     |
| Permission Sets | `.permissionset-meta.xml` | **PermissionSetVisualizer** | PermissionSet Team |

## Installation

```bash
npm install @salesforce/metadata-plugins
```

## Usage

### Using Visualizers (Framework Integration)

```typescript
import { getAllVisualizers } from '@salesforce/metadata-plugins';
import { PluginManager } from '@salesforce/metadata-visualizer-core';

// Framework automatically loads plugins
const pluginManager = new PluginManager(context);
await pluginManager.loadPlugins(); // Loads all plugins from getAllVisualizers()

// Or manually get plugins
const visualizers = getAllVisualizers();
for (const visualizer of visualizers) {
  // Use visualizer...
}
```

### Using Individual Visualizers

```typescript
import {
  ObjectVisualizer,
  FlowVisualizer,
  FlexipageVisualizer,
  PermissionSetVisualizer,
} from '@salesforce/metadata-plugins';

// Use specific visualizers
const objectViz = new ObjectVisualizer();
const metadata = objectViz.getMetadataPluginInfo();
console.log(metadata.id); // 'object'
console.log(metadata.name); // 'Salesforce Object Visualizer'
```

## Plugin Structure

Each plugin implements the `IVisualizationPlugin` interface:

```typescript
import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
} from '@salesforce/metadata-core-sdk';

export class MyVisualizer implements IVisualizationPlugin<MyData> {
  // 1. Define metadata (cached for efficiency)
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'myplugin', // Must match folder name!
    name: 'My Visualizer',
    description: 'Visualizes my metadata type',
    author: 'My Team',
    filePatterns: ['.my-meta.xml'],
  };

  // 2. Required: Parser instance
  readonly parser: IMetadataParser<MyData>;

  constructor() {
    this.parser = new MyParser();
  }

  // 3. Required: Return metadata (return cached instance)
  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  // 4. Required: Check if plugin can handle file
  canHandle(filePath: string): boolean {
    return filePath.endsWith('.my-meta.xml');
  }

  // 5. Required: Initialize with platform context
  async initialize(context: IPlatformContext): Promise<void> {
    // Setup logger, file system, etc.
  }

  // 6. Optional: Cleanup
  dispose?(): void {
    // Cleanup resources
  }
}
```

### Important: Metadata ID Must Match Folder Name

The `metadata.id` field **must** match the plugin's folder name:

- Plugin in `src/plugins/object/` → `id: 'object'`
- Plugin in `src/plugins/flow/` → `id: 'flow'`
- Plugin in `src/plugins/myplugin/` → `id: 'myplugin'`

This ensures the framework can locate React build artifacts correctly.

## Development

### ⚠️ Important: Build Order

This package depends on `@salesforce/metadata-core-sdk` which must be built first:

1. **SDK (core-sdk)** - Build this first
2. **Plugins** - Build after SDK is ready
3. **Framework** - Build after SDK (in visualizer repo)
4. **Extension** - Build after Framework (in visualizer repo)

### Setup

```bash
# 1. First, build the SDK (required dependency)
cd ../salesforce-metadata-visualizer
npm run build:core-sdk

# 2. Install plugins dependencies
cd ../salesforce-metadata-plugins
npm install

# 3. Build the package
npm run build

# Watch mode for development
npm run watch
```

### Testing Locally

**Important:** Build in the correct order:

```bash
# 1. First build the SDK (required dependency)
cd ../salesforce-metadata-visualizer
npm run build:core-sdk

# 2. Then build plugins (depends on SDK)
cd ../salesforce-metadata-plugins
npm install
npm run build

# 3. Build framework (depends on SDK)
cd ../salesforce-metadata-visualizer
npm run build:framework

# 4. Build extension (depends on Framework and Plugins)
npm run build:visualizer
```

The plugins package uses a file reference to the SDK in `package.json`:

```json
"@salesforce/metadata-core-sdk": "file:../salesforce-metadata-visualizer/packages/core-sdk"
```

### Project Structure

```
salesforce-metadata-plugins/
├── src/
│   ├── index.ts                    # Main package entry point (exports getAllVisualizers)
│   └── plugins/                    # Plugin implementations
│       ├── flexipage/
│       │   ├── FlexipageVisualizer.ts
│       │   ├── FlexipageParser.ts
│       │   ├── types/
│       │   ├── ui/                 # React UI (optional)
│       │   └── __tests__/
│       ├── flow/
│       │   ├── FlowVisualizer.ts
│       │   ├── FlowParser.ts
│       │   ├── ui/                 # React UI
│       │   └── ...
│       ├── object/
│       │   ├── ObjectVisualizer.ts
│       │   ├── ObjectParser.ts
│       │   ├── ui/                 # React UI
│       │   └── ...
│       └── permissionset/
│           ├── PermissionSetVisualizer.ts
│           ├── PermissionSetParser.ts
│           ├── ui/                 # React UI
│           └── ...
├── dist/                           # Build output
│   ├── index.js
│   ├── index.d.ts
│   └── plugins/
├── package.json
├── tsconfig.json
└── README.md
```

## Team Ownership

Each metadata plugin is owned by a specific team.

### Adding a New Plugin

1. **Create plugin folder**: `src/plugins/<type>/`
   - Folder name becomes the plugin `id` (e.g., `myplugin` → `id: 'myplugin'`)

2. **Implement plugin**:

   ```typescript
   // src/plugins/myplugin/MyPluginVisualizer.ts
   export class MyPluginVisualizer implements IVisualizationPlugin<MyData> {
     private readonly pluginMetadata: MetadataPluginInfo = {
       id: 'myplugin', // Must match folder name!
       name: 'My Plugin Visualizer',
       description: 'Visualizes my metadata',
       author: 'My Team',
       filePatterns: ['.my-meta.xml'],
     };

     readonly parser: IMetadataParser<MyData>;

     constructor() {
       this.parser = new MyPluginParser();
     }

     getMetadataPluginInfo(): MetadataPluginInfo {
       return this.pluginMetadata;
     }

     canHandle(filePath: string): boolean {
       return filePath.endsWith('.my-meta.xml');
     }

     async initialize(context: IPlatformContext): Promise<void> {
       // Initialize
     }
   }
   ```

3. **Export in `src/index.ts`**:

   ```typescript
   import { MyPluginVisualizer } from './plugins/myplugin/MyPluginVisualizer';

   export { MyPluginVisualizer } from './plugins/myplugin/MyPluginVisualizer';

   export function getAllVisualizers(): IVisualizationPlugin[] {
     return [
       // ... existing visualizers
       new MyPluginVisualizer(),
     ];
   }
   ```

4. **Update README** with new metadata type

### React UI (Optional)

Plugins can include React-based UIs:

1. Create React app in `src/plugins/<type>/ui/`
2. Build with Vite (configured in `vite.config.ts`)
3. Framework auto-detects React builds in `dist/plugins/<id>/ui/`
4. Use `HtmlVizGenerator` from SDK to inject plugin data

#### Platform Styles Integration

Platform styles are automatically injected during build:

- **Automatic injection**: Build system adds platform CSS link tags to plugin HTML
- **Theme integration**: React UIs adapt to VS Code Light, Dark, and High Contrast themes
- **Design tokens**: Use design system tokens for consistent styling

```typescript
import { colorTokens, spacingTokens } from '@salesforce/metadata-core-sdk/design-system';

const MyComponent = () => (
  <div style={{
    backgroundColor: 'var(--mv-bg-surface)',
    padding: 'var(--mv-spacing-md)',
    color: 'var(--mv-text-primary)'
  }}>
    Content
  </div>
);
```

## Contributing

Each team maintains their own plugin folder containing visualization implementations.

### Architecture Benefits

- **Standard Structure**: Single-package Node.js structure for simplicity
- **Shared Source**: All plugins in `src/plugins/` directory
- **Team Ownership**: Each team owns all aspects of their metadata type
- **Type Safety**: Full TypeScript support with contract enforcement
- **Metadata Validation**: Framework validates plugin metadata at load time

### Plugin Contract Requirements

- ✅ Implement `IVisualizationPlugin` interface
- ✅ Provide `getMetadataPluginInfo()` hook (mandatory)
- ✅ `metadata.id` must match folder name
- ✅ Provide `parser` property (required)
- ✅ Implement `canHandle()` method (required)
- ✅ Implement `initialize()` method (required)
- ✅ Build React UI in `ui/` directory (framework auto-detects and handles rendering)

---

## 📄 License

This project is licensed under the **BSD 3-Clause License**.

See the [LICENSE.txt](./LICENSE.txt) file for full license text.

Copyright (c) 2025, Salesforce, Inc. All rights reserved.
