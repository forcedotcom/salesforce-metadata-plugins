/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { XMLParser } from 'fast-xml-parser';

// ---------------------------------------------------------------------------
// UEM output types  (mirrors generative.ui.services.uem.* Java classes)
// ---------------------------------------------------------------------------

export interface VisibilityRuleCriteria {
  leftValue: string;
  operator: string;
  rightValue: string;
}

export interface VisibilityRule {
  booleanFilter?: string;
  criteria: VisibilityRuleCriteria[];
}

export interface BlockType {
  type: 'block';
  definition: string;
  attributes: Record<string, unknown>;
  /** Preserved verbatim from <visibilityRule> when present */
  visibilityRule?: VisibilityRule;
  children?: UEMChild[];
}

export interface RegionBlockType {
  type: 'region';
  name: string;
  children?: UEMComponentChild[];
}

export interface FieldBlockType {
  type: 'field';
  definition: string;
  attributes: { fieldItem: string } & Record<string, unknown>;
  /** Preserved verbatim from <visibilityRule> when present */
  visibilityRule?: VisibilityRule;
}

export type UEMComponentChild = BlockType | FieldBlockType;
export type UEMChild = BlockType | RegionBlockType | FieldBlockType;

/** Top-level result returned by {@link FlexipageToUEMTransformerHelper.transform} */
export interface UEMView {
  pageType: string;
  masterLabel?: string;
  template?: string;
  regionCount: number;
  description?: string;
  sobjectType?: string;
  view: BlockType;
}

// ---------------------------------------------------------------------------
// Internal types that mirror the parsed XML
// ---------------------------------------------------------------------------

interface XmlValueListItems {
  value: string | string[];
}

interface XmlValueList {
  valueListItems: XmlValueListItems | XmlValueListItems[];
}

interface XmlComponentInstanceProperty {
  name: string;
  value?: string | number | boolean;
  valueList?: XmlValueList;
}

interface XmlVisibilityRuleCriteria {
  leftValue: string;
  operator: string;
  rightValue: string;
}

interface XmlVisibilityRule {
  booleanFilter?: string;
  criteria: XmlVisibilityRuleCriteria | XmlVisibilityRuleCriteria[];
}

interface XmlComponentInstance {
  componentName: string;
  componentInstanceProperties?: XmlComponentInstanceProperty | XmlComponentInstanceProperty[];
  visibilityRule?: XmlVisibilityRule;
}

interface XmlFieldInstanceProperty {
  name: string;
  value?: string | number | boolean;
}

interface XmlFieldInstance {
  fieldItem: string;
  identifier?: string;
  fieldInstanceProperties?: XmlFieldInstanceProperty | XmlFieldInstanceProperty[];
  visibilityRule?: XmlVisibilityRule;
}

interface XmlItemInstance {
  componentInstance?: XmlComponentInstance;
  fieldInstance?: XmlFieldInstance;
}

interface XmlFlexiPageRegion {
  name: string;
  type?: string;
  mode?: string;
  itemInstances?: XmlItemInstance | XmlItemInstance[];
}

interface XmlTemplateProperty {
  name: string;
  value: string | number | boolean;
}

interface XmlTemplate {
  name: string;
  properties?: XmlTemplateProperty | XmlTemplateProperty[];
}

interface XmlFlexiPage {
  type: string;
  sobjectType?: string;
  parentFlexiPage?: string;
  masterLabel?: string;
  description?: string;
  template: XmlTemplate;
  flexiPageRegions?: XmlFlexiPageRegion | XmlFlexiPageRegion[];
}

interface ParsedXml {
  FlexiPage: XmlFlexiPage;
}

// ---------------------------------------------------------------------------
// Transformer
// ---------------------------------------------------------------------------

export class FlexipageToUEMTransformerHelper {
  private readonly parser: XMLParser;

