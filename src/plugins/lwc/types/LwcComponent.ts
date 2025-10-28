/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Represents a Lightning Web Component
 */
export interface LwcComponent {
  /**
   * Component name (e.g., 'myComponent')
   */
  name: string;

  /**
   * Component namespace (e.g., 'c')
   */
  namespace: string;

  /**
   * Absolute path to the component directory
   */
  path: string;

  /**
   * Component files
   */
  files: LwcComponentFiles;

  /**
   * Component metadata from meta.xml
   */
  metadata?: LwcComponentMetadata;

  /**
   * Preview URL (set by LWR server)
   */
  previewUrl?: string;

  /**
   * Whether the component is exposed
   */
  isExposed: boolean;

  /**
   * Component targets (e.g., lightning__HomePage)
   */
  targets?: string[];
}

/**
 * Component files
 */
export interface LwcComponentFiles {
  /**
   * JavaScript file path
   */
  js?: string;

  /**
   * HTML template file path
   */
  html?: string;

  /**
   * CSS file path
   */
  css?: string;

  /**
   * Metadata XML file path
   */
  meta?: string;

  /**
   * SVG icon file path
   */
  svg?: string;

  /**
   * Test files
   */
  tests?: string[];
}

/**
 * LWC metadata from .js-meta.xml file
 */
export interface LwcComponentMetadata {
  /**
   * API version
   */
  apiVersion?: number;

  /**
   * Whether component is exposed
   */
  isExposed?: boolean;

  /**
   * Component targets
   */
  targets?: LwcComponentTarget[];

  /**
   * Target configs
   */
  targetConfigs?: LwcTargetConfig[];

  /**
   * Master label
   */
  masterLabel?: string;

  /**
   * Description
   */
  description?: string;
}

/**
 * Component target (e.g., lightning__HomePage)
 */
export interface LwcComponentTarget {
  target: string;
}

/**
 * Target configuration
 */
export interface LwcTargetConfig {
  targets?: string;
  objects?: string[];
  property?: LwcProperty[];
}

/**
 * Component property
 */
export interface LwcProperty {
  name: string;
  type: string;
  label?: string;
  description?: string;
  default?: string;
  required?: boolean;
  datasource?: string;
}
