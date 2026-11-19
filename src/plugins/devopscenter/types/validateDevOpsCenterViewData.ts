/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  DEVOPS_CENTER_OMITTABLE_FIELDS,
  DEVOPS_CENTER_SCHEMA_VERSION,
  DEVOPS_CENTER_VIEW_KINDS,
  DEVOPS_CENTER_VIEW_STATES,
  WORK_ITEM_STATUSES,
  type DevOpsCenterCompletedPromotion,
  type DevOpsCenterEnvironment,
  type DevOpsCenterPayload,
  type DevOpsCenterPipeline,
  type DevOpsCenterProject,
  type DevOpsCenterProjectInput,
  type DevOpsCenterPromotion,
  type DevOpsCenterRepository,
  type DevOpsCenterStage,
  type DevOpsCenterStageInput,
  type DevOpsCenterStageTests,
  type DevOpsCenterWorkItem,
  type DevOpsCenterWorkItemInput,
} from './DevOpsCenterViewData.js';

export interface DevOpsCenterValidationIssue {
  /** Structural path such as `workItems[3].stageId`. Never contains payload values. */
  path: string;
  code: string;
  /** Content-free description, safe for logs and telemetry. */
  message: string;
}

export interface DevOpsCenterValidationResult {
  valid: boolean;
  errors: DevOpsCenterValidationIssue[];
  warnings: DevOpsCenterValidationIssue[];
}

/**
 * Content-free failure raised by {@link assertDevOpsCenterPayload}. Callers get
 * only the fixed code vocabulary and the error count, which are safe for telemetry.
 */
export class DevOpsCenterValidationFailure extends Error {
  public readonly codes: readonly string[];
  public readonly errorCount: number;

  public constructor(errors: readonly DevOpsCenterValidationIssue[]) {
    const codes = Object.freeze([...new Set(errors.map((error) => error.code))].sort());
    super(`Invalid DevOps Center payload (${codes.join(', ')}).`);
    this.name = 'DevOpsCenterValidationFailure';
    this.codes = codes;
    this.errorCount = errors.length;
  }
}

type FieldKind =
  | 'required'
  | 'text'
  | 'optionalRef'
  | 'optionalText'
  | 'boolean'
  | 'optionalBoolean'
  | 'refList'
  | 'count';

type RecordShape<T> = Record<keyof T, FieldKind>;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

const FIELD_CHECKS: Record<FieldKind, { test: (v: unknown) => boolean; expected: string }> = {
  required: { test: isNonEmptyString, expected: 'a non-empty string' },
  text: { test: (v) => typeof v === 'string', expected: 'a string' },
  optionalRef: { test: (v) => v === null || isNonEmptyString(v), expected: 'null or an id' },
  optionalText: { test: (v) => v === null || typeof v === 'string', expected: 'null or a string' },
  boolean: { test: (v) => typeof v === 'boolean', expected: 'a boolean' },
  optionalBoolean: {
    test: (v) => v === null || typeof v === 'boolean',
    expected: 'null or a boolean',
  },
  refList: {
    test: (v) => Array.isArray(v) && (v as unknown[]).every(isNonEmptyString),
    expected: 'an array of ids',
  },
  count: {
    test: (v) => Number.isSafeInteger(v) && (v as number) >= 0,
    expected: 'a non-negative integer',
  },
};

const PROJECT_SHAPE: RecordShape<DevOpsCenterProject> = {
  id: 'required',
  name: 'text',
  pipelineIds: 'refList',
};

const PIPELINE_SHAPE: RecordShape<DevOpsCenterPipeline> = {
  id: 'required',
  name: 'text',
  isActive: 'boolean',
};

const STAGE_SHAPE: RecordShape<DevOpsCenterStage> = {
  id: 'required',
  name: 'text',
  pipelineId: 'optionalRef',
  nextStageId: 'optionalRef',
  environmentId: 'optionalRef',
  branchName: 'optionalText',
  isBundled: 'optionalBoolean',
};

const ENVIRONMENT_SHAPE: RecordShape<DevOpsCenterEnvironment> = {
  id: 'required',
  name: 'text',
  orgType: 'optionalText',
  isDevEnvironment: 'boolean',
};

