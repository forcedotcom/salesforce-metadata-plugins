/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Parser for DevOps Center payloads.
 *
 * The DevOps Center plugin is payload-only: a host extension pushes a snapshot
 * with `sf.metadata.viz.showVisualizerData`, the framework selects this plugin
 * by id, and `visualizeData` hands the payload to `parseContent`. Live updates
 * from `sf.metadata.viz.updateVisualizerData` take the same path. The file-path
 * `parse` stub always throws.
 */

import {
  IMetadataParser,
  IPlatformContext,
  ILogger,
  ITelemetry,
  NoOpTelemetry,
  ValidationResult,
} from '@salesforce/metadata-core-sdk';
import {
  DEVOPS_CENTER_PLUGIN_ID,
  DevOpsCenterValidationFailure,
  validateDevOpsCenterViewData,
  type DevOpsCenterPayload,
  type DevOpsCenterPipelineDetails,
  type DevOpsCenterValidationIssue,
  type DevOpsCenterViewData,
} from './types/index.js';

const UNEXPECTED_ERROR_CODE = 'UNEXPECTED_ERROR';

function formatIssue(issue: DevOpsCenterValidationIssue): string {
  return `${issue.path || '(root)'}: ${issue.message}`;
}

/**
 * Copy validated input into the exact contract. Unknown fields are dropped,
 * omitted collections become empty arrays and omitted record fields become
 * `null` (`[]` for `pipelineIds`), so the view always gets every field.
 */
function canonicalizeDevOpsCenterData(payload: DevOpsCenterPayload): DevOpsCenterViewData {
  return {
    schemaVersion: payload.schemaVersion,
    viewState: payload.viewState,
    fetchedAt: payload.fetchedAt,
    projects: (payload.projects ?? []).map((project) => ({
      id: project.id,
      name: project.name,
      pipelineIds: [...(project.pipelineIds ?? [])],
    })),
    pipelines: (payload.pipelines ?? []).map((pipeline) => ({
      id: pipeline.id,
      name: pipeline.name,
      isActive: pipeline.isActive,
    })),
    stages: (payload.stages ?? []).map((stage) => ({
      id: stage.id,
      name: stage.name,
      pipelineId: stage.pipelineId ?? null,
      nextStageId: stage.nextStageId ?? null,
      environmentId: stage.environmentId ?? null,
      branchName: stage.branchName ?? null,
      isBundled: stage.isBundled ?? null,
    })),
    environments: (payload.environments ?? []).map((environment) => ({
      id: environment.id,
      name: environment.name,
      orgType: environment.orgType,
      isDevEnvironment: environment.isDevEnvironment,
    })),
    workItems: (payload.workItems ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      subject: item.subject,
      status: item.status,
      projectId: item.projectId,
      stageId: item.stageId,
      developmentEnvironmentId: item.developmentEnvironmentId ?? null,
      assigneeName: item.assigneeName,
      lastModified: item.lastModified ?? null,
    })),
    ...(payload.totalWorkItemCount === undefined
      ? {}
      : { totalWorkItemCount: payload.totalWorkItemCount }),
    ...(payload.promotions === undefined
      ? {}
      : {
          promotions: payload.promotions.map((promotion) => ({
            id: promotion.id,
            targetStageId: promotion.targetStageId,
            status: promotion.status,
            workItemIds: [...promotion.workItemIds],
          })),
        }),
    ...(payload.error === undefined
      ? {}
      : { error: { code: payload.error.code, message: payload.error.message } }),
    ...(payload.view === undefined ? {} : { view: payload.view }),
    ...(payload.pipelineView === undefined
      ? {}
      : { pipelineView: canonicalizePipelineDetails(payload.pipelineView) }),
  };
}

