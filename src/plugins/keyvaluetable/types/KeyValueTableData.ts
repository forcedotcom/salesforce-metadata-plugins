/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

export interface KeyValueEntry {
  /** XML element name, e.g. `disableProtocolSecurity`. */
  key: string;
  /** Entity-decoded value; nested elements are flattened to `name: value` lines. */
  value: string;
  /** Section the entry belongs to, e.g. `System Information`; ungrouped entries share the main Settings section. */
  group?: string;
}

export interface KeyValueStatus {
  label: 'Active' | 'Inactive';
  active: boolean;
}

/** A repeated child element shown as its own titled table. */
export interface KeyValueTable {
  title: string;
  columns: string[];
  rows: string[][];
}

/** One element of a nested structure; `children` holds its nested elements in file order. */
export interface KeyValueTreeNode {
  /** XML element name. */
  key: string;
  /** Scalar text; absent for elements that only contain other elements. */
  value?: string;
  /** Short identifying text for a container (its `name` / `label` / `fullName` ...). */
  summary?: string;
  children?: KeyValueTreeNode[];
  /** Children were dropped because the depth or node cap was reached. */
  truncated?: boolean;
}

/** A top-level element nested deeper than one level, shown as an expandable tree. */
export interface KeyValueTree {
  title: string;
  nodes: KeyValueTreeNode[];
  nodeCount: number;
  truncated: boolean;
}

/**
 * Parsed shape of a flat metadata file: one root element whose children are
 * top-level key/value pairs (WebLink, RemoteSiteSetting, CustomMetadata, ...),
 * plus zero or more repeated child lists, e.g. CustomMetadata `values` or
 * CustomPermission `requiredPermission`. `entries` holds only the scalar fields.
 */
export interface KeyValueTableData {
  /** `<fullName>`, else the file name without its suffix. */
  apiName: string;
  filePath: string;
  /** XML root element, e.g. `RemoteSiteSetting`. */
  metadataType: string;
  /** Human label of the type, e.g. `Remote Site Setting`. */
  metadataTypeLabel: string;
  /** Owning object for sub-components such as WebLink (from the folder path). */
  objectName?: string;
  /** First of `label`, `masterLabel`, `name`, `fullName`, else the file name. */
  title: string;
  description?: string;
  /** Present when the file carries `isActive`. */
  status?: KeyValueStatus;
  /** `license` (permission sets) or `userLicense` (profiles), when present. */
  license?: string;
  /** Every top-level scalar element, in file order. */
  entries: KeyValueEntry[];
  /** Repeated child lists; empty for types without any. */
  lists: KeyValueTable[];
  /** Top-level elements nested deeper than one level; omitted when there are none. */
  trees?: KeyValueTree[];
  metadata: {
    parsedAt: string;
    entryCount: number;
  };
}
