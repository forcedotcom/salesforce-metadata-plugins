/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Permission Set parser.
 *
 * Reads a `.permissionset-meta.xml` (or `.permissionsetgroup-meta.xml`) source
 * through the platform file system and maps it to a `PermissionSetData` structure:
 * object CRUD, field-level security, Apex class/page access, tab/app/record-type
 * visibility, system (user) permissions, custom permissions, and flow access.
 *
 * This stays a pure XML → model map; grouping and presentation are the renderer's
 * concern. It reads only through `IPlatformContext.fileSystem` and parses with the
 * shared `SalesforceXMLParser` — no Node `fs`, no bespoke XML library.
 */

import {
  IMetadataParser,
  MetadataFileInfo,
  ValidationResult,
  IPlatformContext,
  ILogger,
  SalesforceXMLParser,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import {
  PermissionSetData,
  ObjectPermission,
  FieldPermission,
  NamedAccess,
  UserPermission,
  TabSetting,
  ApplicationVisibility,
  RecordTypeVisibility,
} from './types/PermissionSetData.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';

const arr = SalesforceXMLParser.arrayify;

/** Coerce an XML scalar to a trimmed string, or undefined when empty. */
function str(value: unknown): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === 'string') {
    return value.trim() || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return undefined;
}

/** Coerce an XML scalar to a boolean (`<x>true</x>` → true). */
function bool(value: unknown): boolean {
  return str(value)?.toLowerCase() === 'true';
}

/** Raw shapes emitted by fast-xml-parser for the elements we consume. */
interface RawObjectPermission {
  object?: unknown;
  allowRead?: unknown;
  allowCreate?: unknown;
  allowEdit?: unknown;
  allowDelete?: unknown;
  viewAllRecords?: unknown;
  viewAllFields?: unknown;
  modifyAllRecords?: unknown;
}
interface RawFieldPermission {
  field?: unknown;
  readable?: unknown;
  editable?: unknown;
}
interface RawUserPermission {
  name?: unknown;
  enabled?: unknown;
}
interface RawApexClassAccess {
  apexClass?: unknown;
  enabled?: unknown;
}
interface RawApexPageAccess {
  apexPage?: unknown;
  enabled?: unknown;
}
interface RawCustomPermission {
  name?: unknown;
  enabled?: unknown;
}
interface RawFlowAccess {
  flow?: unknown;
  enabled?: unknown;
}
interface RawTabSetting {
  tab?: unknown;
  visibility?: unknown;
}
interface RawApplicationVisibility {
  application?: unknown;
  visible?: unknown;
  default?: unknown;
}
interface RawRecordTypeVisibility {
  recordType?: unknown;
  visible?: unknown;
  default?: unknown;
}

interface RawPermissionSet {
  label?: unknown;
  description?: unknown;
  license?: unknown;
  hasActivationRequired?: unknown;
  objectPermissions?: RawObjectPermission | RawObjectPermission[];
  fieldPermissions?: RawFieldPermission | RawFieldPermission[];
  userPermissions?: RawUserPermission | RawUserPermission[];
  classAccesses?: RawApexClassAccess | RawApexClassAccess[];
  pageAccesses?: RawApexPageAccess | RawApexPageAccess[];
  customPermissions?: RawCustomPermission | RawCustomPermission[];
  flowAccesses?: RawFlowAccess | RawFlowAccess[];
  tabSettings?: RawTabSetting | RawTabSetting[];
  applicationVisibilities?: RawApplicationVisibility | RawApplicationVisibility[];
  recordTypeVisibilities?: RawRecordTypeVisibility | RawRecordTypeVisibility[];
}

interface ParsedPermissionSetFile {
  PermissionSet?: RawPermissionSet;
  PermissionSetGroup?: RawPermissionSet;
}

export class PermissionSetParser implements IMetadataParser<PermissionSetData> {
  private platformContext?: IPlatformContext;
  private logger?: ILogger;