const WORK_ITEM_SHAPE: RecordShape<DevOpsCenterWorkItem> = {
  id: 'required',
  name: 'required',
  subject: 'text',
  status: 'required',
  projectId: 'required',
  stageId: 'optionalRef',
  developmentEnvironmentId: 'optionalRef',
  assigneeName: 'optionalText',
  lastModified: 'optionalText',
};

const PROMOTION_SHAPE: RecordShape<DevOpsCenterPromotion> = {
  id: 'required',
  targetStageId: 'required',
  status: 'required',
  workItemIds: 'refList',
};

const REPOSITORY_SHAPE: RecordShape<DevOpsCenterRepository> = {
  provider: 'optionalText',
  owner: 'optionalText',
  name: 'text',
};

const STAGE_TESTS_SHAPE: RecordShape<DevOpsCenterStageTests> = {
  stageId: 'required',
  testSuiteCount: 'count',
  lastExecutionStatus: 'optionalText',
};

const COMPLETED_PROMOTION_SHAPE: RecordShape<DevOpsCenterCompletedPromotion> = {
  id: 'required',
  stageId: 'required',
  completionDate: 'optionalText',
  workItemIds: 'refList',
};

/** The scalar fields of `pipelineView`. Its lists and repository are checked on their own. */
const PIPELINE_DETAILS_SHAPE: Record<string, FieldKind> = {
  pipelineId: 'required',
  developmentEnvironmentCount: 'count',
  vibeEnvironmentName: 'optionalText',
};

const VIEW_STATES = new Set<string>(DEVOPS_CENTER_VIEW_STATES);
const VIEW_KINDS = new Set<string>(DEVOPS_CENTER_VIEW_KINDS);
const KNOWN_STATUSES = new Set<string>(WORK_ITEM_STATUSES);

function isTimestamp(value: string): boolean {
  return !Number.isNaN(Date.parse(value));
}

/**
 * Validate a raw payload against the DevOps Center contract.
 *
 * The visualizer's command host has already copied the payload into plain JSON
 * (no accessors, shared references or class instances), so this checks shape,
 * id uniqueness and references only. Broken references and unknown statuses are
 * warnings: the board can still show those work items, or list them as off the board.
 */
