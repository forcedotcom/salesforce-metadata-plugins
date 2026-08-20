/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Permission Set parser.
 *
 * Reads a `.permissionset-meta.xml` source
 * through the platform file system and maps it to a `PermissionSetData` structure:
 * object CRUD, field-level security, Apex class/page access, tab/app/record-type
 * visibility, system (user) permissions, custom permissions, and flow access.
 *
 * This class is a thin orchestrator — file I/O, error framing, and metadata
 * assembly live here; each grant-type conversion lives in `parser/parseGrants.ts`
 * and the XML scalar coercers in `parser/xmlHelpers.ts`. It reads only through
 * `IPlatformContext.fileSystem` and parses with the shared `SalesforceXMLParser`
 * — no Node `fs`, no bespoke XML library.
 */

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
import { PermissionSetData } from './types/PermissionSetData.js';
import { permissionsetSelectableNodes } from './permissionsetSelectionGraph.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';
import { str, bool } from './parser/xmlHelpers.js';
import { ParsedPermissionSetFile } from './parser/rawTypes.js';
import {
  parseObjectPermissions,
  parseFieldPermissions,
  parseUserPermissions,
  parseApexClasses,
  parseApexPages,
  parseCustomPermissions,
  parseFlowAccesses,
  parseTabSettings,
  parseApplicationVisibilities,
  parseRecordTypeVisibilities,
  parseCustomMetadataTypeAccesses,
  parseCustomSettingAccesses,
  parseExternalDataSourceAccesses,
  parseExternalCredentialPrincipalAccesses,
  parseAgentAccesses,
  parseServicePresenceStatusAccesses,
  parseGenComputingSummaryDefAccesses,
  parseEmailRoutingAddressAccesses,
} from './parser/parseGrants.js';

/**
 * Extract basename from a file path without importing Node's `path` module.
 * The basename is retained for local error `context` (host-side error chrome
 * shows it to the user) but is intentionally NEVER shipped in a telemetry
 * event — `.permissionset-meta.xml` filenames are customer-authored and can
 * reveal role / feature names.
 */
function basename(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath;
}

export class PermissionSetParser implements IMetadataParser<PermissionSetData> {
  private platformContext?: IPlatformContext;
  private logger?: ILogger;
  private telemetry?: ITelemetry;

