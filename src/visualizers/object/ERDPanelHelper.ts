import { SalesforceObject } from './types/SalesforceObjectMetadata';
import { DiagramGeneratorHelper } from './DiagramGeneratorHelper';

export class ERDPanelHelper {
  private diagramGenerator: DiagramGeneratorHelper;

  constructor() {
    this.diagramGenerator = new DiagramGeneratorHelper();
  }

  /**
   * Generate ERD view HTML for Salesforce objects
   * This method wraps the DiagramGeneratorHelper and calls its generateHTML method
   */
  public generateERDView(objects: SalesforceObject[], highlightedObject?: string): string {
    // Call the diagram generator's generateHTML method which contains the full implementation
    return this.diagramGenerator.generateHTML('', objects, highlightedObject);
  }
}
