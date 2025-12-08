# @salesforce/metadata-plugins

> 🚀 Salesforce metadata visualization plugins library for different Salesforce metadata types.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![VS Code](https://img.shields.io/badge/VS%20Code-1.86+-blue)](https://code.visualstudio.com/)
[![Node](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org/)

This package provides visualization plugins that parse and render metadata for VS Code visualization (used with `@salesforce/metadata-core-sdk`).

## Overview

This library contains metadata visualization plugins that teams develop and maintain independently. Each plugin provides:

- **Visualizer** - Parsing and rendering logic for visual representation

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

### Using Visualizers (VS Code Extension)

```typescript
import { getAllVisualizers } from '@salesforce/metadata-plugins';

// Get all available visualizer instances
const visualizers = getAllVisualizers();

// Register them with the framework
for (const visualizer of visualizers) {
  await pluginManager.register(visualizer);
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
await pluginManager.register(objectViz);
```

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
│   ├── index.ts                    # Main package entry point
│   └── plugins/                    # Plugin implementations
│       ├── flexipage/
│       │   ├── FlexipageVisualizer.ts
│       │   ├── FlexipageParser.ts
│       │   ├── FlexipageRenderer.ts
│       │   ├── types/
│       │   ├── assets/
│       │   ├── webview/
│       │   └── __tests__/
│       ├── flow/
│       │   ├── FlowVisualizer.ts
│       │   ├── FlowParser.ts
│       │   ├── FlowRenderer.ts
│       │   └── ...
│       ├── object/
│       │   ├── ObjectVisualizer.ts
│       │   ├── ObjectParser.ts
│       │   ├── ObjectRenderer.ts
│       │   └── ...
│       └── permissionset/
│           ├── PermissionSetVisualizer.ts
│           ├── PermissionSetParser.ts
│           ├── PermissionSetRenderer.ts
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

1. Create a new team folder in `src/plugins/<type>/`
2. Implement **Visualizer** capabilities directly in the team folder:
   - `<Type>Visualizer.ts` - Main visualizer class
   - `<Type>Parser.ts` - Parser implementation
   - `<Type>Renderer.ts` - Renderer implementation
   - `types/<Type>Metadata.ts` - Type definitions
   - `__tests__/` - Unit tests
   - `webview/` - Webview assets (optional)
   - `assets/` - Static assets (optional)
3. Export in `src/index.ts`:
   ```typescript
   import { NewTypeVisualizer } from './plugins/newtype/NewTypeVisualizer';
   export { NewTypeVisualizer } from './plugins/newtype/NewTypeVisualizer';
   export function getAllVisualizers(): IVisualizationPlugin[] {
     return [
       // ... existing visualizers
       new NewTypeVisualizer(),
     ];
   }
   ```
4. Update README with new metadata type

## Contributing

Each team maintains their own plugin folder containing visualization implementations.

### Architecture Benefits

- **Standard Structure**: Single-package Node.js structure for simplicity
- **Shared Source**: All plugins in `src/plugins/` directory
- **Team Ownership**: Each team owns all aspects of their metadata type

---

## 📄 License

This project is licensed under the **BSD 3-Clause License**.

See the [LICENSE.txt](./LICENSE.txt) file for full license text.

Copyright (c) 2025, Salesforce, Inc. All rights reserved.
