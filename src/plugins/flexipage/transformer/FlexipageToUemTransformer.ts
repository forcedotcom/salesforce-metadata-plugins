/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { SalesforceXMLParser, ErrorBuilder, ErrorCategory } from '@salesforce/metadata-core-sdk';
import { ITransformer } from '../../../shared/uem/transformer/ITransformer.js';
import {
  UEMFragment,
  TransformMetadata,
  Block,
  Region,
  Field,
  TransformWarning,
} from '../../../shared/uem/types/UemMetadata.js';

import {
  SalesforceFlexipage,
  FlexipageMetadata,
  Template,
  FlexiPageRegion,
  ComponentInstance,
  VisibilityRule,
  ComponentInstanceProperty,
  FieldInstance,
} from '../types/FlexipageMetadata.js';

/**
 * Comprehensive FlexiPage to UEM transformer that correctly handles:
 * - Facet regions (nested components via property references)
 * - Visibility rules on components and fields
 * - Field instance properties
 * - ComponentInstance vs FieldInstance distinction
 */
export class FlexipageToUemTransformer implements ITransformer<string> {
  private readonly parser: ReturnType<typeof SalesforceXMLParser.createCustomParser>;
  private warnings: TransformWarning[] = [];
  private blockCount = 0;

  constructor() {
    // Configure parser to always treat these elements as arrays for consistency
    const alwaysArray = new Set([
      'flexiPageRegions',
      'itemInstances',
      'componentInstanceProperties',
      'fieldInstanceProperties',
      'criteria',
      'valueListItems',
      'properties',
    ]);

    this.parser = SalesforceXMLParser.createCustomParser({
      ignoreAttributes: false,
      attributeNamePrefix: '',
      isArray: (name: string) => alwaysArray.has(name),
      parseAttributeValue: false, // Keep as strings for consistent handling
      trimValues: true,
    });
  }

  /**
   * Transform Flexipage XML content to UEM fragment
   *
   * @param xmlContent - The Flexipage XML content as a string
   * @param filePath - The file path of the source file (for extracting API name)
   * @returns Promise resolving to the UEM fragment and transformation metadata
   */
  async transform(
    xmlContent: string,
    filePath: string
  ): Promise<{
    fragment: UEMFragment;
    metadata: TransformMetadata;
  }> {
    this.warnings = [];
    this.blockCount = 0;

    let parsed: SalesforceFlexipage;
    try {
      parsed = this.parser.parse(xmlContent) as SalesforceFlexipage;
    } catch (error) {
      const pluginError = ErrorBuilder.fromError(ErrorCategory.Parsing, error, {
        filePath,
      }).build();
      throw pluginError;
    }

    const flexiPage = parsed?.FlexiPage;

    if (!flexiPage || !flexiPage.template || !flexiPage.type) {
      const pluginError = ErrorBuilder.fromError(
        ErrorCategory.Parsing,
        new Error('Invalid FlexiPage XML: missing required elements'),
        { filePath }
      ).build();
      throw pluginError;
    }

    try {
      // Extract API name from file path
      const apiName = this.extractApiName(filePath);

      // Build index of Facet regions for property-based embedding
      const allRegions = flexiPage.flexiPageRegions
        ? this.ensureArray(flexiPage.flexiPageRegions)
        : [];
      const facetByName = this.buildFacetIndex(allRegions);
      const embeddedFacets = new Set<string>();

      // Transform root template to UEM block
      const fragment = this.transformTemplate(flexiPage.template, flexiPage, apiName);

      // Process only top-level "Region" type regions as direct children
      const topLevelRegions = allRegions.filter(
        (r) => !r.type || r.type.toLowerCase() === 'region'
      );

      let topLevelRegionCount = 0;
      for (const region of topLevelRegions) {
        const regionBlock = this.transformRegion(region, facetByName, embeddedFacets);
        if (regionBlock) {
          fragment.children = fragment.children ?? [];
          fragment.children.push(regionBlock);
          topLevelRegionCount++;
        }
      }

      // Add region count as top-level attribute
      if (topLevelRegionCount > 0) {
        fragment.attributes = fragment.attributes ?? {};
        fragment.attributes.regions = topLevelRegionCount;
      }

      const metadata: TransformMetadata = {
        sourceType: 'FlexiPage',
        transformedAt: new Date().toISOString(),
        blockCount: this.blockCount,
        warnings: this.warnings.length > 0 ? this.warnings : undefined,
      };

      return { fragment, metadata };
    } catch (error) {
      const pluginError = ErrorBuilder.fromError(ErrorCategory.Parsing, error, {
        filePath,
      }).build();
      throw pluginError;
    }
  }

