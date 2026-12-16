/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Key/value + list metadata parser.
 *
 * Maps the root element's top-level children to key/value entries. Nothing is
 * configured per metadata type: the layout is inferred from the XML. Repeated object
 * children become tables (one column per distinct child key), a wide lone object
 * becomes a Field / Value table, and anything nested deeper becomes a tree.
 */

import { humanize } from './humanize.js';
import {
  IMetadataParser,
  MetadataFileInfo,
  ValidationResult,
  IPlatformContext,
  ILogger,
  ITelemetry,
  SalesforceXMLParser,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
  type SelectableNode,
} from '@salesforce/metadata-core-sdk';
import { keyvaluetableSelectableNodes } from './keyvaluetableSelectionGraph.js';
import {
  KeyValueEntry,
  KeyValueTable,
  KeyValueTableData,
  KeyValueStatus,
  KeyValueTree,
  KeyValueTreeNode,
} from './types/KeyValueTableData.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';

interface ColumnSpec {
  header: string;
  /** Child element holding this cell; omitted when the list items are plain strings. */
  key?: string;
}

interface ListSpec {
  element: string;
  title: string;
  columns: ColumnSpec[];
}

/** A lone object with more keys than this reads better as a Field / Value table than as one wide row. */
const MAX_ROW_COLUMNS = 4;

/**
 * Root element names of the metadata types this plugin claims. `metadataType` comes
 * from the file's own root element, so only these values may reach telemetry or logs.
 */
const KNOWN_METADATA_TYPES: ReadonlySet<string> = new Set([
  'CustomMetadata',
  'CustomPermission',
  'CustomTab',
  'FieldSet',
  'GlobalValueSet',
  'CustomLabels',
  'ListView',
  'StandardValueSet',
  'GlobalValueSetTranslation',
  'StandardValueSetTranslation',
  'WorkflowAlert',
  'BusinessProcess',
  'WebLink',
  'RemoteSiteSetting',
  'FieldSrcTrgtRelationship',
  'SharingReason',
  'FeatureParameterInteger',
  'FeatureParameterBoolean',
  'CompactLayout',
  'Role',
  'Group',
  'Profile',
  'ReportFolder',
  'DocumentFolder',
  'EmailFolder',
  'WorkflowFieldUpdate',
]);

/** Telemetry-safe metadata type: the known root name, or `unknown`. */
function telemetryMetadataType(metadataType: string): string {
  return KNOWN_METADATA_TYPES.has(metadataType) ? metadataType : 'unknown';
}

/** Fixed `parse_error` reason from the error category — never the message text. */
function errorReason(error: unknown): string {
  if (!isPluginError(error)) {
    return 'unexpected';
  }
  switch ((error as { category: string }).category) {
    case ErrorCategory.Dependency:
      return 'read_failed';
    case ErrorCategory.Parsing:
      return 'parse_failed';
    default:
      return 'unexpected';
  }
}

const XML_ENTITIES: Record<string, string> = {
  lt: '<',
  gt: '>',
  amp: '&',
  quot: '"',
  apos: "'",
};

/**
 * Decode predefined XML entities and numeric character references.
 * `SalesforceXMLParser` runs with `processEntities: false`, so text arrives still
 * encoded (a WebLink's `&amp;` in a URL, JavaScript with `&lt;`). Single pass, so
 * `&amp;lt;` becomes `&lt;`.
 */
