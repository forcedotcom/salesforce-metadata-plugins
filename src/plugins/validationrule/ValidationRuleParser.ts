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
  type ILogger,
  type IMetadataParser,
  type IPlatformContext,
  type VersionInfo,
} from '@salesforce/metadata-core-sdk';
import type { ValidationRuleData } from './types/ValidationRuleData.js';

type XmlNode = {
  [name: string]: XmlNode[] | string | undefined;
  '#text'?: string;
  '#cdata'?: XmlNode[];
};

function children(nodes: XmlNode[], name: string): XmlNode[] | undefined {
  const value = nodes.find((node) => Object.prototype.hasOwnProperty.call(node, name))?.[name];
  return Array.isArray(value) ? value : undefined;
}

function readText(nodes: XmlNode[], name: string): string | undefined {
  return children(nodes, name)
    ?.map((node) =>
      node['#cdata']
        ? node['#cdata'].map((part) => part['#text']).join('')
        : decodeXmlText(node['#text'] ?? '')
    )
    .join('');
}

export const VALIDATION_RULE_SUFFIX = '.validationRule-meta.xml';

// The SDK disables general entity expansion. Decode only predefined and numeric references.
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

export class ValidationRuleParser implements IMetadataParser<ValidationRuleData> {
  private readonly xmlParser = SalesforceXMLParser.createCustomParser({
    preserveOrder: true,
    parseTagValue: false,
    trimValues: false,
    cdataPropName: '#cdata',
    removeNSPrefix: true,
  });

  private context?: IPlatformContext;
  private logger?: ILogger;

  setPlatformContext(context: IPlatformContext): void {
    this.context = context;
    this.logger = context.logger.createChild('ValidationRuleParser');
  }

  async parse(filePath: string, _versionInfo: VersionInfo): Promise<ValidationRuleData> {
    const context = this.context;
    if (!context) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('Validation Rule parser has no platform context')
        .build();
    }
    const source = await context.fileSystem.readFile(filePath);
    if (!source.success || source.data === undefined) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Dependency)
        .message('Unable to read validation rule XML')
        .build();
    }
    let rule: XmlNode[] | undefined;
    try {
      const nodes = this.xmlParser.parse(source.data, true) as XmlNode[];
      const roots = nodes.filter((node) =>
        Object.keys(node).some(
          (key) => !key.startsWith('?') && !key.startsWith('#') && key !== ':@'
        )
      );
      rule = roots.length === 1 ? children(roots, 'ValidationRule') : undefined;
    } catch (error) {
      const location = error instanceof Error && error.message.match(/:(\d+):(\d+)$/);
      const fileName = context.fileSystem.basename(filePath);
      this.logger?.warn('Unable to parse validation rule XML', { fileName });
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message(
          location
            ? `Unable to parse validation rule XML (line ${location[1]}, column ${location[2]})`
            : 'Unable to parse validation rule XML'
        )
        .context({ fileName })
        .build();
    }

    if (!rule) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message('Expected a ValidationRule element in the XML')
        .build();
    }
    const active = readText(rule, 'active')?.trim();
    const { fileSystem } = context;
    const parent = fileSystem.dirname(filePath);
    const objectName =
      fileSystem.basename(parent) === 'validationRules'
        ? fileSystem.basename(fileSystem.dirname(parent))
        : undefined;
    return {
      active:
        active === 'true' || active === '1'
          ? true
          : active === 'false' || active === '0'
            ? false
            : undefined,
      description: readText(rule, 'description'),
      errorConditionFormula: readText(rule, 'errorConditionFormula'),
      objectName,
      errorMessage: readText(rule, 'errorMessage'),
      errorDisplayField: readText(rule, 'errorDisplayField')?.trim(),
      ruleName:
        readText(rule, 'fullName')?.trim() ||
        context.fileSystem.basename(filePath).slice(0, -VALIDATION_RULE_SUFFIX.length),
    };
  }
}