function canonicalizePipelineDetails(
  details: DevOpsCenterPipelineDetails
): DevOpsCenterPipelineDetails {
  const { repository, stageTests } = details;
  return {
    pipelineId: details.pipelineId,
    repository:
      repository === null
        ? null
        : { provider: repository.provider, owner: repository.owner, name: repository.name },
    developmentEnvironmentCount: details.developmentEnvironmentCount,
    vibeEnvironmentName: details.vibeEnvironmentName,
    stageTests:
      stageTests === null
        ? null
        : stageTests.map((tests) => ({
            stageId: tests.stageId,
            testSuiteCount: tests.testSuiteCount,
            lastExecutionStatus: tests.lastExecutionStatus,
          })),
    latestPromotions: details.latestPromotions.map((promotion) => ({
      id: promotion.id,
      stageId: promotion.stageId,
      completionDate: promotion.completionDate,
      workItemIds: [...promotion.workItemIds],
    })),
  };
}

export class DevOpsCenterParser implements IMetadataParser<DevOpsCenterViewData> {
  private logger?: ILogger;
  private telemetry: ITelemetry = new NoOpTelemetry();

  /** Store platform services. Called by the visualizer during `initialize()`. */
  setPlatformContext(context: IPlatformContext): void {
    this.logger = context.logger.createChild('DevOpsCenterParser');
    this.telemetry = context.telemetry.createChild({ component: 'DevOpsCenterParser' });
  }

  /**
   * Validate a raw payload and return the canonical view data. On failure,
   * telemetry gets only the fixed error codes and the caller gets a generic
   * error, never payload content.
   */
  async parseContent(raw: unknown): Promise<DevOpsCenterViewData> {
    const telemetry = this.telemetry;
    return telemetry.withSpan(
      'devopscenter.parse',
      async (span) => {
        try {
          const result = validateDevOpsCenterViewData(raw);
          if (!result.valid) {
            throw new DevOpsCenterValidationFailure(result.errors);
          }
          const data = canonicalizeDevOpsCenterData(raw as DevOpsCenterPayload);
          const warningCodes = [...new Set(result.warnings.map((w) => w.code))].sort().join(',');
          span.setAttribute('viewState', data.viewState);
          span.setAttribute('workItemCount', data.workItems.length);
          telemetry.sendEvent(
            'devopscenter.parse_complete',
            { pluginId: DEVOPS_CENTER_PLUGIN_ID, viewState: data.viewState, warningCodes },
            {
              projectCount: data.projects.length,
              stageCount: data.stages.length,
              workItemCount: data.workItems.length,
            }
          );
          this.logger?.info(
            `Parsed DevOps Center payload (${data.viewState}, ${data.workItems.length} work items).`
          );
          return data;
        } catch (error) {
          const validationCodes =
            error instanceof DevOpsCenterValidationFailure
              ? error.codes.join(',')
              : UNEXPECTED_ERROR_CODE;
          const validationErrorCount =
            error instanceof DevOpsCenterValidationFailure ? error.errorCount : 1;

          span.setAttribute('validationCodes', validationCodes);
          span.setAttribute('validationErrorCount', validationErrorCount);
          telemetry.sendEvent(
            'devopscenter.parse_error',
            { pluginId: DEVOPS_CENTER_PLUGIN_ID, validationCodes },
            { validationErrorCount }
          );
          throw new Error('Invalid DevOps Center payload.');
        }
      },
      { pluginId: DEVOPS_CENTER_PLUGIN_ID }
    );
  }

  /**
   * File-path entry point required by {@link IMetadataParser}. This plugin never
   * takes part in file selection, so a call here is a misroute.
   */
  async parse(_filePath: string): Promise<DevOpsCenterViewData> {
    throw new Error('DevOps Center is payload-only; invoke via the by-id in-memory path');
  }

  /** Framework validation hook, run after parsing. Maps issues to strings. */
  validate(data: DevOpsCenterViewData): ValidationResult {
    const result = validateDevOpsCenterViewData(data);
    return {
      valid: result.valid,
      errors: result.errors.map(formatIssue),
      warnings: result.warnings.map(formatIssue),
    };
  }
}