export function decodeEntities(text: string): string {
  return text.replace(
    /&(?:#(\d+)|#x([0-9a-fA-F]+)|(lt|gt|amp|quot|apos));/g,
    (m: string, dec?: string, hex?: string, name?: string) => {
      if (name) {
        return XML_ENTITIES[name];
      }
      const code = dec !== undefined ? parseInt(dec, 10) : parseInt(hex ?? '', 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
  );
}

/** Attribute / text-node keys the XML parser adds alongside real elements. */
export function isAttributeKey(key: string): boolean {
  return key.startsWith('@_') || key === '#text' || key.startsWith('?');
}

/** True when the object holds at least one child element (not just attributes / text). */
function hasElementChildren(obj: Record<string, unknown>): boolean {
  return Object.keys(obj).some((k) => !isAttributeKey(k));
}

/** Flatten an XML value to display text; undefined when it has nothing to show. */
export function toText(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return decodeEntities(value).trim() || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    const parts = value.map(toText).filter((v): v is string => v !== undefined);
    return parts.length ? parts.join(', ') : undefined;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    // `<url xml:lang="en">text</url>`: attributes plus text, no child elements.
    if (!hasElementChildren(obj) && '#text' in obj) {
      return toText(obj['#text']);
    }
    const lines = Object.entries(obj)
      .filter(([k]) => !isAttributeKey(k))
      .map(([k, v]) => {
        const text = toText(v);
        return text === undefined ? undefined : `${k}: ${text}`;
      })
      .filter((v): v is string => v !== undefined);
    return lines.length ? lines.join('\n') : undefined;
  }
  return undefined;
}

export function basename(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath;
}

/** One XML value as a table cell text; nested elements fall back to `key: value` lines. */
function cell(value: unknown): string {
  return toText(value) ?? '';
}

/** First non-empty text among the given XML values (label, masterLabel, name, ...). */
function firstText(...values: unknown[]): string | undefined {
  return values.map(cell).find((v) => v !== '');
}

function toArray(value: unknown): unknown[] {
  return value === undefined || value === null ? [] : Array.isArray(value) ? value : [value];
}

/** Levels and nodes rendered per tree; recursive types (Report blocks, bot steps) hit these, not the end. */
const MAX_TREE_DEPTH = 10;
const MAX_TREE_NODES = 1500;

/** 0 for text, 1 for an element of text children, 2 once an element holds another element, ... */
function depthOf(value: unknown, level = 0): number {
  if (level > MAX_TREE_DEPTH) {
    return level;
  }
  if (Array.isArray(value)) {
    return value.reduce<number>((max, v) => Math.max(max, depthOf(v, level)), 0);
  }
  if (value && typeof value === 'object') {
    const kids = Object.entries(value as Record<string, unknown>).filter(
      ([k]) => !isAttributeKey(k)
    );
    // `<x xml:lang="en">text</x>`: attributes plus text is a scalar, not a nested element.
    if (kids.length === 0 && '#text' in value) {
      return 0;
    }
    return 1 + kids.reduce((max, [, v]) => Math.max(max, depthOf(v, level + 1)), 0);
  }
  return 0;
}

function summaryOf(obj: Record<string, unknown>): string | undefined {
  return firstText(
    obj.name,
    obj.label,
    obj.fullName,
    obj.masterLabel,
    obj.apiName,
    obj.field,
    obj.title,
    obj.header,
    obj.developerName
  );
}

function buildTreeNodes(
  key: string,
  raw: unknown,
  level: number,
  budget: { left: number; truncated: boolean }
): KeyValueTreeNode[] {
  if (Array.isArray(raw)) {
    return raw.flatMap((item) => buildTreeNodes(key, item, level, budget));
  }
  if (budget.left <= 0) {
    budget.truncated = true;
    return [];
  }
  budget.left -= 1;
  if (!raw || typeof raw !== 'object') {
    const value = toText(raw);
    return value === undefined ? [] : [{ key, value }];
  }
  const obj = raw as Record<string, unknown>;
  if (!hasElementChildren(obj)) {
    const value = toText(obj);
    return value === undefined ? [] : [{ key, value }];
  }
  const node: KeyValueTreeNode = { key, summary: summaryOf(obj) };
  const entries = Object.entries(obj).filter(([k]) => !isAttributeKey(k));
  if (level >= MAX_TREE_DEPTH) {
    // Too deep to expand further: keep this element's own fields, drop nested elements.
    node.children = entries
      .filter(([, v]) => depthOf(v) === 0)
      .flatMap(([k, v]) => buildTreeNodes(k, v, level + 1, budget));
    node.truncated = true;
    budget.truncated = true;
    return [node];
  }
  node.children = entries.flatMap(([k, v]) => buildTreeNodes(k, v, level + 1, budget));
  return [node];
}

function buildTree(element: string, raw: unknown): KeyValueTree {
  const budget = { left: MAX_TREE_NODES, truncated: false };
  const nodes = buildTreeNodes(element, raw, 1, budget);
  return {
    title: humanize(element),
    nodes,
    nodeCount: MAX_TREE_NODES - budget.left,
    truncated: budget.truncated,
  };
}

/** Table layout for a repeated element: one column per distinct child key, in first-seen order. */
function tableSpecFor(element: string, items: unknown[]): ListSpec {
  const keys: string[] = [];
  for (const item of items) {
    if (item && typeof item === 'object') {
      for (const k of Object.keys(item as Record<string, unknown>)) {
        if (!isAttributeKey(k) && !keys.includes(k)) {
          keys.push(k);
        }
      }
    }
  }
  return {
    element,
    title: humanize(element),
    columns: keys.length
      ? keys.map((k) => ({ header: humanize(k), key: k }))
      : [{ header: humanize(element) }],
  };
}

export class KeyValueTableParser implements IMetadataParser<KeyValueTableData> {
  private platformContext?: IPlatformContext;
  private logger?: ILogger;
  private telemetry?: ITelemetry;

  // Keep every value as text: `005xx...`-style IDs and `007` must not become numbers.
  readonly xmlParser = new SalesforceXMLParser({ parseTagValue: false });

  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
    this.logger = context.logger.createChild('KeyValueTableParser');
    this.telemetry = context.telemetry.createChild({ component: 'KeyValueTableParser' });
  }

  async parse(filePath: string, _versionInfo: VersionInfo): Promise<KeyValueTableData> {
    const fileName = basename(filePath);
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('KeyValueTableParser not initialized with platform context')
        .context({ fileName })
        .build();
    }

    const ctx = this.platformContext;
    const log = this.logger ?? ctx.logger.createChild('KeyValueTableParser');
    const telemetry =
      this.telemetry ?? ctx.telemetry.createChild({ component: 'KeyValueTableParser' });

    return telemetry.withSpan(
      'keyvaluetable.parse',
      async (span) => {
        try {
          const readResult = await ctx.fileSystem.readFile(filePath);
          if (!readResult.success || !readResult.data) {
            throw ErrorBuilder.create()
              .category(ErrorCategory.Dependency)
              .message(
                `Failed to read file: ${readResult.error?.message ?? 'file is empty or unreadable'}`
              )
              .context({ fileName })
              .build();
          }
          span.setAttribute('sourceLength', String(readResult.data.length));

          const data = this.transform(readResult.data, filePath);
          data.filePath = filePath;

          // Counts and allowlisted names only — customer-authored names and values never
          // reach telemetry or logs.
          const metadataType = telemetryMetadataType(data.metadataType);
          const entryCount = data.metadata.entryCount;
          const listRowCount = data.lists.reduce((n, l) => n + l.rows.length, 0);

          // A file with nothing in it is legitimate but worth tracking, so a regression in
          // layout inference doesn't hide behind it.
          if (entryCount === 0 && listRowCount === 0 && !data.trees?.length) {
            telemetry.sendEvent(
              'keyvaluetable.parse_incomplete',
              { pluginId: 'keyvaluetable', metadataType, reason: 'no_entries' },
              { entryCount, listRowCount }
            );
            log.warn(`Parsed ${metadataType} with no entries or rows`);
          }

          telemetry.sendEvent(
            'keyvaluetable.parse_complete',
            { pluginId: 'keyvaluetable', metadataType },
            { entryCount, listRowCount }
          );
          log.info(`Parsed ${metadataType} (entries=${entryCount})`);
          return data;
        } catch (error) {
          telemetry.sendEvent(
            'keyvaluetable.parse_error',
            { pluginId: 'keyvaluetable', reason: errorReason(error) },
            {}
          );
          if (isPluginError(error)) {
            throw error;
          }
          throw ErrorBuilder.create()
            .category(ErrorCategory.Parsing)
            .message(error instanceof Error ? error.message : String(error))
            .context({ fileName })
            .build();
        }
      },
      { pluginId: 'keyvaluetable' }
    );
  }

  extractMetadataInfo(data: KeyValueTableData): MetadataFileInfo | null {
    return data.apiName ? { label: data.title } : null;
  }

  getSelectableNodes(data: KeyValueTableData): SelectableNode[] {
    return keyvaluetableSelectableNodes(data);
  }

  validate(data: KeyValueTableData): ValidationResult {
    const warnings: string[] = [];
    if (data.status && !data.status.active) {
      warnings.push(`${data.apiName}: ${data.metadataTypeLabel} is inactive`);
    }
    return { valid: true, errors: [], warnings };
  }

  // ─── Private helpers ───────────────────────────────────────────────

  private transform(xmlContent: string, filePath: string): KeyValueTableData {
    const fileName = basename(filePath);
    let parsed: Record<string, unknown>;
    try {
      parsed = this.xmlParser.parse<Record<string, unknown>>(xmlContent);
    } catch {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message('Invalid XML in metadata file')
        .context({ fileName })
        .build();
    }

    const metadataType = Object.keys(parsed).find((k) => !isAttributeKey(k));
    // A self-closed root (`<WebLink/>`) parses to '': a valid file with nothing in it.
    const root = metadataType
      ? parsed[metadataType] === ''
        ? {}
        : parsed[metadataType]
      : undefined;
    if (!metadataType || !root || typeof root !== 'object' || Array.isArray(root)) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message('Invalid metadata: expected a single root element with child elements')
        .context({ fileName })
        .build();
    }

    const fields = root as Record<string, unknown>;

    const entries: KeyValueEntry[] = [];
    const trees: KeyValueTree[] = [];
    const lists: KeyValueTable[] = [];
    const objectLists: KeyValueTable[] = [];
    for (const [key, raw] of Object.entries(fields)) {
      if (isAttributeKey(key)) {
        continue;
      }
      if (depthOf(raw) > 1) {
        trees.push(buildTree(key, raw));
        continue;
      }
      if (
        raw &&
        typeof raw === 'object' &&
        !Array.isArray(raw) &&
        hasElementChildren(raw as Record<string, unknown>)
      ) {
        const obj = raw as Record<string, unknown>;
        const keys = Object.keys(obj).filter((k) => !isAttributeKey(k));
        // A narrow lone object is a one-row table, so it looks the same whether the file has one
        // or two of them (`values`). Field / Value rows fit better when it is wide (`loginHours`),
        // repeats a child (`sharedTo`'s `<role>`s) or holds only empty children (`<allInternalUsers/>`).
        const asFieldValue =
          keys.length > MAX_ROW_COLUMNS ||
          keys.some((k) => Array.isArray(obj[k])) ||
          keys.every((k) => cell(obj[k]) === '');
        if (!asFieldValue) {
          lists.push(this.buildList(tableSpecFor(key, [raw]), raw));
          continue;
        }
        const rows = keys.flatMap((k) => toArray(obj[k]).map((item) => [humanize(k), cell(item)]));
        objectLists.push({ title: humanize(key), columns: ['Field', 'Value'], rows });
        continue;
      }
      // Several objects or several plain values of one element read best as a table.
      if (
        Array.isArray(raw) &&
        (raw.length > 1 || raw.some((item) => item && typeof item === 'object'))
      ) {
        lists.push(this.buildList(tableSpecFor(key, raw), raw));
        continue;
      }
      const value = toText(raw);
      if (value !== undefined) {
        entries.push({ key, value });
      }
    }

    const nonEmptyLists = lists.filter((l) => l.rows.length > 0);
    nonEmptyLists.push(...objectLists);

    // `Name.suffix-meta.xml` → `Name`; the name itself may contain dots (custom metadata records).
    const baseName = basename(filePath);
    const fileBase = /\.[^.]+-meta\.xml$/.test(baseName)
      ? baseName.replace(/\.[^.]+-meta\.xml$/, '')
      : baseName.replace(/\.[^.]+$/, '');
    const apiName = toText(fields.fullName) ?? fileBase;
    return {
      apiName,
      filePath,
      metadataType,
      metadataTypeLabel: humanize(metadataType),
      objectName: this.deriveObjectName(filePath),
      title: firstText(fields.label, fields.masterLabel, fields.name, fields.fullName) ?? fileBase,
      description: toText(fields.description),
      status: this.deriveStatus(fields),
      license: firstText(fields.license, fields.userLicense),
      entries,
      lists: nonEmptyLists,
      ...(trees.length ? { trees } : {}),
      metadata: { parsedAt: new Date().toISOString(), entryCount: entries.length },
    };
  }

  private deriveStatus(fields: Record<string, unknown>): KeyValueStatus | undefined {
    const raw = toText(fields.isActive);
    if (raw === undefined) {
      return undefined;
    }
    const active = raw.toLowerCase() === 'true';
    return { label: active ? 'Active' : 'Inactive', active };
  }

  /** ".../objects/Book__c/webLinks/X.webLink-meta.xml" (or fieldSets/, listViews/, ...) → "Book__c" */
  private deriveObjectName(filePath: string): string | undefined {
    return (
      filePath.match(
        /[\\/]objects[\\/]([^\\/]+)[\\/](?:fieldSets|listViews|businessProcesses|webLinks|sharingReasons|compactLayouts)[\\/]/
      )?.[1] ?? filePath.match(/[\\/]workflows[\\/]([^\\/]+)[\\/]/)?.[1]
    );
  }

  private buildList(spec: ListSpec, raw: unknown): KeyValueTable {
    const columns = spec.columns.map((c) => c.header);
    const rows = toArray(raw)
      .map((item) =>
        spec.columns.map((c, i) => {
          if (c.key && item && typeof item === 'object' && !Array.isArray(item)) {
            return cell((item as Record<string, unknown>)[c.key]);
          }
          // A bare string fills the first column only, not every column.
          return c.key && i > 0 ? '' : cell(item);
        })
      )
      .filter((row) => row.some((v) => v !== ''));
    // Drop columns no row fills, so a sparse union of keys stays readable.
    const keep = spec.columns.map((_, i) => rows.some((r) => r[i] !== ''));
    return {
      title: spec.title,
      columns: columns.filter((_, i) => keep[i]),
      rows: rows.map((r) => r.filter((_, i) => keep[i])),
    };
  }
}