  readonly xmlParser = new SalesforceXMLParser();

  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
    this.logger = context.logger.createChild('PermissionSetParser');
    this.telemetry = context.telemetry.createChild({ component: 'PermissionSetParser' });
  }

  async parse(filePath: string, _versionInfo: VersionInfo): Promise<PermissionSetData> {
    const fileName = basename(filePath);
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('PermissionSetParser not initialized with platform context')
        .context({ fileName })
        .build();
    }

    const ctx = this.platformContext;
    const log = this.logger ?? ctx.logger.createChild('PermissionSetParser');
    const telemetry =
      this.telemetry ?? ctx.telemetry.createChild({ component: 'PermissionSetParser' });

    return telemetry.withSpan(
      'permissionset.parse',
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

          const m = data.metadata;
          const totalGrants =
            m.objectCount +
            m.fieldCount +
            m.userPermissionCount +
            m.apexClassCount +
            m.apexPageCount +
            m.customPermissionCount +
            m.flowCount +
            m.tabCount +
            m.appCount +
            m.recordTypeCount +
            m.customMetadataTypeCount +
            m.customSettingCount +
            m.externalDataSourceCount +
            m.externalCredentialPrincipalCount +
            m.agentCount +
            m.servicePresenceStatusCount +
            m.genComputingSummaryDefCount +
            m.emailRoutingAddressCount;

          // Shape metrics for the completed parse. Counts only — no
          // customer-authored labels or api names ever land in telemetry.
          span.setAttribute('objectCount', String(m.objectCount));
          span.setAttribute('fieldCount', String(m.fieldCount));
          span.setAttribute('userPermissionCount', String(m.userPermissionCount));
          span.setAttribute('totalGrants', String(totalGrants));

          // Parse reliability: a permission set with zero grants is legitimate
          // (a placeholder shell) but worth tracking so a regression in a
          // grant-type extractor doesn't silently hide behind that exception.
          if (totalGrants === 0) {
            telemetry.sendEvent(
              'permissionset.parse_incomplete',
              { pluginId: 'permissionset', reason: 'no_grants' },
              { objectCount: m.objectCount, fieldCount: m.fieldCount }
            );
            log.warn(
              `Permission set parse produced no grants (objects=${m.objectCount}, fields=${m.fieldCount})`
            );
          }

          telemetry.sendEvent(
            'permissionset.parse_complete',
            { pluginId: 'permissionset' },
            {
              objectCount: m.objectCount,
              fieldCount: m.fieldCount,
              userPermissionCount: m.userPermissionCount,
              totalGrants,
            }
          );

          log.info(
            `Parsed permission set (objects=${m.objectCount}, fields=${m.fieldCount}, grants=${totalGrants})`
          );

          return data;
        } catch (error) {
          if (isPluginError(error)) {
            telemetry.sendEvent('permissionset.parse_error', { pluginId: 'permissionset' }, {});
            throw error;
          }
          telemetry.sendEvent('permissionset.parse_error', { pluginId: 'permissionset' }, {});
          const message = error instanceof Error ? error.message : String(error);
          throw ErrorBuilder.create()
            .category(ErrorCategory.Parsing)
            .message(message)
            .context({ fileName })
            .build();
        }
      },
      { pluginId: 'permissionset' }
    );
  }

  /**
   * SelectionGraph projection (vibe-edit). Thin delegate — all logic lives in
   * `permissionsetSelectionGraph.ts` so it's unit-testable without the parser
   * and shares its id helpers with the UI (C4 determinism). The framework calls
   * this once per visualize, error-isolates it, and forwards the array on
   * PLUGIN_DATA_RESPONSE / PLUGIN_DATA_UPDATE.
   */
  getSelectableNodes(data: PermissionSetData): SelectableNode[] {
    return permissionsetSelectableNodes(data);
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
      data.metadata.recordTypeCount +
      data.metadata.customMetadataTypeCount +
      data.metadata.customSettingCount +
      data.metadata.externalDataSourceCount +
      data.metadata.externalCredentialPrincipalCount +
      data.metadata.agentCount +
      data.metadata.servicePresenceStatusCount +
      data.metadata.genComputingSummaryDefCount +
      data.metadata.emailRoutingAddressCount;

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
        .context({ fileName: basename(filePath) })
        .build();
    }

    const root = parsed.PermissionSet;
    if (!root) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message('Invalid permission set metadata: missing PermissionSet root element')
        .context({ fileName: basename(filePath) })
        .build();
    }

    const apiName = this.deriveApiName(filePath);

    const objectPermissions = parseObjectPermissions(root);
    const fieldPermissions = parseFieldPermissions(root);
    const userPermissions = parseUserPermissions(root);
    const apexClassAccesses = parseApexClasses(root);
    const apexPageAccesses = parseApexPages(root);
    const customPermissions = parseCustomPermissions(root);
    const flowAccesses = parseFlowAccesses(root);
    const tabSettings = parseTabSettings(root);
    const applicationVisibilities = parseApplicationVisibilities(root);
    const recordTypeVisibilities = parseRecordTypeVisibilities(root);
    const customMetadataTypeAccesses = parseCustomMetadataTypeAccesses(root);
    const customSettingAccesses = parseCustomSettingAccesses(root);
    const externalDataSourceAccesses = parseExternalDataSourceAccesses(root);
    const externalCredentialPrincipalAccesses = parseExternalCredentialPrincipalAccesses(root);
    const agentAccesses = parseAgentAccesses(root);
    const servicePresenceStatusAccesses = parseServicePresenceStatusAccesses(root);
    const genComputingSummaryDefAccesses = parseGenComputingSummaryDefAccesses(root);
    const emailRoutingAddressAccesses = parseEmailRoutingAddressAccesses(root);

    return {
      apiName,
      filePath,
      label: str(root.label) ?? apiName,
      description: str(root.description),
      license: str(root.license),
      hasActivationRequired: bool(root.hasActivationRequired),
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
      customMetadataTypeAccesses,
      customSettingAccesses,
      externalDataSourceAccesses,
      externalCredentialPrincipalAccesses,
      agentAccesses,
      servicePresenceStatusAccesses,
      genComputingSummaryDefAccesses,
      emailRoutingAddressAccesses,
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
        customMetadataTypeCount: customMetadataTypeAccesses.length,
        customSettingCount: customSettingAccesses.length,
        externalDataSourceCount: externalDataSourceAccesses.length,
        externalCredentialPrincipalCount: externalCredentialPrincipalAccesses.length,
        agentCount: agentAccesses.length,
        servicePresenceStatusCount: servicePresenceStatusAccesses.length,
        genComputingSummaryDefCount: genComputingSummaryDefAccesses.length,
        emailRoutingAddressCount: emailRoutingAddressAccesses.length,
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
    return base.replace('.permissionset-meta.xml', '').replace('.permissionset', '');
  }
}
