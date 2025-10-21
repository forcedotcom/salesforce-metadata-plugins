# salesforce-metadata-visualizer-plugins

Salesforce metadata visualizer implementations library. This package provides visualizer plugins for different Salesforce metadata types to be used with the `@salesforce/salesforce-metadata-visualizer` framework.

## Overview

This library contains implementations of metadata visualizers that teams develop and maintain independently. Each visualizer is responsible for parsing and rendering a specific type of Salesforce metadata.

## Supported Metadata Types example:

| Visualizer                  | Metadata Type   | File Pattern              | Owner Team         |
| --------------------------- | --------------- | ------------------------- | ------------------ |
| **ObjectVisualizer**        | Custom Objects  | `.object-meta.xml`        | Object Team        |
| **FlowVisualizer**          | Flows           | `.flow-meta.xml`          | Flow Team          |
| **FlexipageVisualizer**     | FlexiPages      | `.flexipage-meta.xml`     | FlexiPage Team     |
| **PermissionSetVisualizer** | Permission Sets | `.permissionset-meta.xml` | PermissionSet Team |

## Installation

```bash
npm install salesforce-metadata-visualizer-plugins
```

## Usage

### As a Library Consumer (Extension)

```typescript
import { getAllVisualizers } from 'salesforce-metadata-visualizer-plugins';

// Get all available visualizer instances
const visualizers = getAllVisualizers();

// Register them with the framework
for (const visualizer of visualizers) {
  await pluginManager.register(visualizer);
}
```

### Individual Visualizers

```typescript
import {
  ObjectVisualizer,
  FlowVisualizer,
  FlexipageVisualizer,
  PermissionSetVisualizer,
} from 'salesforce-metadata-visualizer-plugins';

// Use specific visualizers
const objectViz = new ObjectVisualizer();
await pluginManager.register(objectViz);
```

## Development

> **Note:** This repository uses **npm**.

### Setup

```bash
# Install dependencies (npm only)
npm install

# Build the library
npm run build

# Watch mode for development
npm run watch
```

### Testing Locally

```bash
# Link the library
npm link

# In the extension repository
cd ../salesforce-metadata-visualizer
npm link salesforce-metadata-visualizer-plugins
```

### Project Structure

```
src/
├── visualizers/
│   ├── object/           # Object Team
│   ├── flow/             # Flow Team
│   ├── flexipage/        # FlexiPage Team
│   └── permissionset/    # PermissionSet Team
└── index.ts              # Main exports
```

## Team Ownership

Each visualizer is owned by a specific team.

### Adding a New Visualizer

1. Create a new folder in `src/visualizers/<type>/`
2. Implement:
   - `<Type>Visualizer.ts` - Main visualizer class
   - `<Type>Parser.ts` - Parser implementation
   - `<Type>Renderer.ts` - Renderer implementation
   - `types/<Type>Metadata.ts` - Type definitions
3. Export in `src/index.ts`
4. Update README with new metadata type

## Contributing

Each team maintains their own visualizer folder.

## License

MIT
