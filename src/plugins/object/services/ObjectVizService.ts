/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import { SalesforceObject } from '../types/SalesforceObjectMetadata';
import { DiagramGeneratorService } from './DiagramGeneratorService';

export class ObjectVizService {
  private diagramGenerator: DiagramGeneratorService;

  constructor() {
    this.diagramGenerator = new DiagramGeneratorService();
  }

  /**
   * Generate ERD view HTML for Salesforce objects (backward compatibility)
   * This method wraps the DiagramGeneratorService and calls its generateHTML method
   */
  public generateERDView(objects: SalesforceObject[], highlightedObject?: string): string {
    // Call the diagram generator's generateHTML method which contains the full implementation
    return this.diagramGenerator.generateHTML('', objects, highlightedObject);
  }

  /**
   * Generate only the HTML content (no styles, scripts, or document structure)
   */
  public generateContent(objects: SalesforceObject[], highlightedObject?: string): string {
    return this.diagramGenerator.generateContent('', objects, highlightedObject);
  }

  /**
   * Get CSS styles for the visualization
   */
  public getStyles(): string {
    return this.diagramGenerator.getStyles();
  }

  /**
   * Get JavaScript for interactivity
   */
  public getScripts(objects: SalesforceObject[], highlightedObject?: string): string {
    return this.diagramGenerator.getScripts(objects, highlightedObject);
  }
}
