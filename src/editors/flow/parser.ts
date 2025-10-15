import { XMLParser } from 'fast-xml-parser';
import * as fs from 'fs';
import { SalesforceFlow, FlowMetadata, FlowElement, FlowVariable, FlowChoice } from './types';

/**
 * Parser for Salesforce Flow metadata XML files
 */
export class FlowMetadataParser {
  private parser: XMLParser;

  constructor() {
    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      textNodeName: '#text',
      parseAttributeValue: true,
      parseTagValue: true,
      trimValues: true,
      ignoreDeclaration: true,
      isArray: (name) => {
        // These elements can appear multiple times
        return [
          'actionCalls',
          'assignments',
          'decisions',
          'loops',
          'recordCreates',
          'recordDeletes',
          'recordLookups',
          'recordUpdates',
          'screens',
          'subflows',
          'waits',
          'variables',
          'choices',
          'formulas',
          'textTemplates',
          'constants',
          'processMetadataValues',
          'dynamicChoiceSets',
        ].includes(name);
      },
    });
  }

  /**
   * Parse a Flow metadata file
   * @param filePath Path to the .flow-meta.xml file
   * @returns Parsed flow or null if parsing fails
   */
  public parseFile(filePath: string): SalesforceFlow | null {
    try {
      const xmlContent = fs.readFileSync(filePath, 'utf-8');
      return this.parseXML(xmlContent);
    } catch (error) {
      console.error(`Error parsing Flow metadata file: ${filePath}`, error);
      return null;
    }
  }

  /**
   * Parse Flow metadata from XML string
   * @param xmlContent XML content as string
   * @returns Parsed flow or null if parsing fails
   */
  public parseXML(xmlContent: string): SalesforceFlow | null {
    try {
      const parsed = this.parser.parse(xmlContent);

      if (!parsed.Flow) {
        console.error('Invalid Flow metadata: Missing Flow root element');
        return null;
      }

      const flowData = parsed.Flow;

      // Parse metadata
      const metadata: FlowMetadata = {
        label: flowData.label || 'Unnamed Flow',
        description: flowData.description,
        apiVersion: flowData.apiVersion || '60.0',
        processType: flowData.processType || 'Flow',
        status: flowData.status || 'Draft',
      };

      // Parse elements (all different element types)
      const elements: FlowElement[] = [];
      
      // Collect all element types
      const elementTypes = [
        'actionCalls',
        'assignments',
        'decisions',
        'loops',
        'recordCreates',
        'recordDeletes',
        'recordLookups',
        'recordUpdates',
        'screens',
        'subflows',
        'waits',
      ];

      elementTypes.forEach((type) => {
        if (flowData[type]) {
          const items = Array.isArray(flowData[type]) ? flowData[type] : [flowData[type]];
          items.forEach((item: any) => {
            elements.push({
              name: item.name || '',
              label: item.label || '',
              type: type,
              locationX: item.locationX,
              locationY: item.locationY,
              connector: item.connector?.targetReference,
              defaultConnector: item.defaultConnector?.targetReference,
              rules: this.parseRules(item.rules),
              fields: item.fields,
              inputAssignments: item.inputAssignments,
              filters: item.filters,
              object: item.object,
              description: item.description,
            });
          });
        }
      });

      // Parse variables
      const variables: FlowVariable[] = [];
      if (flowData.variables) {
        const vars = Array.isArray(flowData.variables) ? flowData.variables : [flowData.variables];
        vars.forEach((v: any) => {
          variables.push({
            name: v.name || '',
            label: v.label || '',
            dataType: v.dataType || 'String',
            isInput: v.isInput === true || v.isInput === 'true',
            isOutput: v.isOutput === true || v.isOutput === 'true',
            isCollection: v.isCollection === true || v.isCollection === 'true',
            objectType: v.objectType,
          });
        });
      }

      // Parse choices
      const choices: FlowChoice[] = [];
      if (flowData.choices) {
        const choiceList = Array.isArray(flowData.choices) ? flowData.choices : [flowData.choices];
        choiceList.forEach((c: any) => {
          choices.push({
            name: c.name || '',
            choiceText: c.choiceText || '',
            dataType: c.dataType || 'String',
            value: c.value?.stringValue || c.value?.numberValue || c.value?.booleanValue || '',
          });
        });
      }

      return {
        metadata,
        elements,
        variables,
        choices,
        startElement: flowData.start?.targetReference || flowData.startElementReference,
      };
    } catch (error) {
      console.error('Error parsing Flow metadata XML:', error);
      return null;
    }
  }

  /**
   * Parse flow rules from decision elements
   */
  private parseRules(rulesData: any): any[] {
    if (!rulesData) {
      return [];
    }

    const rulesList = Array.isArray(rulesData) ? rulesData : [rulesData];
    return rulesList.map((rule: any) => ({
      name: rule.name || '',
      label: rule.label || '',
      connector: rule.connector?.targetReference,
      conditions: rule.conditions,
    }));
  }
}

