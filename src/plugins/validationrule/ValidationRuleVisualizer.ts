/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  ErrorBuilder,
  ErrorCategory,
  SalesforceXMLParser,
  type IMetadataParser,
  type IPlatformContext,
  type IVisualizationPlugin,
  type MetadataPluginInfo,
  type VersionInfo,
} from '@salesforce/metadata-core-sdk';
import { matchesFilePattern } from '../../shared/utils/patternMatcher.js';

import { analyzeFormula } from './formula/analyzeFormula.js';

type RuleXml = {
  fullName?: string;
  active: string;
  description?: string;
  errorConditionFormula: string;
  errorMessage?: string;
  errorDisplayField?: string;
};

export type ValidationRuleData = RuleXml & {
  ruleName: string;
  objectName?: string;
  analysis: ReturnType<typeof analyzeFormula>;
};
const id = 'validationrule';
const suffix = '.validationRule-meta.xml';

const builtinEntities: Record<string, string> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  quot: '"',
};

function decodeXmlText(value: string): string {
  return value.replace(
    /&(amp|apos|gt|lt|quot|#[0-9]+|#[xX][0-9a-fA-F]+);/g,
    (match, entity: string) => {
      if (entity[0] !== '#') {
        return builtinEntities[entity];
      }
      const scalar = /^[xX]/.test(entity.slice(1))
        ? Number.parseInt(entity.slice(2), 16)
        : Number(entity.slice(1));
      return scalar > 0 && scalar <= 0x10ffff && !(scalar >= 0xd800 && scalar <= 0xdfff)
        ? String.fromCodePoint(scalar)
        : match;
    }
  );
}

class ValidationRuleParser implements IMetadataParser<ValidationRuleData> {
  private readonly xmlParser = new SalesforceXMLParser({ parseTagValue: false });

  constructor(private readonly context: () => IPlatformContext | undefined) {}

  async parse(filePath: string, _versionInfo: VersionInfo): Promise<ValidationRuleData> {
    const context = this.context();
    if (!context) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('Validation Rule parser has no platform context')
        .build();
    }
    const source = await context.fileSystem.readFile(filePath);
    if (!source.success || !source.data) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Dependency)
        .message('Unable to read validation rule XML')
        .build();
    }
    let rule: RuleXml | undefined;
    try {
      rule = this.xmlParser.parse<{ ValidationRule?: RuleXml }>(source.data).ValidationRule;
    } catch {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message('Unable to parse validation rule XML')
        .build();
    }

    if (typeof rule?.errorConditionFormula !== 'string') {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message('Validation rule XML must contain an error condition formula')
        .build();
    }
    const formula = decodeXmlText(rule.errorConditionFormula);
    const parts = filePath.split(/[\\/]/);
    const objectName =
      parts[parts.length - 2] === 'validationRules' ? parts[parts.length - 3] : undefined;
    return {
      active: rule.active,
      description: rule.description && decodeXmlText(rule.description),
      errorConditionFormula: formula,
      objectName,
      analysis: analyzeFormula(formula),
      errorMessage: rule.errorMessage && decodeXmlText(rule.errorMessage),
      errorDisplayField: rule.errorDisplayField && decodeXmlText(rule.errorDisplayField),
      ruleName:
        (rule.fullName && decodeXmlText(rule.fullName)) ||
        context.fileSystem.basename(filePath).slice(0, -suffix.length),
    };
  }
}

export class ValidationRuleVisualizer implements IVisualizationPlugin<ValidationRuleData> {
  private context?: IPlatformContext;
  readonly parser = new ValidationRuleParser(() => this.context);

  getMetadataPluginInfo(): MetadataPluginInfo {
    return {
      id,
      name: 'Validation Rule Visualizer',
      displayName: 'Validation Rule',
      filePatterns: [suffix],
      description: 'Displays the validation rule formula and its configured error.',
      author: 'Metadata Building Blocks & Formula',
    };
  }

  canHandle(filePath: string): boolean {
    return matchesFilePattern(filePath, suffix);
  }

  async initialize(context: IPlatformContext): Promise<void> {
    this.context = context;
    context.logger.createChild(id).info('Validation Rule visualizer initialized');
  }
}
