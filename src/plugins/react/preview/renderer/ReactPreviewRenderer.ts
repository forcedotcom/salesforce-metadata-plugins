/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * React Preview Renderer
 *
 * Renders React component preview by embedding localhost dev server in iframe
 * Maintained by the React Preview Team.
 *
 * @author React Preview Team
 */

import {
  IMetadataRenderer,
  VisualizationContext,
  ExternalDependencies,
  Logger,
  VisualizerActionConfig,
} from 'salesforce-metadata-visualizer-core/sdk';
import { ReactComponent } from '../types/ReactComponent';
import * as Handlebars from 'handlebars';
import templateSource from '../webview/template.hbs?raw';
import styles from '../webview/styles.css?raw';
import script from '../webview/script.js?raw';

export class ReactPreviewRenderer implements IMetadataRenderer<ReactComponent> {
  logger: Logger = new Logger('ReactPreviewRenderer');

  async buildBodyHtml(data: ReactComponent, context: VisualizationContext): Promise<string> {
    this.logger.debug('Building React preview HTML');

    const template = Handlebars.compile(templateSource);

    const templateData = {
      devServerUrl: data.devServerUrl,
      fileName: data.fileName,
      filePath: data.filePath,
      projectRoot: data.projectRoot,
      timestamp: data.timestamp,
    };

    return template(templateData);
  }

  buildStyles(): string {
    return styles;
  }

  buildScripts(): string {
    return script;
  }

  getExternalDependencies(): ExternalDependencies {
    return {
      preconnects: [],
      stylesheets: [],
      scripts: [],
    };
  }

  getActions?(data: ReactComponent, context: VisualizationContext): VisualizerActionConfig {
    return {
      headerActions: [],
      footerActions: [],
    };
  }
}