  constructor() {
    const alwaysArray = new Set([
      'flexiPageRegions',
      'itemInstances',
      'componentInstanceProperties',
      'fieldInstanceProperties',
      'criteria',
      'valueListItems',
      'properties',
    ]);

    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '',
      isArray: (name) => alwaysArray.has(name),
    });
  }

  /**
   * Parse a Flexipage XML string and return the equivalent UEM view tree.
   *
   * @throws {Error} If the input is empty, the XML is malformed, or required
   *                 Flexipage elements are missing.
   */
  transform(xmlContent: string): UEMView {
    if (!xmlContent || !xmlContent.trim()) {
      throw new Error('Flexipage XML content is empty or blank');
    }

    let parsed: ParsedXml;
    try {
      parsed = this.parser.parse(xmlContent) as ParsedXml;
    } catch (parseError) {
      const message = parseError instanceof Error ? parseError.message : String(parseError);
      throw new Error(`Failed to parse Flexipage XML: ${message}`);
    }

    const flexiPage = parsed.FlexiPage;

    if (!flexiPage) {
      throw new Error('Invalid Flexipage XML: missing <FlexiPage> root element');
    }
    if (!flexiPage.type) {
      throw new Error('Invalid Flexipage XML: missing <type> element');
    }
    if (!flexiPage.template) {
      throw new Error('Invalid Flexipage XML: missing <template> element');
    }
    if (!flexiPage.template.name) {
      throw new Error('Invalid Flexipage XML: <template> is missing its <name> child element');
    }

    let allRegions: XmlFlexiPageRegion[];
    try {
      allRegions = flexiPage.flexiPageRegions ? this.ensureArray(flexiPage.flexiPageRegions) : [];
    } catch (regionError) {
      const message = regionError instanceof Error ? regionError.message : String(regionError);
      throw new Error(`Failed to read <flexiPageRegions> from Flexipage XML: ${message}`);
    }

    // Index every Facet region by its name so components can look them up
    // when their property values reference a Facet.
    const facetByName = this.buildFacetIndex(allRegions);

    // Track which Facets have already been embedded to prevent double-visits
    const embeddedFacets = new Set<string>();

    let rootView: BlockType;
    try {
      rootView = this.transformTemplate(flexiPage.template);
    } catch (templateError) {
      const message =
        templateError instanceof Error ? templateError.message : String(templateError);
      throw new Error(`Failed to transform <template> in Flexipage XML: ${message}`);
    }

    // Only process top-level Region type regions as direct children of root
    const topLevelRegions = allRegions.filter((r) => !r.type || r.type.toLowerCase() === 'region');

    for (const region of topLevelRegions) {
      try {
        const regionBlock = this.transformRegion(region, facetByName, embeddedFacets);
        rootView.children = rootView.children ?? [];
        rootView.children.push(regionBlock);
      } catch (regionError) {
        const message = regionError instanceof Error ? regionError.message : String(regionError);
        throw new Error(`Failed to transform region "${region.name}" in Flexipage XML: ${message}`);
      }
    }

    return {
      pageType: flexiPage.type,
      masterLabel: flexiPage.masterLabel,
      template: flexiPage.template.name,
      regionCount: topLevelRegions.length,
      description: flexiPage.description,
      sobjectType: flexiPage.sobjectType,
      view: rootView,
    };
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /**
   * <template> → root BlockType
   * Mirrors: templateComponent ← view.getDefinition() + view.getAttributes()
   */
  private transformTemplate(template: XmlTemplate): BlockType {
    const props = template.properties ? this.ensureArray(template.properties) : [];
    return {
      type: 'block',
      definition: this.denormalizeFqn(template.name),
      attributes: this.propertiesToAttributes(props),
      children: [],
    };
  }

  /**
   * <flexiPageRegions> → RegionBlockType
   * Iterates <itemInstances> and converts each nested <componentInstance>.
   */
  private transformRegion(
    region: XmlFlexiPageRegion,
    facetByName: Map<string, XmlFlexiPageRegion>,
    embeddedFacets: Set<string>
  ): RegionBlockType {
    const regionBlock: RegionBlockType = {
      type: 'region',
      name: region.name,
      children: [],
    };

    const items = region.itemInstances ? this.ensureArray(region.itemInstances) : [];

    for (const item of items) {
      if (item?.componentInstance) {
        const child = this.transformComponentInstance(
          item.componentInstance,
          facetByName,
          embeddedFacets
        );
        if (child !== null) {
          regionBlock.children!.push(child);
        }
      } else if (item?.fieldInstance) {
        const child = this.transformFieldInstance(item.fieldInstance);
        if (child !== null) {
          regionBlock.children!.push(child);
        }
      }
    }

    return regionBlock;
  }

  /**
   * <componentInstance> → BlockType | FieldBlockType
   *
   * Mirrors parseChild() from the Java transformer:
   *   - A component whose properties contain a "field" key is a FieldBlockType
   *     (Java writes fieldItem → field; we reverse field → fieldItem)
   *   - All other components are BlockType
   *   - For each property whose *value* is a known Facet region name, that
   *     property is replaced by a RegionBlockType child named after the
   *     property key (this is how Salesforce encodes nested regions).
   */
  private transformComponentInstance(
    instance: XmlComponentInstance,
    facetByName: Map<string, XmlFlexiPageRegion>,
    embeddedFacets: Set<string>
  ): BlockType | FieldBlockType | null {
    if (!instance.componentName) {
      return null;
    }

    const definition = this.denormalizeFqn(instance.componentName);
    const rawProps = instance.componentInstanceProperties
      ? this.ensureArray(instance.componentInstanceProperties)
      : [];

    // Build flat attributes, preserving valueList as string[]
    const attributes: Record<string, unknown> = {};
    for (const prop of rawProps) {
      attributes[prop.name] = this.resolvePropertyValue(prop);
    }

    // ── FieldBlockType detection ────────────────────────────────────────────
    // Java maps FieldBlockType.attributes.fieldItem → FieldComponent.field
    // Reverse: if a "field" attribute is present this is a FieldComponent.
    if ('field' in attributes) {
      const fieldItem = String(attributes['field']);
      const fieldAttrs: Record<string, unknown> = { ...attributes, fieldItem };
      delete fieldAttrs['field'];
      return {
        type: 'field',
        definition,
        attributes: fieldAttrs as { fieldItem: string } & Record<string, unknown>,
      };
    }

    // ── BlockType ───────────────────────────────────────────────────────────
    const block: BlockType = {
      type: 'block',
      definition,
      attributes: {},
      children: [],
    };

    // Walk each property: scalar values stay as attributes; Facet references
    // become RegionBlockType children (with the property key as region name).
    for (const [key, val] of Object.entries(attributes)) {
      if (typeof val === 'string' && facetByName.has(val)) {
        // This property references a Facet region → embed it as a child region
        const facetRegion = facetByName.get(val)!;
        if (!embeddedFacets.has(val)) {
          embeddedFacets.add(val);
          const childRegion = this.transformRegion(
            // Give the region block the property key as its semantic name
            { ...facetRegion, name: key },
            facetByName,
            embeddedFacets
          );
          block.children!.push(childRegion);
        }
        // Property is consumed by the child region; do not add to attributes
      } else {
        block.attributes[key] = val;
      }
    }

    // Preserve <visibilityRule> if present
    if (instance.visibilityRule) {
      block.visibilityRule = this.transformVisibilityRule(instance.visibilityRule);
    }

    return block;
  }

  /**
   * <fieldInstance> → FieldBlockType
   *
   * A <fieldInstance> has no <componentName>; it is identified solely by
   * <fieldItem>.  Extra <fieldInstanceProperties> (e.g. uiBehavior) are
   * carried through as additional attributes.
   *
   * Mirrors the reverse of Java's parseChild(FieldBlockType):
   *   FieldBlockType.attributes.fieldItem  ←  <fieldItem>
   *   FieldBlockType.attributes.*          ←  <fieldInstanceProperties>
   */
  private transformFieldInstance(instance: XmlFieldInstance): FieldBlockType | null {
    if (!instance.fieldItem) {
      return null;
    }

    const props = instance.fieldInstanceProperties
      ? this.ensureArray(instance.fieldInstanceProperties)
      : [];

    const attributes: Record<string, unknown> = { fieldItem: instance.fieldItem };
    for (const prop of props) {
      attributes[prop.name] = prop.value !== undefined ? String(prop.value) : undefined;
    }

    const fieldBlock: FieldBlockType = {
      type: 'field',
      definition: '',
      attributes: attributes as { fieldItem: string } & Record<string, unknown>,
    };

    if (instance.visibilityRule) {
      fieldBlock.visibilityRule = this.transformVisibilityRule(instance.visibilityRule);
    }

    return fieldBlock;
  }

  /**
   * <visibilityRule> → VisibilityRule
   * Normalises the criteria array and preserves booleanFilter.
   */
  private transformVisibilityRule(raw: XmlVisibilityRule): VisibilityRule {
    const criteriaArray = this.ensureArray(raw.criteria ?? []);
    return {
      booleanFilter: raw.booleanFilter,
      criteria: criteriaArray.map((c) => ({
        leftValue: c.leftValue,
        operator: c.operator,
        rightValue: c.rightValue,
      })),
    };
  }

  /**
   * Resolve a single <componentInstanceProperties> entry to a plain JS value.
   *   <value>   → string
   *   <valueList> → string[]  (each <valueListItems><value> entry)
   */
  private resolvePropertyValue(prop: XmlComponentInstanceProperty): unknown {
    if (prop.valueList !== undefined) {
      const items = this.ensureArray(prop.valueList.valueListItems);
      return items.flatMap((item) => this.ensureArray(item.value as string | string[]));
    }
    return prop.value !== undefined ? String(prop.value) : undefined;
  }

  /**
   * Convert a <properties> array into a flat attributes object.
   * Used for <template> properties.
   */
  private propertiesToAttributes(properties: XmlTemplateProperty[]): Record<string, unknown> {
    const attrs: Record<string, unknown> = {};
    for (const prop of properties) {
      attrs[prop.name] = String(prop.value);
    }
    return attrs;
  }

  /**
   * Build a map of   regionName → XmlFlexiPageRegion   for all Facet regions.
   * Used to detect and inline Facet references found in component properties.
   */
  private buildFacetIndex(regions: XmlFlexiPageRegion[]): Map<string, XmlFlexiPageRegion> {
    const map = new Map<string, XmlFlexiPageRegion>();
    for (const region of regions) {
      if (region.type?.toLowerCase() === 'facet') {
        map.set(region.name, region);
      }
    }
    return map;
  }

  /**
   * Reverse of Java's normalizeFqn():  "force:highlightsPanel" → "force/highlightsPanel"
   */
  private denormalizeFqn(definition: string): string {
    if (!definition) {
      return definition;
    }
    return definition.replace(/:/g, '/');
  }

  private ensureArray<T>(value: T | T[]): T[] {
    return Array.isArray(value) ? value : [value];
  }
}
