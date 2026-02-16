/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import { SalesforceObject, SalesforceRelationship } from '../types/SalesforceObjectMetadata.js';

export class DiagramGeneratorService {
  /**
   * Generate Mermaid Class diagram from Salesforce objects (user-friendly view)
   * @param objects All parsed Salesforce objects
   * @param _highlightedObject The object currently being viewed (to highlight)
   */
  public generateMermaidClassDiagram(
    objects: SalesforceObject[],
    _highlightedObject?: string
  ): string {
    let mermaid = 'classDiagram\n';

    // Add each object as a class with its fields
    objects.forEach((obj) => {
      const className = this.sanitizeForMermaid(obj.name);
      mermaid += `    class ${className} {\n`;

      // Add fields with types
      if (obj.fields && obj.fields.length > 0) {
        const fieldsToShow = obj.fields.slice(0, 8); // Limit to 8 fields for readability
        fieldsToShow.forEach((field) => {
          const fieldType = this.getSimplifiedType(field.type);
          const fieldName = field.fullName.replace(/__c$/, ''); // Remove __c for readability
          const required = field.required ? '+' : '-'; // + for required, - for optional
          mermaid += `        ${required}${fieldName} ${fieldType}\n`;
        });

        if (obj.fields.length > 8) {
          mermaid += `        +more_fields (${obj.fields.length - 8})\n`;
        }
      } else {
        mermaid += `        +id String\n`;
      }

      mermaid += `    }\n`;
    });

    // Add relationships
    const relationships = this.getAllRelationships(objects);
    relationships.forEach((rel) => {
      const fromObj = this.sanitizeForMermaid(rel.fromObject);
      const toObj = this.sanitizeForMermaid(rel.toObject);
      const fieldName = rel.fieldName.replace(/__c$/, '');

      // Determine relationship type
      if (rel.type === 'MasterDetail') {
        mermaid += `    ${toObj} "1" *-- "many" ${fromObj} : ${fieldName}\n`;
      } else {
        mermaid += `    ${toObj} "1" o-- "0..many" ${fromObj} : ${fieldName}\n`;
      }
    });

    return mermaid;
  }

  /**
   * Simplify field types for better readability
   */
  private getSimplifiedType(type: string): string {
    const typeMap: { [key: string]: string } = {
      MasterDetail: 'Relationship',
      Lookup: 'Relationship',
      Text: 'Text',
      LongTextArea: 'Long Text',
      Number: 'Number',
      Currency: 'Currency',
      Date: 'Date',
      DateTime: 'Date/Time',
      Checkbox: 'Boolean',
      Picklist: 'Picklist',
      Email: 'Email',
      Phone: 'Phone',
      Url: 'URL',
    };

    return typeMap[type] || type;
  }

  /**
   * Generate Mermaid ERD diagram from Salesforce objects
   * @param objects All parsed Salesforce objects
   * @param _highlightedObject The object currently being viewed (to highlight)
   */
  public generateMermaidERD(objects: SalesforceObject[], _highlightedObject?: string): string {
    const relationships = this.getAllRelationships(objects);
    const objectNames = objects.map((obj) => obj.name);

    let mermaid = 'erDiagram\n';

    objectNames.forEach((objName) => {
      const displayName = this.sanitizeForMermaid(objName);
      mermaid += `    ${displayName}\n`;
    });

    // Then add relationships with cardinality (if any)
    if (relationships.length > 0) {
      const addedRelationships = new Set<string>();

      relationships.forEach((rel) => {
        const fromObj = this.sanitizeForMermaid(rel.fromObject);
        const toObj = this.sanitizeForMermaid(rel.toObject);
        const relKey = `${fromObj}-${toObj}-${rel.fieldName}`;

        // Avoid duplicate relationships
        if (addedRelationships.has(relKey)) {
          return;
        }
        addedRelationships.add(relKey);

        // Determine cardinality based on relationship type
        let cardinality: string;
        if (rel.type === 'MasterDetail') {
          // fromObject (child) }|--|| toObject (parent)
          // Child many-to-one parent (required)
          cardinality = '}|--||';
        } else {
          // Lookup: fromObject (child) }o--|| toObject (parent)
          // Child many-to-one parent (optional)
          cardinality = '}o--||';
        }

        const label = `"${rel.type}: ${rel.fieldName}"`;
        mermaid += `    ${fromObj} ${cardinality} ${toObj} : ${label}\n`;
      });
    }

    return mermaid;
  }

  /**
   * Collect all relationships from all objects
   */
  public getAllRelationships(objects: SalesforceObject[]): SalesforceRelationship[] {
    const allRelationships: SalesforceRelationship[] = [];

    objects.forEach((obj) => {
      allRelationships.push(...obj.relationships);
    });

    return allRelationships;
  }

  /**
   * Sanitize object names for Mermaid (keep __c, only remove truly invalid chars)
   */
  public sanitizeForMermaid(name: string): string {
    // Keep __c suffix, only replace truly problematic characters
    // Mermaid accepts alphanumeric and underscores
    return name.replace(/[^a-zA-Z0-9_]/g, '_');
  }
}
