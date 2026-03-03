/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Type definitions for UEM metadata
 *
 * @author UEM Team
 */

export interface UemMetadata {
  filePath: string;
  name?: string;
  fragment: UEMFragment;
  metadata: TransformMetadata;
}

export interface UEMFragment {
  /** Block definition URI */
  definition: string;

  /** Must be "block" for root */
  type: 'block';

  /** Optional: Unique identifier for the node */
  id?: string;

  /** Optional: Data providers */
  dataProviders?: DataProvider[];

  /** Root/page-level attributes */
  attributes?: Record<string, unknown>;

  /** Child blocks, regions, or fields */
  children?: (Block | Region | Field)[];
}

export interface Block {
  definition: string;
  type: 'block';
  /** Optional: Unique identifier for the node */
  id?: string;
  attributes?: Record<string, unknown>;
  children?: (Block | Region | Field)[];
}

export interface Region {
  type: 'region';
  name: string;
  /** Optional: Unique identifier for the node */
  id?: string;
  children?: (Block | Region | Field)[];
}

export interface Field {
  definition: string;
  type: 'field';
  /** Optional: Unique identifier for the node */
  id?: string;
  attributes?: Record<string, unknown>;
  children?: (Block | Region | Field)[];
}

export interface DataProvider {
  definition: string;
  expressionKey: string;
  attributes?: Record<string, unknown>;
}

export interface TransformMetadata {
  /** Source metadata type */
  sourceType: string;

  /** Transformation timestamp */
  transformedAt: string;

  /** Number of blocks in UEM */
  blockCount: number;

  /** Human-readable label declared in the source metadata */
  masterLabel?: string;

  /** FlexiPage type (e.g. AppPage, RecordPage, HomePage) */
  pageType?: string;

  /** Template component definition name used by the page */
  template?: string;

  /** Number of regions in the page */
  regionCount?: number;

  /** Description declared in the source metadata */
  description?: string;

  /** SObject API name the page is scoped to (e.g. Contact, Account) */
  sobjectType?: string;

  /** Any warnings during transformation */
  warnings?: TransformWarning[];
}

export interface TransformWarning {
  /** Warning type */
  type: 'unsupported-component' | 'missing-property' | 'deprecated-feature' | 'custom';

  /** Warning message */
  message: string;

  /** Path in source metadata */
  sourcePath?: string;

  /** Severity level */
  severity: 'info' | 'warning' | 'error';
}
