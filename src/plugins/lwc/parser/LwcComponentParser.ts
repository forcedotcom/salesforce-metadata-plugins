/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

import * as path from 'path';
import * as fs from 'fs';
import { IMetadataParser, Logger } from 'salesforce-metadata-visualizer-core/sdk';
import { LwcComponent, LwcComponentFiles, LwcComponentMetadata } from '../types/LwcComponent';

/**
 * Parser for Lightning Web Components
 * Parses LWC component files and metadata
 */
export class LwcComponentParser implements IMetadataParser<LwcComponent> {
  readonly logger: Logger;

  constructor() {
    this.logger = new Logger('LwcComponentParser');
  }
  /**
   * Parse an LWC component from a file path
   * @param filePath Path to any file in the LWC component directory (js, html, css, etc.)
   * @returns Parsed LWC component data
   */
  async parse(filePath: string): Promise<LwcComponent> {
    // Get component directory (parent directory of the file)
    const componentDir = path.dirname(filePath);
    const componentName = path.basename(componentDir);

    // Find all component files
    const files = this.findComponentFiles(componentDir, componentName);

    // Parse metadata if meta.xml exists
    let metadata: LwcComponentMetadata | undefined;
    if (files.meta && fs.existsSync(files.meta)) {
      metadata = await this.parseMetadata(files.meta);
    }

    return {
      name: componentName,
      namespace: 'c', // Default namespace for custom components
      path: componentDir,
      files,
      metadata,
      isExposed: metadata?.isExposed ?? false,
      targets: metadata?.targets?.map((t) => t.target),
    };
  }

  /**
   * Find all files belonging to an LWC component
   */
  private findComponentFiles(componentDir: string, componentName: string): LwcComponentFiles {
    const files: LwcComponentFiles = {};

    // JavaScript file
    const jsFile = path.join(componentDir, `${componentName}.js`);
    if (fs.existsSync(jsFile)) {
      files.js = jsFile;
    }

    // HTML template
    const htmlFile = path.join(componentDir, `${componentName}.html`);
    if (fs.existsSync(htmlFile)) {
      files.html = htmlFile;
    }

    // CSS file
    const cssFile = path.join(componentDir, `${componentName}.css`);
    if (fs.existsSync(cssFile)) {
      files.css = cssFile;
    }

    // Metadata XML
    const metaFile = path.join(componentDir, `${componentName}.js-meta.xml`);
    if (fs.existsSync(metaFile)) {
      files.meta = metaFile;
    }

    // SVG icon
    const svgFile = path.join(componentDir, `${componentName}.svg`);
    if (fs.existsSync(svgFile)) {
      files.svg = svgFile;
    }

    // Test files
    const testDir = path.join(componentDir, '__tests__');
    if (fs.existsSync(testDir)) {
      const testFiles = fs
        .readdirSync(testDir)
        .filter((file) => file.endsWith('.test.js'))
        .map((file) => path.join(testDir, file));
      if (testFiles.length > 0) {
        files.tests = testFiles;
      }
    }

    return files;
  }

  /**
   * Parse LWC metadata from .js-meta.xml file
   */
  private async parseMetadata(metaFilePath: string): Promise<LwcComponentMetadata> {
    try {
      const content = fs.readFileSync(metaFilePath, 'utf-8');

      // Parse XML (simple parsing - in production, use proper XML parser)
      const metadata: LwcComponentMetadata = {};

      // API Version
      const apiVersionMatch = content.match(/<apiVersion>([\d.]+)<\/apiVersion>/);
      if (apiVersionMatch) {
        metadata.apiVersion = parseFloat(apiVersionMatch[1]);
      }

      // Is Exposed
      const isExposedMatch = content.match(/<isExposed>(true|false)<\/isExposed>/);
      if (isExposedMatch) {
        metadata.isExposed = isExposedMatch[1] === 'true';
      }

      // Master Label
      const masterLabelMatch = content.match(/<masterLabel>(.*?)<\/masterLabel>/);
      if (masterLabelMatch) {
        metadata.masterLabel = masterLabelMatch[1];
      }

      // Description
      const descriptionMatch = content.match(/<description>(.*?)<\/description>/);
      if (descriptionMatch) {
        metadata.description = descriptionMatch[1];
      }

      // Targets
      const targetMatches = content.matchAll(/<target>(.*?)<\/target>/g);
      metadata.targets = Array.from(targetMatches).map((match) => ({
        target: match[1],
      }));

      return metadata;
    } catch (error) {
      console.error('Error parsing LWC metadata:', error);
      return {};
    }
  }

  /**
   * Validate if a file is part of an LWC component
   */
  canParse(filePath: string): boolean {
    // Must be a .js, .html, or .css file inside lwc/ directory
    const normalizedPath = filePath.replace(/\\/g, '/');
    const isInLwcDir = /\/lwc\/[^/]+\//.test(normalizedPath);
    const isLwcFile = /\.(js|html|css)$/.test(filePath);

    // Exclude test files and meta.xml
    const isTestFile = /__tests__|\.test\./i.test(filePath);
    const isMetaXml = filePath.endsWith('-meta.xml');

    return isInLwcDir && isLwcFile && !isTestFile && !isMetaXml;
  }
}
