/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * FlexiPage Parser
 *
 * Parses Salesforce .flexipage-meta.xml files into structured metadata.
 */

import {
  IMetadataParser,
  ValidationResult,
  IPlatformContext,
  ILogger,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import { UemMetadata } from '../../shared/uem/types/UemMetadata.js';
import { transformerRegistry } from '../../shared/uem/transformer/TransformerRegistry.js';

/**
 * FlexiPage Parser
 *
 * Parses Salesforce .flexipage-meta.xml files and transforms them to UEM format using registered transformers.
 */
export class FlexipageParser implements IMetadataParser<UemMetadata> {
  private platformContext?: IPlatformContext;

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  validate?(data: UemMetadata): ValidationResult {
    return {
      valid: true,
      errors: [],
      warnings: (data.metadata.warnings || []).map((w) => w.message),
    };
  }

  /** Parse a Salesforce FlexiPage XML file and transform to UEM format */
  async parse(filePath: string, versionInfo: VersionInfo): Promise<UemMetadata> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('FlexipageParser not initialized with platform context')
        .build();
    }

    // Create child logger for this component
    const logger = this.platformContext.logger.createChild('FlexipageParser');
    logger.info(`Parsing flexipage file: ${filePath}`);
    const apiVersion = versionInfo.sourceApiVersion || versionInfo.packageVersion || 'Unknown';
    const source = versionInfo.sourceApiVersion
      ? 'sfdx-project.json'
      : versionInfo.packageVersion
        ? 'package.xml'
        : 'Unknown';
    logger.debug(`Using API version: ${apiVersion} (source: ${source})`);

    try {
      // Read the XML file content
      const readResult = await this.platformContext.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        throw new Error(`Failed to read file: ${readResult.error?.message || 'Unknown error'}`);
      }

      const xmlContent = readResult.data;

      // Get the transformer for this file
      const transformer = transformerRegistry.getTransformer(filePath);
      if (!transformer) {
        throw new Error(`No transformer registered for file: ${filePath}`);
      }

      // Transform XML to UEM
      logger.info('Transforming Flexipage XML to UEM format...');
      const { fragment, metadata } = await transformer.transform(xmlContent, filePath);

      // Extract name from file path
      const metadataResult = await this.platformContext.fileSystem.getMetadata(filePath);
      const fileName =
        metadataResult.success && metadataResult.data
          ? metadataResult.data.fileName
          : filePath.split('/').pop() || 'unknown';
      const name = fileName.replace('.flexipage-meta.xml', '');

      logger.info(`Successfully transformed Flexipage to UEM: ${name}`);

      return {
        filePath,
        name,
        fragment,
        metadata,
      };
    } catch (error) {
      logger.error(`Error parsing/transforming ${filePath}:`, error);
      throw error;
    }
  }

  /** Check if a file is a Salesforce FlexiPage file */
  public isFlexipageFile(filePath: string): boolean {
    return filePath.endsWith('.flexipage-meta.xml');
  }

  /** Parse a Salesforce FlexiPage XML file into a structured model */
  public async parseFlexipageFile(
    filePath: string,
    platformContext: IPlatformContext,
    logger: ILogger
  ): Promise<SalesforceFlexipage> {
    try {
      const readResult = await this.platformContext!.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        const msg = readResult.error?.message ?? 'Unknown error';
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Failed to read file: ${msg}`)
          .context({ filePath })
          .build();
      }

      const xmlContent = readResult.data;
      // Use the SDK's XML parser for consistent parsing
      const result = this.xmlParser.parse(xmlContent);
      const flexi = result.FlexiPage || result.flexipage || result.flexiPage;
      if (!flexi) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Parsing)
          .message('Invalid FlexiPage XML: Root FlexiPage element not found')
          .context({ filePath })
          .build();
      }

      const metadata: FlexipageMetadata = {
        label: flexi.label || flexi.masterLabel || 'Untitled FlexiPage',
        masterLabel: flexi.masterLabel || flexi.label || 'Untitled FlexiPage',
        type: flexi.type || flexi.flexiPageType || 'FlexiPage',
        apiVersion: flexi.apiVersion || '61.0',
        template: this.parseTemplate(flexi.template || flexi.templateName || {}),
        sobjectType: flexi.sobjectType,
        flexiPageRegions: [],
      };

      const regions: FlexipageRegion[] = this.parseRegions(flexi);
      metadata.flexiPageRegions = regions;

      logger.info(`Successfully parsed FlexiPage: ${metadata.label}`);
      return { metadata, regions };
    } catch (error) {
      logger.error('Error parsing FlexiPage file:', error);
      const msg = error instanceof Error ? error.message : String(error);
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message(`Failed to parse FlexiPage file: ${msg}`)
        .context({ filePath })
        .build();
    }
  }

  private parseRegions(flexi: any): FlexipageRegion[] {
    const regions: FlexipageRegion[] = [];

    // Common containers that may hold region definitions
    // Examples seen in the wild:
    // - flexiPageRegions.flexiPageRegion
    // - regions.region
    // - region (direct)
    // Normalize to an array of raw region nodes, then map
    let rawRegions: any[] = [];

    const candidateContainers = [
      flexi.flexiPageRegions?.flexiPageRegion || flexi.flexiPageRegions,
      flexi.regions?.region || flexi.regions,
      flexi.region,
    ].filter(Boolean);

    if (candidateContainers.length > 0) {
      const first = candidateContainers[0];
      rawRegions = Array.isArray(first) ? first : [first];
    }

    rawRegions.forEach((raw: any) => {
      const regionName = raw.name || raw.regionName || raw.id || 'Region';
      const mode = raw.mode;
      const type = raw.type || raw.regionType || '';

      const componentInstances: FlexipageComponent[] = this.parseRegionComponents(raw);
      const itemInstances: ItemInstance[] = this.parseRegionItemInstances(raw);

      regions.push({
        name: regionName,
        mode,
        type,
        itemInstances,
        componentInstances,
      });
    });

    return regions;
  }

  private parseRegionComponents(region: any): FlexipageComponent[] {
    const components: FlexipageComponent[] = [];

    // Components may be under componentInstances, components, or items
    // Each item might directly be a componentInstance or wrap it
    let rawItems: any[] = [];
    const containers = [
      region.componentInstances?.componentInstance || region.componentInstances,
      region.components?.component || region.components,
      region.items?.item || region.items,
    ].filter(Boolean);

    if (containers.length > 0) {
      const first = containers[0];
      rawItems = Array.isArray(first) ? first : [first];
    }

    rawItems.forEach((ri: any) => {
      const comp = ri.componentInstance || ri.component || ri;
      const componentName = comp.componentName || comp.name || comp.component || '';
      const identifier = comp.identifier || comp.id || comp.componentId || componentName;
      const componentInstanceProperties = this.parseComponentProperties(comp);
      const visibility = this.parseComponentVisibility(comp);
      components.push({ componentName, identifier, componentInstanceProperties, visibility });
    });

    return components;
  }

  private parseComponentProperties(comp: any): ComponentInstanceProperty[] {
    const props: ComponentInstanceProperty[] = [];

    // Known shapes:
    // - componentInstanceProperties.componentInstanceProperty[] with name/value
    // - properties.nameValuePair[] with name/value
    // - properties.property[] or properties[] with key/value
    const pairs =
      comp.componentInstanceProperties?.componentInstanceProperty ||
      comp.componentInstanceProperties ||
      comp.properties?.nameValuePair ||
      comp.properties?.property ||
      comp.properties ||
      [];

    const arr = Array.isArray(pairs) ? pairs : [pairs];
    arr.forEach((p: any) => {
      if (!p) {
        return;
      }
      const name = p.name || p.key || p.propertyName || '';
      const type = p.type || p.valueType || undefined;
      const value = this.extractTextValue(
        p.value?.stringValue || p.value?.value || p.value || p.propertyValue || p.defaultValue || ''
      );
      if (name || value) {
        props.push({
          name: String(name),
          type: type ? String(type) : undefined,
          value: String(value),
        });
      }
    });

    return props;
  }

  private extractTextValue(value: any): string {
    if (!value) {
      return '';
    }
    if (typeof value === 'string') {
      return value;
    }
    if (typeof value === 'object') {
      if (value.value) {
        return String(value.value);
      }
      if (value._) {
        return String(value._);
      }
    }
    return String(value);
  }

  private parseTemplate(templateData: any): FlexiPageTemplate {
    if (!templateData) {
      return { name: '', properties: [] };
    }
    const name =
      typeof templateData === 'string'
        ? templateData
        : templateData.name || templateData.templateName || '';
    const properties = this.parseComponentProperties(
      templateData.properties || templateData.templateProperties || []
    );
    return { name, properties };
  }

  private parseRegionItemInstances(region: any): ItemInstance[] {
    const items: ItemInstance[] = [];
    const container =
      region.itemInstances?.itemInstance ||
      region.itemInstances ||
      region.items?.item ||
      region.items;
    if (!container) {
      return items;
    }
    const arr = Array.isArray(container) ? container : [container];
    arr.forEach((it: any) => {
      let componentInstance: FlexipageComponent | undefined = undefined;
      let fieldInstance: FieldInstance | undefined = undefined;

      if (it.componentInstance) {
        const comp = it.componentInstance;
        componentInstance = {
          componentName: comp.componentName || comp.name || comp.component || '',
          identifier: comp.identifier || comp.id || comp.componentId || comp.componentName || '',
          componentInstanceProperties: this.parseComponentProperties(comp),
          visibility: this.parseComponentVisibility(comp),
        };
      }

      if (it.fieldInstance) {
        const fi = it.fieldInstance;
        const fieldInstanceProperties = this.parseFieldInstanceProperties(
          fi.fieldInstanceProperties || fi.properties || []
        );
        fieldInstance = {
          fieldInstanceProperties,
          fieldItem: fi.fieldItem || fi.field || '',
          identifier: fi.identifier || fi.id || '',
        };
      }

      items.push({
        componentInstance: componentInstance as any,
        fieldInstance: fieldInstance as any,
      });
    });
    return items;
  }

  private parseFieldInstanceProperties(data: any): FieldInstanceProperty[] {
    const props: FieldInstanceProperty[] = [];
    const pairs = data?.fieldInstanceProperty || data || [];
    const arr = Array.isArray(pairs) ? pairs : [pairs];
    arr.forEach((p: any) => {
      if (!p) {
        return;
      }
      const name = p.name || p.key || '';
      const value = this.extractTextValue(
        p.value?.stringValue || p.value?.value || p.value || p.defaultValue || ''
      );
      if (name || value) {
        props.push({ name: String(name), value: String(value) });
      }
    });
    return props;
  }

  private parseComponentVisibility(comp: any): FlexipageVisibility | undefined {
    const vr = comp.visibilityRule || comp.componentVisibility || comp.componentVisibilityRule;
    if (!vr) {
      return undefined;
    }

    const conditionsContainer = vr.conditions?.condition || vr.conditions || vr.condition || [];
    const conditionsArr = Array.isArray(conditionsContainer)
      ? conditionsContainer
      : [conditionsContainer];
    const conditions: FlexipageVisibilityCondition[] = conditionsArr
      .filter(Boolean)
      .map((c: any) => ({
        leftValue: this.extractTextValue(
          c.leftValue || c.leftValueReference || c.left || c.field || ''
        ),
        operator: c.operator || '',
        rightValue: this.extractTextValue(c.rightValue || c.value?.stringValue || c.value || ''),
      }));

    const logic = vr.conditionLogic || vr.booleanFilter || vr.logic;
    return { conditionLogic: logic, conditions };
  }
}