  readonly xmlParser = new SalesforceXMLParser();

  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  async parse(filePath: string, _versionInfo: VersionInfo): Promise<PermissionSetData> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('PermissionSetParser not initialized with platform context')
        .build();
    }

    this.logger = this.platformContext.logger.createChild('PermissionSetParser');
    this.logger.info(`Parsing permission set file: ${filePath}`);

    try {
      const readResult = await this.platformContext.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(
            `Failed to read file: ${readResult.error?.message ?? 'file is empty or unreadable'}`
          )
          .context({ filePath })
          .build();
      }

      return this.transform(readResult.data, filePath);
    } catch (error) {
      this.logger.error(`Error parsing ${filePath}:`, error);
      const message = error instanceof Error ? error.message : String(error);
      const category = isPluginError(error)
        ? (error as { category: ErrorCategory }).category
        : ErrorCategory.Parsing;
      throw ErrorBuilder.create().category(category).message(message).context({ filePath }).build();
    }
  }

  /** Reuse the parser output so the framework skips its generic label extraction. */
  extractMetadataInfo(data: PermissionSetData): MetadataFileInfo | null {
    const label = data.label?.trim();
    return label ? { label } : null;
  }

  validate?(data: PermissionSetData): ValidationResult {
    const warnings: string[] = [];
    const totalGrants =
      data.metadata.objectCount +
      data.metadata.fieldCount +
      data.metadata.userPermissionCount +
      data.metadata.apexClassCount +
      data.metadata.apexPageCount +
      data.metadata.customPermissionCount +
      data.metadata.flowCount +
      data.metadata.tabCount +
      data.metadata.appCount +
      data.metadata.recordTypeCount;

    if (totalGrants === 0) {
      warnings.push(`${data.apiName}: Permission set grants no permissions`);
    }

    return { valid: true, errors: [], warnings };
  }

  // ─── Private helpers ───────────────────────────────────────────────

  private transform(xmlContent: string, filePath: string): PermissionSetData {
    let parsed: ParsedPermissionSetFile;
    try {
      parsed = this.xmlParser.parse<ParsedPermissionSetFile>(xmlContent);
    } catch {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message('Invalid XML in permission set file')
        .context({ filePath })
        .build();
    }

    const isGroup = !!parsed.PermissionSetGroup;
    const root = parsed.PermissionSet ?? parsed.PermissionSetGroup;
    if (!root) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message('Invalid permission set metadata: missing PermissionSet root element')
        .context({ filePath })
        .build();
    }

    const apiName = this.deriveApiName(filePath);

    const objectPermissions = this.parseObjectPermissions(root);
    const fieldPermissions = this.parseFieldPermissions(root);
    const userPermissions = this.parseUserPermissions(root);
    const apexClassAccesses = this.parseApexClasses(root);
    const apexPageAccesses = this.parseApexPages(root);
    const customPermissions = this.parseCustomPermissions(root);
    const flowAccesses = this.parseFlowAccesses(root);
    const tabSettings = this.parseTabSettings(root);
    const applicationVisibilities = this.parseApplicationVisibilities(root);
    const recordTypeVisibilities = this.parseRecordTypeVisibilities(root);

    return {
      apiName,
      label: str(root.label) ?? apiName,
      description: str(root.description),
      license: str(root.license),
      hasActivationRequired: bool(root.hasActivationRequired),
      isGroup,
      objectPermissions,
      fieldPermissions,
      userPermissions,
      apexClassAccesses,
      apexPageAccesses,
      customPermissions,
      flowAccesses,
      tabSettings,
      applicationVisibilities,
      recordTypeVisibilities,
      metadata: {
        parsedAt: new Date().toISOString(),
        objectCount: objectPermissions.length,
        fieldCount: fieldPermissions.length,
        userPermissionCount: userPermissions.length,
        apexClassCount: apexClassAccesses.length,
        apexPageCount: apexPageAccesses.length,
        customPermissionCount: customPermissions.length,
        flowCount: flowAccesses.length,
        tabCount: tabSettings.length,
        appCount: applicationVisibilities.length,
        recordTypeCount: recordTypeVisibilities.length,
      },
    };
  }

  /**
   * Strip the metadata suffix to get the API name, supporting both the SFDX source
   * format (`.permissionset-meta.xml`) and the MDAPI retrieve format (`.permissionset`).
   * ".../Sales_Manager.permissionset-meta.xml" → "Sales_Manager"
   */
  private deriveApiName(filePath: string): string {
    const base = this.platformContext?.fileSystem.basename(filePath) ?? filePath;
    return base
      .replace('.permissionsetgroup-meta.xml', '')
      .replace('.permissionset-meta.xml', '')
      .replace('.permissionsetgroup', '')
      .replace('.permissionset', '');
  }

  private parseObjectPermissions(root: RawPermissionSet): ObjectPermission[] {
    return arr(root.objectPermissions)
      .map((op) => {
        const object = str(op.object);
        if (!object) {
          return null;
        }
        return {
          object,
          allowRead: bool(op.allowRead),
          allowCreate: bool(op.allowCreate),
          allowEdit: bool(op.allowEdit),
          allowDelete: bool(op.allowDelete),
          viewAllRecords: bool(op.viewAllRecords),
          viewAllFields: bool(op.viewAllFields),
          modifyAllRecords: bool(op.modifyAllRecords),
        };
      })
      .filter((op): op is ObjectPermission => op !== null)
      .sort((a, b) => a.object.localeCompare(b.object));
  }

  private parseFieldPermissions(root: RawPermissionSet): FieldPermission[] {
    return arr(root.fieldPermissions)
      .map((fp) => {
        const field = str(fp.field);
        if (!field) {
          return null;
        }
        const dot = field.indexOf('.');
        const object = dot >= 0 ? field.substring(0, dot) : field;
        const fieldName = dot >= 0 ? field.substring(dot + 1) : field;
        return {
          field,
          object,
          fieldName,
          readable: bool(fp.readable),
          editable: bool(fp.editable),
        };
      })
      .filter((fp): fp is FieldPermission => fp !== null)
      .sort((a, b) => a.field.localeCompare(b.field));
  }

  private parseUserPermissions(root: RawPermissionSet): UserPermission[] {
    return arr(root.userPermissions)
      .map((up) => {
        const name = str(up.name);
        return name ? { name, enabled: bool(up.enabled) } : null;
      })
      .filter((up): up is UserPermission => up !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private parseApexClasses(root: RawPermissionSet): NamedAccess[] {
    return arr(root.classAccesses)
      .map((ca) => {
        const name = str(ca.apexClass);
        return name ? { name, enabled: bool(ca.enabled) } : null;
      })
      .filter((ca): ca is NamedAccess => ca !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private parseApexPages(root: RawPermissionSet): NamedAccess[] {
    return arr(root.pageAccesses)
      .map((pa) => {
        const name = str(pa.apexPage);
        return name ? { name, enabled: bool(pa.enabled) } : null;
      })
      .filter((pa): pa is NamedAccess => pa !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private parseCustomPermissions(root: RawPermissionSet): NamedAccess[] {
    return arr(root.customPermissions)
      .map((cp) => {
        const name = str(cp.name);
        return name ? { name, enabled: bool(cp.enabled) } : null;
      })
      .filter((cp): cp is NamedAccess => cp !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private parseFlowAccesses(root: RawPermissionSet): NamedAccess[] {
    return arr(root.flowAccesses)
      .map((fa) => {
        const name = str(fa.flow);
        return name ? { name, enabled: bool(fa.enabled) } : null;
      })
      .filter((fa): fa is NamedAccess => fa !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private parseTabSettings(root: RawPermissionSet): TabSetting[] {
    return arr(root.tabSettings)
      .map((ts) => {
        const tab = str(ts.tab);
        return tab ? { tab, visibility: str(ts.visibility) ?? 'Unknown' } : null;
      })
      .filter((ts): ts is TabSetting => ts !== null)
      .sort((a, b) => a.tab.localeCompare(b.tab));
  }

  private parseApplicationVisibilities(root: RawPermissionSet): ApplicationVisibility[] {
    return arr(root.applicationVisibilities)
      .map((av) => {
        const application = str(av.application);
        if (!application) {
          return null;
        }
        return {
          application,
          visible: bool(av.visible),
          default: bool(av.default),
        };
      })
      .filter((av): av is ApplicationVisibility => av !== null)
      .sort((a, b) => a.application.localeCompare(b.application));
  }

  private parseRecordTypeVisibilities(root: RawPermissionSet): RecordTypeVisibility[] {
    return arr(root.recordTypeVisibilities)
      .map((rt) => {
        const recordType = str(rt.recordType);
        if (!recordType) {
          return null;
        }
        return {
          recordType,
          visible: bool(rt.visible),
          default: bool(rt.default),
        };
      })
      .filter((rt): rt is RecordTypeVisibility => rt !== null)
      .sort((a, b) => a.recordType.localeCompare(b.recordType));
  }
}
