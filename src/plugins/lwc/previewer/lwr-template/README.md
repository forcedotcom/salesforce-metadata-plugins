# LWR Template for LWC Preview

This is a minimal LWR (Lightning Web Runtime) project template used for previewing Lightning Web Components in VS Code.

## Structure

```
lwr-template/
├── lwr.config.json          # LWR server configuration
└── src/
    └── modules/
        └── c/                # Custom components namespace
            ├── home/         # Home page component
            └── previewWrapper/ # Dynamic component loader
```

## How It Works

### Routes

1. **`/:namespace/:componentName`** - Component preview route
   - Maps to `c/previewWrapper` component
   - Example: `/c/todoApp` loads the todoApp component

2. **`/`** - Home route
   - Maps to `c/home` component
   - Shows information about the preview server

### Preview Wrapper

The `previewWrapper` component dynamically loads the requested component using `lwc:is` directive:

```javascript
// Gets namespace and component from route params
get componentName() {
    return `${this.namespace}-${this.component}`;
}
```

```html
<!-- Dynamically renders the component -->
<lwc:component lwc:is="{componentName}"></lwc:component>
```

### Component Sync

When you open an LWC file in VS Code:

1. The `ComponentSyncService` copies component files to: `src/modules/{namespace}/{componentName}/`
2. LWR automatically detects the new component
3. The preview URL is generated: `http://localhost:3333/{namespace}/{componentName}`
4. The `previewWrapper` loads and renders the component

## Dependencies

LWR runtime dependencies are installed in the parent `salesforce-metadata-plugins` package:

```json
{
  "devDependencies": {
    "lwr": "^0.12.0"
  }
}
```

## Usage in Development

This template is:

- Bundled with the VS Code extension
- Copied to workspace storage on first use
- Used by the LWR development server for component preview

## Do Not Modify

Unless you are maintaining the LWC Preview plugin. Changes here affect all users of the extension.