  // ---------------------------------------------------------------------------
  // Private transformation methods
  // ---------------------------------------------------------------------------

  /**
   * Transform <template> to root UEM block
   */
  private transformTemplate(
    template: Template,
    flexiPage: FlexipageMetadata,
    apiName?: string
  ): UEMFragment {
    const definition = this.denormalizeFqn(template.name);

    const attributes: Record<string, unknown> = {};

    // API name (from file path)
    if (apiName) {
      attributes.apiName = apiName;
    }

    // masterLabel
    if (flexiPage.masterLabel) {
      attributes.masterLabel = flexiPage.masterLabel;
    }

    // Type
    if (flexiPage.type) {
      attributes.type = flexiPage.type;
    }

    // Sobject
    if (flexiPage.sobjectType) {
      attributes.sobjectType = flexiPage.sobjectType;
    }

    // Template
    if (template.name) {
      attributes.template = template.name;
    }

    // Description
    if (flexiPage.description) {
      attributes.description = flexiPage.description;
    }

    this.blockCount++; // Root block

    return {
      definition,
      type: 'block',
      attributes: Object.keys(attributes).length > 0 ? attributes : undefined,
      children: [],
    };
  }

  /**
   * Transform <flexiPageRegions> to RegionBlockType
   */
  private transformRegion(
    region: FlexiPageRegion,
    facetByName: Map<string, FlexiPageRegion>,
    embeddedFacets: Set<string>
  ): Region | null {
    if (!region.name) {
      this.warnings.push({
        type: 'missing-property',
        message: 'Region missing name property',
        severity: 'warning',
      });
      return null;
    }

    const children: (Block | Field)[] = [];
    const items = region.itemInstances ? this.ensureArray(region.itemInstances) : [];

    for (const item of items) {
      if (item?.componentInstance) {
        const child = this.transformComponentInstance(
          item.componentInstance,
          facetByName,
          embeddedFacets
        );
        if (child) {
          children.push(child);
        }
      } else if (item?.fieldInstance) {
        const child = this.transformFieldInstance(item.fieldInstance);
        if (child) {
          children.push(child);
        }
      }
    }

    // denormalize region name
    return {
      type: 'region',
      name: this.denormalizeFqn(region.name),
      children: children.length > 0 ? children : undefined,
    };
  }

  /**
   * Transform <componentInstance> to Block or Field
   *
   * CRITICAL: Handles Facet embedding - when a property value references a Facet
   * region name, that Facet is embedded as a nested RegionBlockType child.
   *
   */
  private transformComponentInstance(
    instance: ComponentInstance,
    facetByName: Map<string, FlexiPageRegion>,
    embeddedFacets: Set<string>
  ): Block | Field | null {
    if (!instance.componentName) {
      this.warnings.push({
        type: 'missing-property',
        message: 'Component missing componentName property',
        severity: 'warning',
      });
      return null;
    }

    const definition = this.denormalizeFqn(instance.componentName);

    // Extract properties as attributes
    const rawProps = instance.componentInstanceProperties
      ? this.ensureArray(instance.componentInstanceProperties)
      : [];

    const attributes: Record<string, unknown> = {};
    for (const prop of rawProps) {
      attributes[prop.name] = this.resolvePropertyValue(prop);
    }

    // ── FieldBlockType detection ────────────────────────────────────────────
    // if componentInstance has "field" property, it's a FieldBlockType
    if ('field' in attributes) {
      const fieldItem = String(attributes['field']);
      const fieldAttrs: Record<string, unknown> = { ...attributes, fieldItem };
      delete fieldAttrs['field'];

      this.blockCount++;

      const field: Field = {
        type: 'field',
        definition,
        id: instance.identifier,
        attributes: fieldAttrs,
      };

      if (instance.visibilityRule) {
        field.visibilityRule = this.transformVisibilityRule(instance.visibilityRule);
      }

      return field;
    }

    // ── BlockType with Facet embedding ──────────────────────────────────────
    this.blockCount++;

    const block: Block = {
      type: 'block',
      definition,
      id: instance.identifier,
      attributes: {},
      children: [],
    };

    // Walk properties: scalar values → attributes; Facet references → child regions
    for (const [key, val] of Object.entries(attributes)) {
      if (typeof val === 'string' && facetByName.has(val)) {
        // Property references a Facet region → embed as nested RegionBlockType child
        // RegionBlockType children are added directly to components
        const facetRegion = facetByName.get(val)!;
        if (!embeddedFacets.has(val)) {
          embeddedFacets.add(val);
          // Use property key as the region name (semantic naming)
          const childRegion = this.transformRegion(
            { ...facetRegion, name: key },
            facetByName,
            embeddedFacets
          );
          if (childRegion) {
            block.children!.push(childRegion);
          }
        }
        // Property consumed by child region; don't add to attributes
      } else {
        block.attributes![key] = val;
      }
    }

    if (instance.visibilityRule) {
      block.visibilityRule = this.transformVisibilityRule(instance.visibilityRule);
    }

    // Clean up empty children array
    if (block.children?.length === 0) {
      delete block.children;
    }

    return block;
  }

