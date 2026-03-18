/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * FlexiPage Visualizer Plugin
 *
 * Handles .flexipage-meta.xml files and displays responsive layout previews.
 * Provides visualization of Salesforce Lightning Page layouts including
 * regions, components, and responsive breakpoints.
 *
 * @author FlexiPage Team
 */
import { MetadataPluginInfo, IPlatformContext, ILogger } from '@salesforce/metadata-core-sdk';
import { UemBasedVisualizer } from '../../shared/uem/transformer/UemBasedVisualizer.js';
import { FlexipageParser } from './FlexipageParser.js';
import { FlexipageToUemTransformer } from './transformer/FlexipageToUemTransformer.js';

/**
 * FlexipageVisualizer implementation for Salesforce Lightning Page metadata
 * Uses transformer to convert Flexipage XML to UEM format and visualizes using UEM visualizer
 */
export class FlexipageVisualizer extends UemBasedVisualizer {
  protected readonly transformer = new FlexipageToUemTransformer();
  public readonly parser: FlexipageParser;

  private flexipageLogger?: ILogger;
  private debugEnabled = false;

  constructor() {
    const metadata: MetadataPluginInfo = {
      id: 'flexipage',
      name: 'Salesforce FlexiPage Visualizer',
      description: 'Visualize Salesforce FlexiPages using UEM transformer',
      author: 'FlexiPage Team',
      filePatterns: ['.flexipage-meta.xml'],
    };
    super(metadata);
    this.parser = new FlexipageParser(metadata);
  }

  async initialize(context: IPlatformContext): Promise<void> {
    await super.initialize(context);

    this.flexipageLogger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.debugEnabled = context.pluginSettings?.['flexipage.debug'] === true;

    if (this.debugEnabled) {
      this.flexipageLogger.info('FlexiPage visualizer initialized with debug mode enabled');
    }
  }

  dispose?(): void {
    if (this.debugEnabled) {
      this.flexipageLogger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
    }
  }
}
