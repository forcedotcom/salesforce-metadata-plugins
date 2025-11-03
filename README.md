# salesforce-metadata-plugins

> 🚀 Salesforce metadata plugins library providing both **visualization** and **AI expert capabilities** for different Salesforce metadata types.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![VS Code](https://img.shields.io/badge/VS%20Code-1.86+-blue)](https://code.visualstudio.com/)
[![Node](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org/)

This package contains two main types of plugins:

- **Visualizers** - Parse and render metadata for VS Code visualization (used with `@salesforce/salesforce-metadata-visualizer-core` framework)
- **Experts** - AI skills and knowledge base for metadata assistance (used with AI/MCP systems)

## Overview

This library contains metadata plugins that teams develop and maintain independently. Each plugin consists of:

- **Visualizer** - Parsing and rendering logic for visual representation
- **Expert** - AI tools, prompts, and knowledge for intelligent assistance

## Supported Metadata Types

| Metadata Type   | File Pattern              | Visualizer                  | Expert Tools           | Owner Team         |
| --------------- | ------------------------- | --------------------------- | ---------------------- | ------------------ |
| Custom Objects  | `.object-meta.xml`        | **ObjectVisualizer**        | **ObjectTools**        | Object Team        |
| Flows           | `.flow-meta.xml`          | **FlowVisualizer**          | **FlowTools**          | Flow Team          |
| FlexiPages      | `.flexipage-meta.xml`     | **FlexipageVisualizer**     | **FlexipageTools**     | FlexiPage Team     |
| Permission Sets | `.permissionset-meta.xml` | **PermissionSetVisualizer** | **PermissionSetTools** | PermissionSet Team |

## Installation

### Visualizer Package (for VS Code Extensions)

```bash
npm install salesforce-metadata-plugins-visualizer
```

### Expert Package (for AI/MCP Systems)

```bash
npm install salesforce-metadata-plugins-expert
```

## Usage

### Using Visualizers (VS Code Extension)

```typescript
import { getAllVisualizers } from 'salesforce-metadata-plugins-visualizer';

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
} from 'salesforce-metadata-plugins-visualizer';

// Use specific visualizers
const objectViz = new ObjectVisualizer();
await pluginManager.register(objectViz);
```

### Using Expert Tools (AI/MCP)

```typescript
import {
  ObjectTools,
  FlowTools,
  FlexipageTools,
  PermissionSetTools,
} from 'salesforce-metadata-plugins-expert';

// Expert tools provide AI capabilities for metadata assistance
const objectExpert = new ObjectTools();
```

## Development

> **Note:** This repository uses **npm** with workspace support for managing two separate build configurations.

### Setup

```bash
# Install dependencies
npm install

# Build both packages
npm run build

# Build only visualizers
npm run build:visualizer

# Build only expert tools
npm run build:expert

# Watch mode for development
npm run watch
```

### Testing Locally

#### Visualizer Package

```bash
# In the extension repository
cd ../salesforce-metadata-visualizer
npm link ../salesforce-metadata-visualizer-plugins/packages/visualizer
```

#### Expert Package

```bash
# In your AI/MCP project
npm link ../salesforce-metadata-visualizer-plugins/packages/expert
```

### Project Structure

```
salesforce-metadata-plugins/
├── package.json                    # Root workspace manager
├── tsconfig.base.json              # Base TypeScript config
│
├── packages/visualizer/              # Visualizer build config
│   ├── package.json               # VS Code dependencies
│   ├── tsconfig.json              # Compiles visualizer code
│   └── dist/                      # Build output
│
├── packages/expert/                  # Expert/AI build config
│   ├── package.json               # AI SDK dependencies (MCP, etc.)
│   ├── tsconfig.json              # Compiles expert code
│   └── dist/                      # Build output
│
└── src/
    └── plugins/                    # Source code organized by team
        ├── flexipage/
        │   ├── visualizer/        # Visualization logic
        │   │   ├── FlexipageVisualizer.ts
        │   │   ├── FlexipageParser.ts
        │   │   ├── FlexipageRenderer.ts
        │   │   ├── types/
        │   │   ├── assets/
        │   │   └── __tests__/
        │   └── expert/            # AI/Expert logic
        │       ├── FlexipageTools.ts
        │       ├── FlexipagePrompts.ts
        │       └── __tests__/
        │
        ├── flow/
        │   ├── visualizer/
        │   └── expert/
        │
        ├── object/
        │   ├── visualizer/
        │   └── expert/
        │
        └── permissionset/
            ├── visualizer/
            └── expert/
```

## Team Ownership

Each metadata plugin (visualizer + expert) is owned by a specific team.

### Adding a New Plugin

1. Create a new team folder in `src/plugins/<type>/`
2. Implement **Visualizer** capabilities:
   - `visualizer/<Type>Visualizer.ts` - Main visualizer class
   - `visualizer/<Type>Parser.ts` - Parser implementation
   - `visualizer/<Type>Renderer.ts` - Renderer implementation
   - `visualizer/types/<Type>Metadata.ts` - Type definitions
   - `visualizer/__tests__/` - Unit tests
3. Implement **Expert** capabilities:
   - `expert/<Type>Tools.ts` - AI tools and MCP endpoints
   - `expert/<Type>Prompts.ts` - AI prompts and knowledge base
   - `expert/__tests__/` - Unit tests
4. Export in `packages/visualizer/src/index.ts` (for visualizers) and `src/index/expert.ts` (for experts)
5. Update README with new metadata type

## Contributing

Each team maintains their own plugin folder containing both visualizer and expert implementations.

### Architecture Benefits

- **Visualizer-Config**: Compiles only visualization code for VS Code extensions
- **Expert-Config**: Compiles only AI/expert code for MCP systems
- **Shared Source**: Both packages share the same `src/` directory but compile independently
- **Team Ownership**: Each team owns all aspects (visual + AI) of their metadata type