  /**
   * Transform <fieldInstance> to FieldBlockType
   *
   * Note: fieldInstance has NO componentName; identified by fieldItem alone
   */
  private transformFieldInstance(instance: FieldInstance): Field | null {
    if (!instance.fieldItem) {
      this.warnings.push({
        type: 'missing-property',
        message: 'Field instance missing fieldItem property',
        severity: 'warning',
      });
      return null;
    }

    this.blockCount++;

    // Extract field instance properties (e.g., uiBehavior)
    const fieldProps = instance.fieldInstanceProperties
      ? this.ensureArray(instance.fieldInstanceProperties)
      : [];

    const attributes: Record<string, unknown> = { fieldItem: instance.fieldItem };
    for (const prop of fieldProps) {
      if (prop.value !== undefined) {
        attributes[prop.name] = String(prop.value);
      }
    }

    // For native fieldInstance, definition is empty (no componentName)
    // For componentInstance with "field" property, definition comes from componentName
    const field: Field = {
      type: 'field',
      definition: '', // Native fieldInstance has no componentName
      id: instance.identifier,
      attributes,
    };

    if (instance.visibilityRule) {
      field.visibilityRule = this.transformVisibilityRule(instance.visibilityRule);
    }

    return field;
  }

  // ---------------------------------------------------------------------------
  // Helper methods
  // ---------------------------------------------------------------------------

  /**
   * Transform <visibilityRule> to VisibilityRule
   */
  private transformVisibilityRule(raw: VisibilityRule): VisibilityRule {
    // Parser ensures criteria is always an array (see line 147)
    return {
      booleanFilter: raw.booleanFilter,
      criteria: raw.criteria.map((c) => ({
        leftValue: String(c.leftValue),
        operator: String(c.operator),
        rightValue: String(c.rightValue),
      })),
    };
  }

  /**
   * Resolve a single <componentInstanceProperties> entry to a value
   */
  private resolvePropertyValue(prop: ComponentInstanceProperty): unknown {
    if (prop.valueList !== undefined) {
      // <valueList> → string[] (flatten all valueListItems)
      const items = this.ensureArray(prop.valueList.valueListItems);
      return items.flatMap((item) => this.ensureArray(item.value as string | string[]));
    }
    return prop.value !== undefined ? String(prop.value) : undefined;
  }

  /**
   * Build map of Facet region name → region object
   * Facets can be embedded as nested children when referenced by component properties
   */
  private buildFacetIndex(regions: FlexiPageRegion[]): Map<string, FlexiPageRegion> {
    const map = new Map<string, FlexiPageRegion>();
    for (const region of regions) {
      if (region.type?.toLowerCase() === 'facet') {
        map.set(region.name, region);
      }
    }
    return map;
  }

  /**
   * Denormalize FQN: "flexipage:recentItems" → "flexipage/recentItems"
   */
  private denormalizeFqn(definition: string): string {
    if (!definition) {
      return definition;
    }
    return definition.replace(/:/g, '/');
  }

  /**
   * Ensure value is an array (for consistent handling of single vs multiple elements)
   */
  private ensureArray<T>(value: T | T[]): T[] {
    return Array.isArray(value) ? value : [value];
  }

  /**
   * Extract API name from file path
   * Example: "/path/to/MyPage.flexipage-meta.xml" → "MyPage"
   */
  private extractApiName(filePath: string): string | undefined {
    if (!filePath) {
      return undefined;
    }
    const filename = filePath.split('/').pop() || filePath.split('\\').pop();
    if (!filename) {
      return undefined;
    }
    // Remove .flexipage-meta.xml or .flexipage extension
    return filename.replace(/\.flexipage(-meta)?\.xml$/i, '');
  }
}
