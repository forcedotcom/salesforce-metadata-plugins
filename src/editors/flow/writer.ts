import { SalesforceFlow } from './types';

/**
 * Writer for Flow metadata XML files
 * Note: This is a simplified writer that focuses on metadata properties.
 * For full flow editing, a more comprehensive writer would be needed.
 */
export class FlowMetadataWriter {
  /**
   * Generate XML from Flow metadata
   * Note: This preserves the existing flow elements and only updates metadata fields
   * @param flow The flow metadata
   * @param originalXml The original XML to preserve structure
   * @returns XML string
   */
  public updateMetadata(flow: SalesforceFlow, originalXml: string): string {
    // For this simplified version, we'll parse the original XML and update metadata fields
    // A production implementation would need full XML manipulation
    
    let updatedXml = originalXml;

    // Update label
    updatedXml = this.updateXmlTag(updatedXml, 'label', flow.metadata.label);

    // Update description
    if (flow.metadata.description) {
      updatedXml = this.updateOrAddXmlTag(updatedXml, 'description', flow.metadata.description);
    }

    // Update apiVersion
    updatedXml = this.updateXmlTag(updatedXml, 'apiVersion', flow.metadata.apiVersion);

    // Update processType
    updatedXml = this.updateXmlTag(updatedXml, 'processType', flow.metadata.processType);

    // Update status
    updatedXml = this.updateXmlTag(updatedXml, 'status', flow.metadata.status);

    return updatedXml;
  }

  /**
   * Update an XML tag value
   */
  private updateXmlTag(xml: string, tagName: string, newValue: string): string {
    const regex = new RegExp(`(<${tagName}>)[^<]*(</$ {tagName}>)`, 'g');
    return xml.replace(regex, `$1${this.escapeXml(newValue)}$2`);
  }

  /**
   * Update or add an XML tag
   */
  private updateOrAddXmlTag(xml: string, tagName: string, newValue: string): string {
    const regex = new RegExp(`<${tagName}>.*?</${tagName}>`, 's');
    
    if (regex.test(xml)) {
      // Tag exists, update it
      return xml.replace(regex, `<${tagName}>${this.escapeXml(newValue)}</${tagName}>`);
    } else {
      // Tag doesn't exist, add it after apiVersion
      const insertRegex = /(<apiVersion>.*?<\/apiVersion>)/s;
      return xml.replace(
        insertRegex,
        `$1\n    <${tagName}>${this.escapeXml(newValue)}</${tagName}>`
      );
    }
  }

  /**
   * Escape XML special characters
   */
  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Generate complete XML from scratch (for new flows)
   * @param flow The flow metadata
   * @returns XML string
   */
  public generateXML(flow: SalesforceFlow): string {
    const lines: string[] = [];

    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push('<Flow xmlns="http://soap.sforce.com/2006/04/metadata">');
    lines.push(`    <apiVersion>${flow.metadata.apiVersion}</apiVersion>`);
    
    if (flow.metadata.description) {
      lines.push(`    <description>${this.escapeXml(flow.metadata.description)}</description>`);
    }

    lines.push(`    <label>${this.escapeXml(flow.metadata.label)}</label>`);
    lines.push(`    <processType>${flow.metadata.processType}</processType>`);
    
    if (flow.startElement) {
      lines.push(`    <startElementReference>${flow.startElement}</startElementReference>`);
    }
    
    lines.push(`    <status>${flow.metadata.status}</status>`);
    lines.push('</Flow>');

    return lines.join('\n');
  }
}

