# LWC Preview Plugin

> **Team:** LWC Preview Team  
> **Owner:** `@salesforce/lwc-preview-team`  
> **Status:** ⭐ Active Development

This plugin provides live preview of **Lightning Web Components (LWC)** using the **Lightning Web Runtime (LWR)** development server.

---

## 📁 Directory Structure

```
src/plugins/lwc/
├── visualizer/
│   └── LwcComponentVisualizer.ts    # Main plugin entry point
│
├── server/
│   ├── LwrServerManager.ts          # Manages LWR server lifecycle
│   ├── ComponentSyncService.ts      # Syncs SFDX components to LWR
│   └── PreviewWrapperGenerator.ts   # Generates preview wrappers (future)
│
├── parser/
│   └── LwcComponentParser.ts        # Parses LWC component metadata
│
├── renderer/
│   └── LwcPreviewRenderer.ts        # Renders iframe preview container
│
├── types/
│   ├── LwcComponent.ts              # LWC component type definitions
│   └── LwrServer.ts                 # LWR server type definitions
│
├── lwr-template/                    # LWR server template (bundled)
│   ├── lwr.config.json              # LWR configuration
│   ├── package.json                 # LWR dependencies
│   └── src/modules/                 # LWC modules directory
│
├── __tests__/                       # Plugin tests
│
├── index.ts                         # Plugin exports
└── README.md                        # This file
```

---

## 🚀 How It Works

### 1. **File Detection**

When a user opens an LWC file (`.js`, `.html`, `.css` in `lwc/` directory), the framework calls `canHandle()`:

```typescript
canHandle(filePath: string): boolean {
  return /\/lwc\/[^/]+\/\.(js|html|css)$/.test(filePath);
}
```

### 2. **Component Parsing**

The `LwcComponentParser` extracts component metadata:

- Component name and namespace
- All component files (JS, HTML, CSS, meta.xml, SVG)
- Metadata from `.js-meta.xml` (isExposed, targets, etc.)

### 3. **LWR Server Start** (Lazy)

On first visualization, the `LwrServerManager`:

- Copies LWR template to workspace storage
- Starts LWR dev server on port 3333
- Keeps server running for subsequent previews

### 4. **Component Syncing**

The `ComponentSyncService`:

- Copies component files to LWR's `src/modules/c/` directory
- Watches for file changes
- Auto-syncs on save

### 5. **Preview Rendering**

The `LwcPreviewRenderer`:

- Generates HTML with an iframe
- Points iframe to `http://localhost:3333/c/componentName`
- Includes toolbar with refresh/open in browser buttons

---

## 🧰 Key Components

### `LwcComponentVisualizer`

Main plugin class that extends `BaseVisualizer`. Orchestrates the entire preview workflow.

**Key Methods:**

- `canHandle(filePath)` - Check if file is an LWC file
- `visualize(filePath)` - Main visualization entry point
- `handleMessage(message)` - Handle webview messages (refresh, open browser)
- `getActions()` - Return toolbar actions
- `dispose()` - Cleanup (stop LWR server)

### `LwrServerManager`

Manages LWR dev server lifecycle.

**Key Methods:**

- `start()` - Start LWR server (lazy, with timeout)
- `stop()` - Stop LWR server
- `isRunning()` - Check if server is running
- `getPreviewUrl(namespace, component)` - Get component preview URL
- `getModulesPath()` - Get path to LWR modules directory

**Important:**

- Server is started lazily (only when first component is visualized)
- Uses symlinks for `node_modules` to save space
- Falls back to copying if symlinks fail (Windows)

### `ComponentSyncService`

Syncs SFDX components to LWR modules directory.

**Key Methods:**

- `syncComponent(component)` - Copy component files to LWR
- `watchComponent(component, callback)` - Watch for file changes
- `removeComponent(name)` - Remove synced component
- `clearAll()` - Clear all synced components

### `LwcComponentParser`

Parses LWC component files and metadata.

**Key Methods:**

- `parse(filePath)` - Parse component from file path
- `canParse(filePath)` - Check if file can be parsed
- `parseMetadata(metaXmlPath)` - Parse `.js-meta.xml`

### `LwcPreviewRenderer`

Generates HTML for the preview webview.

**Features:**

- Iframe with proper CSP (Content Security Policy)
- Loading overlay with spinner
- Toolbar with component name and status badge
- Refresh and "Open in Browser" buttons
- Error handling

---

## 🔧 Development

### Testing Your Changes

```bash
# 1. Navigate to plugin directory
cd salesforce-metadata-plugins

# 2. Run tests for LWC plugin only
npm test -- src/plugins/lwc

# 3. Build
npm run build

# 4. Test in VS Code
cd ../salesforce-metadata-visualizer/packages/vscode-extension
npm run watch
```

### Adding New Features

1. **Modify components** in `/src/plugins/lwc/` only
2. **Update tests** in `__tests__/`
3. **Run tests** to ensure no regressions
4. **Create PR** (CODEOWNERS will auto-assign LWC team)

### Common Issues

**LWR Server Won't Start**

- Check if port 3333 is available
- Verify LWR template exists in extension bundle
- Check workspace storage path permissions

**Component Not Syncing**

- Verify file paths are correct
- Check if component directory exists
- Look for sync errors in logs

**Preview Not Loading**

- Check if LWR server is running (`http://localhost:3333`)
- Verify component was synced to LWR modules
- Check browser console for iframe errors

---

## 📦 Dependencies

### Runtime Dependencies

- `salesforce-metadata-visualizer-core` - Framework and SDK
- `lwr` (installed in `visualizer-config/package.json`) - Lightning Web Runtime

### Dev Dependencies

- `@types/node` - Node.js type definitions
- `jest` - Testing framework
- `typescript` - TypeScript compiler

---

## 🎯 Future Enhancements

- [ ] Hot Module Replacement (HMR) for instant updates
- [ ] Mock data injection for `@wire` decorators
- [ ] Salesforce modules mocking (`@salesforce/apex`, `@salesforce/label`, etc.)
- [ ] Component playground with prop editor
- [ ] Dark mode support in preview
- [ ] Multiple viewport sizes (mobile, tablet, desktop)
- [ ] Component performance profiling
- [ ] Screenshot/export functionality

---

## 👥 Team Ownership

This plugin is **owned and maintained by the LWC Preview Team**.

### Team Responsibilities

✅ Everything in `/src/plugins/lwc/` directory  
✅ LWR server management  
✅ Component syncing logic  
✅ LWR template maintenance  
✅ LWC-specific tests and documentation

### What Team DON'T Touch

❌ Framework internals (`salesforce-metadata-visualizer-core`)  
❌ VS Code extension core  
❌ Other plugin directories (`/object/`, `/flow/`, `/react/`, etc.)  
❌ Root build configuration (without core team approval)

**Enforced by CODEOWNERS** - All PRs affecting `/src/plugins/lwc/` require approval from `@salesforce/lwc-preview-team`.

---

## 📚 Related Documentation

- [Multi-Team Preview Architecture](../../../../MULTI-TEAM-PREVIEW-ARCHITECTURE.md)
- [Framework SDK Documentation](../../packages/framework/README.md)
- [LWR Documentation](https://developer.salesforce.com/docs/platform/lwr/overview)
- [VS Code Webview API](https://code.visualstudio.com/api/extension-guides/webview)

---

## 📝 License

Copyright (c) 2025, Salesforce, Inc.  
All rights reserved.  
Licensed under the MIT License.

---

**Questions?** Contact the LWC Preview Team via Slack: `#lwc-preview-team`