export function validateDevOpsCenterViewData(value: unknown): DevOpsCenterValidationResult {
  const errors: DevOpsCenterValidationIssue[] = [];
  const warnings: DevOpsCenterValidationIssue[] = [];
  const err = (path: string, code: string, message: string) => errors.push({ path, code, message });
  const warn = (path: string, code: string, message: string) =>
    warnings.push({ path, code, message });

  if (!isObject(value)) {
    err('', 'INVALID_ROOT', 'expected an object.');
    return { valid: false, errors, warnings };
  }
  const root = value;

  if (root.schemaVersion !== DEVOPS_CENTER_SCHEMA_VERSION) {
    err('schemaVersion', 'UNSUPPORTED_SCHEMA_VERSION', `expected ${DEVOPS_CENTER_SCHEMA_VERSION}.`);
  }
  if (typeof root.viewState !== 'string' || !VIEW_STATES.has(root.viewState)) {
    err('viewState', 'INVALID_VIEW_STATE', 'expected ready, empty, loading or error.');
  }
  if (typeof root.fetchedAt !== 'string') {
    err('fetchedAt', 'INVALID_FIELD', 'expected an ISO 8601 string.');
  } else if (!isTimestamp(root.fetchedAt)) {
    warn('fetchedAt', 'INVALID_TIMESTAMP', 'not a parseable date.');
  }

  const collectionsRequired = root.viewState === 'ready';

  function checkFields(
    path: string,
    item: Record<string, unknown>,
    shape: Record<string, FieldKind>,
    omittable: readonly string[] = []
  ): boolean {
    let recordValid = true;
    for (const [field, kind] of Object.entries(shape)) {
      if (item[field] === undefined && omittable.includes(field)) {
        continue;
      }
      const check = FIELD_CHECKS[kind];
      if (!check.test(item[field])) {
        err(`${path}.${field}`, 'INVALID_FIELD', `expected ${check.expected}.`);
        recordValid = false;
      }
    }
    return recordValid;
  }

  function checkRecords<T>(
    key: string,
    raw: unknown,
    shape: RecordShape<T>,
    omittable: readonly string[] = []
  ): T[] {
    if (!Array.isArray(raw)) {
      err(key, 'INVALID_COLLECTION', 'expected an array.');
      return [];
    }
    const items: readonly unknown[] = raw;
    const records: T[] = [];
    const seenIds = new Set<string>();
    items.forEach((item, index) => {
      const path = `${key}[${index}]`;
      if (!isObject(item)) {
        err(path, 'INVALID_RECORD', 'expected an object.');
        return;
      }
      const recordValid = checkFields(path, item, shape, omittable);
      if (isNonEmptyString(item.id)) {
        if (seenIds.has(item.id)) {
          err(`${path}.id`, 'DUPLICATE_ID', 'id is used by another record in this collection.');
        }
        seenIds.add(item.id);
      }
      if (recordValid) {
        // Every contract field passed its check above.
        records.push(item as unknown as T);
      }
    });
    return records;
  }

  function checkCollection<T>(
    key: string,
    shape: RecordShape<T>,
    required: boolean,
    omittable: readonly string[] = []
  ): T[] {
    const raw = root[key];
    if (raw === undefined && !required) {
      return [];
    }
    return checkRecords(key, raw, shape, omittable);
  }

  const projects = checkCollection<DevOpsCenterProjectInput>(
    'projects',
    PROJECT_SHAPE,
    collectionsRequired,
    DEVOPS_CENTER_OMITTABLE_FIELDS.projects
  );
  const pipelines = checkCollection<DevOpsCenterPipeline>(
    'pipelines',
    PIPELINE_SHAPE,
    collectionsRequired
  );
  const stages = checkCollection<DevOpsCenterStageInput>(
    'stages',
    STAGE_SHAPE,
    collectionsRequired,
    DEVOPS_CENTER_OMITTABLE_FIELDS.stages
  );
  const environments = checkCollection<DevOpsCenterEnvironment>(
    'environments',
    ENVIRONMENT_SHAPE,
    collectionsRequired
  );
  const workItems = checkCollection<DevOpsCenterWorkItemInput>(
    'workItems',
    WORK_ITEM_SHAPE,
    collectionsRequired,
    DEVOPS_CENTER_OMITTABLE_FIELDS.workItems
  );
  const promotions = checkCollection<DevOpsCenterPromotion>('promotions', PROMOTION_SHAPE, false);

  const total = root.totalWorkItemCount;
  if (total !== undefined && !(Number.isSafeInteger(total) && (total as number) >= 0)) {
    err('totalWorkItemCount', 'INVALID_FIELD', 'expected a non-negative integer.');
  }

  if (root.error === undefined) {
    if (root.viewState === 'error') {
      warn('error', 'MISSING_ERROR_DETAILS', 'viewState is error but no error was sent.');
    }
  } else if (
    !isObject(root.error) ||
    typeof root.error.code !== 'string' ||
    typeof root.error.message !== 'string'
  ) {
    err('error', 'INVALID_FIELD', 'expected an object with string code and message.');
  }

  if (root.view !== undefined && !(typeof root.view === 'string' && VIEW_KINDS.has(root.view))) {
    err('view', 'INVALID_FIELD', 'expected work-items or pipeline.');
  }
  const details = root.pipelineView;
  let stageTests: DevOpsCenterStageTests[] = [];
  let latestPromotions: DevOpsCenterCompletedPromotion[] = [];
  if (details === undefined) {
    // Without it a ready pipeline page has no pipeline to show.
    if (root.view === 'pipeline' && collectionsRequired) {
      err('pipelineView', 'INVALID_FIELD', 'view is pipeline but no pipelineView was sent.');
    }
  } else if (!isObject(details)) {
    err('pipelineView', 'INVALID_FIELD', 'expected an object.');
  } else {
    checkFields('pipelineView', details, PIPELINE_DETAILS_SHAPE);
    if (details.repository !== null) {
      if (isObject(details.repository)) {
        checkFields('pipelineView.repository', details.repository, REPOSITORY_SHAPE);
      } else {
        err('pipelineView.repository', 'INVALID_FIELD', 'expected null or an object.');
      }
    }
    if (details.stageTests !== null) {
      stageTests = checkRecords('pipelineView.stageTests', details.stageTests, STAGE_TESTS_SHAPE);
    }
    latestPromotions = checkRecords(
      'pipelineView.latestPromotions',
      details.latestPromotions,
      COMPLETED_PROMOTION_SHAPE
    );
  }

  // Reference checks need trustworthy records. On any error the payload is
  // rejected anyway, and the indexes below would no longer match the input.
  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  const idsOf = (records: readonly { id: string }[]) => new Set(records.map((r) => r.id));
  const pipelineIds = idsOf(pipelines);
  const stageIds = idsOf(stages);
  const environmentIds = idsOf(environments);
  const projectIds = idsOf(projects);
  const workItemIds = idsOf(workItems);
  const checkRef = (
    path: string,
    id: string | null | undefined,
    known: Set<string>,
    target: string
  ) => {
    if (typeof id === 'string' && !known.has(id)) {
      warn(path, 'UNKNOWN_REFERENCE', `references a ${target} that is not in the payload.`);
    }
  };

  projects.forEach((project, i) =>
    (project.pipelineIds ?? []).forEach((id, j) =>
      checkRef(`projects[${i}].pipelineIds[${j}]`, id, pipelineIds, 'pipeline')
    )
  );
  stages.forEach((stage, i) => {
    checkRef(`stages[${i}].pipelineId`, stage.pipelineId, pipelineIds, 'pipeline');
    checkRef(`stages[${i}].nextStageId`, stage.nextStageId, stageIds, 'stage');
    checkRef(`stages[${i}].environmentId`, stage.environmentId, environmentIds, 'environment');
  });
  workItems.forEach((item, i) => {
    const path = `workItems[${i}]`;
    checkRef(`${path}.projectId`, item.projectId, projectIds, 'project');
    checkRef(`${path}.stageId`, item.stageId, stageIds, 'stage');
    checkRef(
      `${path}.developmentEnvironmentId`,
      item.developmentEnvironmentId,
      environmentIds,
      'environment'
    );
    if (!KNOWN_STATUSES.has(item.status)) {
      warn(`${path}.status`, 'UNKNOWN_STATUS', 'not a WorkItem.Status value this plugin knows.');
    }
    if (typeof item.lastModified === 'string' && !isTimestamp(item.lastModified)) {
      warn(`${path}.lastModified`, 'INVALID_TIMESTAMP', 'not a parseable date.');
    }
  });
  if (typeof total === 'number' && total < workItems.length) {
    // The view counts the work items it got instead.
    warn('totalWorkItemCount', 'TOTAL_BELOW_SENT', 'is less than the number of work items sent.');
  }
  promotions.forEach((promotion, i) => {
    checkRef(`promotions[${i}].targetStageId`, promotion.targetStageId, stageIds, 'stage');
    promotion.workItemIds.forEach((id, j) =>
      checkRef(`promotions[${i}].workItemIds[${j}]`, id, workItemIds, 'work item')
    );
  });
  if (isObject(details)) {
    checkRef('pipelineView.pipelineId', details.pipelineId as string, pipelineIds, 'pipeline');
  }
  stageTests.forEach((tests, i) =>
    checkRef(`pipelineView.stageTests[${i}].stageId`, tests.stageId, stageIds, 'stage')
  );
  latestPromotions.forEach((promotion, i) => {
    const path = `pipelineView.latestPromotions[${i}]`;
    checkRef(`${path}.stageId`, promotion.stageId, stageIds, 'stage');
    promotion.workItemIds.forEach((id, j) =>
      checkRef(`${path}.workItemIds[${j}]`, id, workItemIds, 'work item')
    );
    if (typeof promotion.completionDate === 'string' && !isTimestamp(promotion.completionDate)) {
      warn(`${path}.completionDate`, 'INVALID_TIMESTAMP', 'not a parseable date.');
    }
  });

  return { valid: true, errors, warnings };
}

export function isDevOpsCenterPayload(value: unknown): value is DevOpsCenterPayload {
  return validateDevOpsCenterViewData(value).valid;
}

/** Return the payload typed, or throw a content-free {@link DevOpsCenterValidationFailure}. */
export function assertDevOpsCenterPayload(value: unknown): DevOpsCenterPayload {
  const result = validateDevOpsCenterViewData(value);
  if (!result.valid) {
    throw new DevOpsCenterValidationFailure(result.errors);
  }
  return value as DevOpsCenterPayload;
}
