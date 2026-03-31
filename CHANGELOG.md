# Changelog

All notable changes to `@salesforce/metadata-plugins` will be documented in this file.

# 1.0.0

## Added

- We added the **FlexiPage Visualizer** plugin that parses `.flexipage-meta.xml` files and renders interactive Lightning Page layouts, showing regions, components, and responsive breakpoints using the UEM (Unified Experience Model) transformer.
- We added the **Schema Visualizer** plugin that parses `.object-meta.xml` and `.field-meta.xml` files and renders interactive Entity-Relationship Diagrams (ERD) with auto-layout, color-coded object cards, and crow's foot notation for Lookup and Master-Detail relationships.
- We added `getAllVisualizers(config?)` as the main entry point, returning all plugin instances with optional filtering via `PluginConfig.pluginSettings` to enable or disable individual plugins at runtime.
- We added a shared UEM transformer infrastructure so that multiple metadata types can reuse the same tree-based visualization pipeline.
- We added architecture tests that enforce platform-agnostic constraints — plugins cannot import `fs`, `path`, or `vscode` directly, keeping them portable across host environments.
- We added comprehensive parser and visualizer test coverage for both plugins, including transformer and layout tests.
