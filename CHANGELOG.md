# Changelog

All notable changes to `@salesforce/metadata-plugins` will be documented in this file.

# 1.2.0

## Added

- We added the **Agent Script Visualizer** plugin that parses `.agent` files and renders an interactive graph of the agent definition, including subagents, actions, variables, and reasoning instructions.
- We added automatic real-time data update subscription to the shared plugin bootstrap, so any plugin built with `runPluginAppWhenReady` now re-renders with fresh data whenever the host detects file changes — no per-plugin wiring required.
- We added `extractMetadataInfo()` to the **FlexiPage** and **Schema** parsers, surfacing lightweight metadata about each file for the host to consume.

## Changed

- We updated the **Agent Script Visualizer** graph to use the shared `ZoomBar` and `LegendPanel` controls, giving it a consistent look and feel with the other visualizers.

# 1.1.0

## Added

- We expanded the **Schema Visualizer** with richer field rendering, including field attributes, identity and external ID icons, and formula fields now displayed as `Formula(<type>)`.
- We added a max-height with internal scrolling to object cards in the **Schema Visualizer** so large objects no longer dominate the canvas.

## Fixed

- We fixed a bug in the **Schema Visualizer** where switching between data models or toggling themes could restore a stale viewport, causing a zoom flash or incorrect positioning.
- We improved error handling in the **Schema Visualizer** so empty, invalid, or missing trigger object XML now surfaces a clear error to the framework instead of silently failing.
- We fixed a rendering issue in the **Schema Visualizer** where module-state mutations occurred during render, which could lead to inconsistent UI updates.

## Changed

- We updated plugins to receive their data via `postMessage` from the host, aligning with the framework's message-passing contract.

# 1.0.2

## Added

- We added **formula field detection** to the Schema ERD visualization — fields with formulas now display as `Formula(<type>)` (e.g., `Formula(Currency(16, 2))`, `Formula(Checkbox)`), making it easy to distinguish calculated fields from stored fields at a glance.

# 1.0.1

## Added

- We added field-level attribute rendering (type, required, unique, etc.) to the Schema ERD visualization.

## Fixed

- We fixed the Schema plugin to show a clear error message when visualizing an empty or invalid object XML file, instead of displaying an empty canvas.
- We fixed error propagation for the trigger object so the framework displays error details instead of silently failing.

# 1.0.0

## Added

- We added the **FlexiPage Visualizer** plugin that parses `.flexipage-meta.xml` files and renders interactive Lightning Page layouts, showing regions, components, and responsive breakpoints using the UEM (Unified Experience Model) transformer.
- We added the **Schema Visualizer** plugin that parses `.object-meta.xml` and `.field-meta.xml` files and renders interactive Entity-Relationship Diagrams (ERD) with auto-layout, color-coded object cards, and crow's foot notation for Lookup and Master-Detail relationships.
- We added `getAllVisualizers(config?)` as the main entry point, returning all plugin instances with optional filtering via `PluginConfig.pluginSettings` to enable or disable individual plugins at runtime.
- We added a shared UEM transformer infrastructure so that multiple metadata types can reuse the same tree-based visualization pipeline.
- We added architecture tests that enforce platform-agnostic constraints — plugins cannot import `fs`, `path`, or `vscode` directly, keeping them portable across host environments.
- We added comprehensive parser and visualizer test coverage for both plugins, including transformer and layout tests.
