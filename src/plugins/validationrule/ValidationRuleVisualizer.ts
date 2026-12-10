/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type {
  IMetadataParser,
  IPlatformContext,
  IVisualizationPlugin,
  MetadataPluginInfo,
} from '@salesforce/metadata-core-sdk';
import { matchesFilePattern } from '../../shared/utils/patternMatcher.js';
import { ValidationRuleParser, VALIDATION_RULE_SUFFIX } from './ValidationRuleParser.js';
import type { ValidationRuleData } from './types/ValidationRuleData.js';

export class ValidationRuleVisualizer implements IVisualizationPlugin<ValidationRuleData> {
  private readonly validationRuleParser = new ValidationRuleParser();
  readonly parser: IMetadataParser<ValidationRuleData> = this.validationRuleParser;

  getMetadataPluginInfo(): MetadataPluginInfo {
    return {
      id: 'validationrule',
      name: 'Validation Rule Visualizer',
      displayName: 'Validation Rule',
      filePatterns: [VALIDATION_RULE_SUFFIX],
      description: 'Displays the validation rule formula and its configured error.',
      author: 'Metadata Building Blocks & Formula',
    };
  }

  canHandle(filePath: string): boolean {
    return matchesFilePattern(filePath, VALIDATION_RULE_SUFFIX);
  }

  async initialize(context: IPlatformContext): Promise<void> {
    this.validationRuleParser.setPlatformContext(context);
    context.logger.createChild('validationrule').info('Validation Rule visualizer initialized');
  }
}
