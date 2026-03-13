/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Parser
 *
 * Parses Salesforce .flow-meta.xml files into structured metadata.
 */

import {
  IMetadataParser,
  ValidationResult,
  SalesforceXMLParser,
  IPlatformContext,
  ILogger,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import {
  FlowElement,
  FlowRule,
  FlowVariable,
  FlowChoice,
  FlowMetadata,
  SalesforceFlow,
} from './types/FlowMetadata.js';

export class FlowParser implements IMetadataParser<SalesforceFlow> {
  private platformContext?: IPlatformContext;
  private debugEnabled = false;

  readonly xmlParser = new SalesforceXMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
    parseAttributeValue: true,
    trimValues: true,
    parseTrueNumberOnly: false, // Keep strings as strings for Flow
    cdataPropName: '__cdata', // Handle CDATA sections
  });

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  /**
   * Set debug logging enabled/disabled (called by visualizer during initialize)
   */
  setDebugEnabled(enabled: boolean): void {
    this.debugEnabled = enabled;
  }

  validate?(_data: SalesforceFlow): ValidationResult {
    return {
      valid: true,
    } as ValidationResult;
  }

  /** Check if a file is a Salesforce Flow file */
  isFlowFile(filePath: string): boolean {
    return filePath.endsWith('.flow-meta.xml');
  }

  /** Parse a Salesforce Flow XML file - main entry point for SDK */
  async parse(filePath: string, versionInfo: VersionInfo): Promise<SalesforceFlow> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('FlowParser not initialized with platform context')
        .build();
    }

    // Create child logger for this component
    const logger = this.platformContext.logger.createChild('FlowParser');
    if (this.debugEnabled) {
      logger.info(`Parsing flow file: ${filePath}`);
    }
    const apiVersion = versionInfo.sourceApiVersion || versionInfo.packageVersion || 'Unknown';
    const source = versionInfo.sourceApiVersion
      ? 'sfdx-project.json'
      : versionInfo.packageVersion
        ? 'package.xml'
        : 'Unknown';
    if (this.debugEnabled) {
      logger.debug(`Using API version: ${apiVersion} (source: ${source})`);
    }
    // TODO: Implement version-specific parsing for Flow metadata
    return this.parseFlowFile(filePath, this.platformContext, logger);
  }

  /**
   * Comprehensive flow XML preprocessing
   * Combines all flow-specific preprocessing logic in one place
   */
  private preprocessFlowXml(xmlContent: string): string {
    let processedContent = xmlContent;

    // 1. Handle HTML content in text fields (from SDK flow logic)
    processedContent = processedContent.replace(
      /<text>([^<]*<[^>]+>[^<]*)<\/text>/gi,
      (match, content) => {
        if (content.includes('<![CDATA[')) {
          return match; // Already has CDATA
        }
        return `<text><![CDATA[${content}]]></text>`;
      }
    );

    // 2. Handle problematic tags with HTML or special characters
    const tagsToProtect = [
      'fieldText',
      'errorMessage',
      'helpText',
      'description',
      'formulaExpression',
      'stringValue',
      'label',
      'choiceText',
    ];

    tagsToProtect.forEach((tagName) => {
      const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'g');

      processedContent = processedContent.replace(regex, (match, content) => {
        const openTagMatch = match.match(new RegExp(`<${tagName}(?:\\s[^>]*)?>`));
        const openTag = openTagMatch ? openTagMatch[0] : `<${tagName}>`;

        // Skip if empty or already wrapped in CDATA
        if (
          !content ||
          !content.trim() ||
          (content.trim().startsWith('<![CDATA[') && content.trim().endsWith(']]>'))
        ) {
          return match;
        }

        try {
          const escapedContent = content.replace(/\]\]>/g, ']]]]><![CDATA[>');
          return `${openTag}<![CDATA[${escapedContent}]]></${tagName}>`;
        } catch {
          return match;
        }
      });
    });

    return processedContent;
  }

  /**
   * Parse a Salesforce Flow XML file
   */
  async parseFlowFile(
    filePath: string,
    platformContext: IPlatformContext,
    logger: ILogger
  ): Promise<SalesforceFlow> {
    try {
      if (this.debugEnabled) {
        logger.info('Reading flow file:', filePath);
      }
      const readResult = await this.platformContext!.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        const msg = readResult.error?.message ?? 'Unknown error';
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Failed to read file: ${msg}`)
          .context({ filePath })
          .build();
      }

      let xmlContent = readResult.data;

      if (this.debugEnabled) {
        logger.debug('Preprocessing XML for Flow-specific content...');
      }
      // Apply comprehensive Flow-specific preprocessing
      xmlContent = this.preprocessFlowXml(xmlContent);

      if (this.debugEnabled) {
        logger.debug('Parsing XML with Flow-configured parser...');
      }

      // Use the flow-configured XML parser
      const result = this.xmlParser.parse(xmlContent);
      if (this.debugEnabled) {
        logger.debug('XML parsed successfully');
      }

      const flow = result.Flow;

      // Parse metadata
      const metadata: FlowMetadata = {
        label: this.extractTextValue(flow.label) || 'Untitled Flow',
        description: this.extractTextValue(flow.description) || '',
        apiVersion: flow.apiVersion || '61.0',
        processType: flow.processType || 'Flow',
        status: flow.status || 'Draft',
      };

      // Parse variables
      const variables = this.parseVariables(flow.variables);

      // Parse choices
      const choices = this.parseChoices(flow.choices);

      // Parse elements
      const elements = this.parseElements(flow);

      // Get start element
      const startElement = flow.start?.connector?.targetReference || null;

      return {
        metadata,
        elements,
        variables,
        choices,
        startElement,
      };
    } catch (error) {
      logger.error('Error parsing flow file:', error);
      const msg = error instanceof Error ? error.message : String(error);
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message(`Failed to parse flow file: ${msg}`)
        .context({ filePath })
        .build();
    }
  }

  /**
   * Parse flow variables
   */
  private parseVariables(variablesData: any): FlowVariable[] {
    if (!variablesData) {
      return [];
    }

    const varArray = Array.isArray(variablesData) ? variablesData : [variablesData];

    return varArray.map((v: any) => ({
      name: v.name || '',
      label: this.extractTextValue(v.label) || v.name || '',
      dataType: v.dataType || 'String',
      isInput: v.isInput === 'true' || v.isInput === true,
      isOutput: v.isOutput === 'true' || v.isOutput === true,
      isCollection: v.isCollection === 'true' || v.isCollection === true,
      objectType: v.objectType,
    }));
  }

  /**
   * Parse flow choices
   */
  private parseChoices(choicesData: any): FlowChoice[] {
    if (!choicesData) {
      return [];
    }

    const choiceArray = Array.isArray(choicesData) ? choicesData : [choicesData];

    return choiceArray.map((c: any) => ({
      name: c.name || '',
      choiceText: this.extractTextValue(c.choiceText) || '',
      dataType: c.dataType || 'String',
      value: this.extractTextValue(c.value?.stringValue || c.value) || '',
    }));
  }

  /**
   * Parse all flow elements
   */
  private parseElements(flow: any): FlowElement[] {
    const elements: FlowElement[] = [];

    // Parse start element
    if (flow.start) {
      elements.push({
        name: 'START',
        label: 'Start',
        type: 'start',
        locationX: parseInt(flow.start.locationX) || 0,
        locationY: parseInt(flow.start.locationY) || 0,
        connector: flow.start.connector?.targetReference,
      });
    }

    // Parse screens
    if (flow.screens) {
      const screens = Array.isArray(flow.screens) ? flow.screens : [flow.screens];
      screens.forEach((screen: any) => {
        elements.push({
          name: screen.name,
          label: this.extractTextValue(screen.label) || screen.name,
          type: 'screen',
          locationX: parseInt(screen.locationX) || 0,
          locationY: parseInt(screen.locationY) || 0,
          connector: screen.connector?.targetReference,
          fields: this.parseFields(screen.fields),
          description: this.extractTextValue(screen.description) || '',
        });
      });
    }

    // Parse decisions
    if (flow.decisions) {
      const decisions = Array.isArray(flow.decisions) ? flow.decisions : [flow.decisions];
      decisions.forEach((decision: any) => {
        const rules = this.parseDecisionRules(decision.rules);
        elements.push({
          name: decision.name,
          label: this.extractTextValue(decision.label) || decision.name,
          type: 'decision',
          locationX: parseInt(decision.locationX) || 0,
          locationY: parseInt(decision.locationY) || 0,
          defaultConnector:
            decision.defaultConnector?.targetReference || decision.defaultConnectorLabel,
          rules,
          description: this.extractTextValue(decision.description) || '',
        });
      });
    }

    // Parse record creates
    if (flow.recordCreates) {
      const creates = Array.isArray(flow.recordCreates) ? flow.recordCreates : [flow.recordCreates];
      creates.forEach((create: any) => {
        elements.push({
          name: create.name,
          label: this.extractTextValue(create.label) || create.name,
          type: 'recordCreate',
          locationX: parseInt(create.locationX) || 0,
          locationY: parseInt(create.locationY) || 0,
          connector: create.connector?.targetReference,
          inputAssignments: this.parseInputAssignments(create.inputAssignments),
          object: create.object || '',
          description: this.extractTextValue(create.description) || '',
        });
      });
    }

    // Parse record updates
    if (flow.recordUpdates) {
      const updates = Array.isArray(flow.recordUpdates) ? flow.recordUpdates : [flow.recordUpdates];
      updates.forEach((update: any) => {
        elements.push({
          name: update.name,
          label: this.extractTextValue(update.label) || update.name,
          type: 'recordUpdate',
          locationX: parseInt(update.locationX) || 0,
          locationY: parseInt(update.locationY) || 0,
          connector: update.connector?.targetReference,
          inputAssignments: this.parseInputAssignments(update.inputAssignments),
          filters: this.parseFilters(update.filters),
          object: update.object || '',
          description: this.extractTextValue(update.description) || '',
        });
      });
    }

    // Parse record lookups
    if (flow.recordLookups) {
      const lookups = Array.isArray(flow.recordLookups) ? flow.recordLookups : [flow.recordLookups];
      lookups.forEach((lookup: any) => {
        elements.push({
          name: lookup.name,
          label: this.extractTextValue(lookup.label) || lookup.name,
          type: 'recordLookup',
          locationX: parseInt(lookup.locationX) || 0,
          locationY: parseInt(lookup.locationY) || 0,
          connector: lookup.connector?.targetReference,
          filters: this.parseFilters(lookup.filters),
          object: lookup.object || '',
          description: this.extractTextValue(lookup.description) || '',
        });
      });
    }

    // Parse assignments
    if (flow.assignments) {
      const assignments = Array.isArray(flow.assignments) ? flow.assignments : [flow.assignments];
      assignments.forEach((assignment: any) => {
        elements.push({
          name: assignment.name,
          label: this.extractTextValue(assignment.label) || assignment.name,
          type: 'assignment',
          locationX: parseInt(assignment.locationX) || 0,
          locationY: parseInt(assignment.locationY) || 0,
          connector: assignment.connector?.targetReference,
        });
      });
    }

    return elements;
  }

  /**
   * Parse screen fields
   */
  private parseFields(fieldsData: any): any[] {
    if (!fieldsData) {
      return [];
    }
    const fieldArray = Array.isArray(fieldsData) ? fieldsData : [fieldsData];
    return fieldArray.map((f: any) => {
      // Handle fieldText which might be wrapped in CDATA or have nested structure
      const fieldText = this.extractTextValue(f.fieldText) || this.extractTextValue(f.label) || '';

      return {
        name: f.name || '',
        fieldText: fieldText,
        fieldType: f.fieldType || '',
        isRequired: f.isRequired === 'true' || f.isRequired === true,
      };
    });
  }

  /**
   * Extract text value from potentially nested or CDATA-wrapped content
   */
  private extractTextValue(value: any): string {
    if (!value) {
      return '';
    }

    // If it's already a string, return it
    if (typeof value === 'string') {
      return value;
    }

    // If it's an object with CDATA or nested properties
    if (typeof value === 'object') {
      // Handle __cdata property (from XML parser CDATA handling)
      if (value.__cdata !== undefined) {
        return String(value.__cdata);
      }
      // Handle value property (CDATA or nested)
      if (value.value !== undefined) {
        return String(value.value);
      }
      // Handle _ property (alternative text node name)
      if (value._ !== undefined) {
        return String(value._);
      }
      // Handle #text property (text node name from XML parser)
      if (value['#text'] !== undefined) {
        return String(value['#text']);
      }
    }

    // Fallback to string conversion
    return String(value);
  }

  /**
   * Parse decision rules
   */
  private parseDecisionRules(rulesData: any): FlowRule[] {
    if (!rulesData) {
      return [];
    }

    const ruleArray = Array.isArray(rulesData) ? rulesData : [rulesData];

    return ruleArray.map((r: any) => ({
      name: r.name || '',
      label: this.extractTextValue(r.label) || r.name || '',
      connector: r.connector?.targetReference,
      conditions: this.parseConditions(r.conditions),
    }));
  }

  /**
   * Parse conditions
   */
  private parseConditions(conditionsData: any): any[] {
    if (!conditionsData) {
      return [];
    }
    const condArray = Array.isArray(conditionsData) ? conditionsData : [conditionsData];
    return condArray.map((c: any) => ({
      leftValueReference: c.leftValueReference || '',
      operator: c.operator || '',
      rightValue: this.extractTextValue(c.rightValue?.stringValue || c.rightValue),
    }));
  }

  /**
   * Parse input assignments
   */
  private parseInputAssignments(assignmentsData: any): any[] {
    if (!assignmentsData) {
      return [];
    }
    const assignArray = Array.isArray(assignmentsData) ? assignmentsData : [assignmentsData];
    return assignArray.map((a: any) => ({
      field: a.field || '',
      value: this.extractTextValue(a.value?.elementReference || a.value?.stringValue || a.value),
    }));
  }

  /**
   * Parse filters
   */
  private parseFilters(filtersData: any): any[] {
    if (!filtersData) {
      return [];
    }
    const filterArray = Array.isArray(filtersData) ? filtersData : [filtersData];
    return filterArray.map((f: any) => ({
      field: f.field || '',
      operator: f.operator || '',
      value: this.extractTextValue(f.value?.elementReference || f.value?.stringValue || f.value),
    }));
  }
}
