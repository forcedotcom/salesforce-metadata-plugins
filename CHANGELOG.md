# Changelog

All notable changes to `@salesforce/metadata-plugins` will be documented in this file.

# 1.18.0

## Added

- We added the **Validation Rule Visualizer**, which shows a rule's status, error message and placement, and its highlighted formula source for `.validationRule-meta.xml` files.
- We re-added **Select to Edit (vibe-edit)** support to the **Key/Value Table Visualizer**, so you can select sections, properties, and rows in the table.

## Fixed

- We fixed the **Agent Visualizer** so its flow canvas follows the host light or dark theme, and aligned the validation rule chips with it.
- We fixed **Validation Rule Visualizer** UI text and styling issues found in review.

## Changed

- We renamed the key-value table plugin to **Salesforce Key-Value Table Visualizer**.

# 1.17.0

## Fixed

- We hardened the plugin UIs against cross-site scripting (XSS): values rendered by the **Key/Value Table Visualizer** and the plugin bootstrap error display are now HTML-escaped, and link URLs are restricted to safe schemes. We also added lint and test guards that block raw HTML sinks such as `innerHTML` and `eval`.

## Changed

- We reverted **Select to Edit (vibe-edit)** support in the **Key/Value Table Visualizer** that shipped in 1.16.0.

# 1.16.0

## Added

- We added **Select to Edit (vibe-edit)** support to the **Key/Value Table Visualizer**, so you can select the overview card, a section, an individual property, a table row, or a nested list item and describe a change to it. Selection toggle placement was also adjusted so it no longer overlaps the scrollbar.

# 1.15.0

## Changed

- Maintenance release. We updated the `@salesforce/metadata-core-sdk` peer dependency to `^1.10.0` and rebuilt the plugins against it. There are no changes to plugin features or behavior.

# 1.14.0

## Added

- We added the **Key/Value Table Visualizer** plugin, which renders flat metadata files (such as custom metadata records, remote site settings, custom permissions, field sets, custom labels, list views, profiles, and folders) as an overview card with a Field / Value table and one table per repeated list.

# 1.13.0

## Changed

- We updated the `@salesforce/metadata-core-sdk` peer dependency to `^1.9.0`.

# 1.12.0

## Fixed

- We fixed the **Flow Visualizer** so fault connectors that return to a node on the main Flow path render as GoTo links, keeping the diagram clear and preventing duplicate path rendering.

# 1.11.0

## Added

- We added the **FlowIntent Visualizer** plugin that renders a Flow Jam IntentFlow payload as an interactive node/edge canvas, with SLDS node icons, group boxes, and squared fault edges.

# 1.10.0

## Fixed

- We fixed the **Agent Visualizer** so non-fatal lint diagnostics from the AgentScript parser (currently `config-missing-default-agent-user`) no longer block visualization

## Changed

- We updated the `@sf-agentscript/agentforce` parser dependency to `^2.10.38`.

# 1.9.0

## Added

- We expanded **Select to Edit (vibe-edit)** in the **Permission Set Visualizer** so you can select the permission set, its overview-card title and description, object settings, and individual named-access grants when describing a change.

## Fixed

- We fixed the **Select to Edit** toggle in the **Flow Visualizer**, which previously read "Select elements"; it now matches the other visualizers with "Select to Edit" and a "Selecting..." state while a selection is in progress.
- We fixed the **Select to Edit** toggle in the **Schema** and **Permission Set** visualizers so it stays above the selection marquee overlay and resets correctly after each selection.

# 1.8.0

## Fixed

- We improved the **Permission Set Visualizer** with layout and readability fixes so large permission sets are easier to navigate.

# 1.7.0

## Added

- We added the **Permission Set Visualizer** plugin that parses `.permissionset-meta.xml` file and renders a searchable panel of object, field, user, apex, tab, app, and record type grants.
- We fold field-level security, tab visibility, and record types onto their owning object row — including synthetic rows for objects that only appear via nested grants — so related permissions surface together instead of scattered across sections.

# 1.6.0

## Added

- We added **Select to Edit (vibe-edit)** support across all four visualizers — **Schema**, **FlexiPage**, **Agent**, and **Flow** — so you can select elements directly in the diagram and describe the changes you want to make.
- We made elements **granularly selectable** in each visualizer: agent subagents, reasoning blocks, and actions (down to individual action targets and input/output params); flow elements including the Start element and individual Element Details inspector rows; schema objects and fields; and flexipage regions and components.
- We onboarded the **Flow Visualizer** to selection, adding the marquee overlay, prompt panel, and selectable canvas/inspector affordances it previously lacked.

## Changed

- We made the **host the single source of truth for selectable elements** — the visualizer now consumes the selectable elements the host provides rather than recomputing them, and cleanly hides all selection UI when vibe-edit is turned off, degrading gracefully to a plain diagram.
- We updated the required **@salesforce/metadata-core-sdk** to `^1.6.0`, which provides the SelectionGraph / vibe-edit engine the plugins now build on.

# 1.5.0

## Added

- We added the **Flow Visualizer** plugin that parses `.flow-meta.xml` files and renders an interactive canvas of the flow, laid out with a Flow Builder-style vertical spine that handles decisions, loops, fault paths, and GoTo connectors.
- We added a rich sidebar for Flow visualization that surfaces flow properties, resources (variables, constants, formulas, choices), and detailed views for selected steps, groups, and elements.
- We added smart layout behavior for flows, including per-decision fault columns, shared terminal End convergence, fan-out sibling merging, and rounded loop-bracket corners, so complex flows stay readable without manual arrangement.

# 1.4.0

## Added

- We added the **Agent Visualizer** plugin that parses AgentScript files and renders an interactive graph of the agent's meta info, start-agent, and subagents, with a detailed subagent overlay showing reasoning, actions, and structured instructions.
- We added a rich reasoning parser that classifies `If`, `Run`, `Set`, and `Transition` blocks along with their run-clauses, and displays them as chip-based cards with resolved `@variables.*`, `@actions.*`, `@subagent.*`, `@connected_subagent.*`, `@topic.*`, and `@utils.*` references (including alias pass-throughs), each mapped to SLDS-family icons and human-readable labels.
- We added a dotted canvas background and a stable side action panel to the subagent detail view so the layout stays consistent with the Schema ERD and at any viewport width.

## Changed

- We updated the Salesforce copyright year to 2026 across all source files.

# 1.3.0

## Added

- We added human-friendly **display names** for the plugins in the visualizer UI — the Schema plugin now appears as **"Data Model"** and the FlexiPage plugin as **"Flexipages (Beta)"**.

## Changed

- We set the **FlexiPage Visualizer** to be disabled by default while it is in Beta, so it no longer loads unless explicitly enabled.

# 1.2.0

## Added

- We added automatic real-time data update subscription to the shared plugin bootstrap, so any plugin built with `runPluginAppWhenReady` now re-renders with fresh data whenever the host detects file changes — no per-plugin wiring required.
- We added `extractMetadataInfo()` to the **FlexiPage** and **Schema** parsers, surfacing lightweight metadata about each file for the host to consume.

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
