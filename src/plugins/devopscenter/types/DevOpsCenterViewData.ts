/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Payload contract for the DevOps Center plugin.
 *
 * A host fetches a snapshot of DevOps Center records from the org and pushes it
 * in memory. In VS Code, a host extension calls `sf.metadata.viz.showVisualizerData`
 * and later `sf.metadata.viz.updateVisualizerData`, which updates the mounted view
 * in place. In Builder Central, the chat posts the snapshot to the metadata
 * visualization service, which parses it with this plugin. Records are flat and
 * reference each other by id, because the visualizer's payload snapshot rejects
 * any object that appears twice.
 *
 * The collections map to the DevOps Center standard objects in core:
 * `DevopsProject`, `DevopsPipeline`, `DevopsPipelineStage`, `DevopsEnvironment`
 * and `WorkItem`. The field-by-field mapping lives in the knowledge base
 * (`devops-center-visualization.md`, "Data contract").
 */

export const DEVOPS_CENTER_PLUGIN_ID = 'devopscenter';

export const DEVOPS_CENTER_SCHEMA_VERSION = 1;

/**
 * `ready`: a complete snapshot. `empty`: the host has nothing to show yet (for
 * example, no project selected). `loading` and `error` may still carry the last
 * snapshot, which the view keeps showing.
 */
export type DevOpsCenterViewState = 'ready' | 'empty' | 'loading' | 'error';

export const DEVOPS_CENTER_VIEW_STATES: readonly DevOpsCenterViewState[] = [
  'ready',
  'empty',
  'loading',
  'error',
];

/** `WorkItem.Status` values in core 264 (API 68.0). `NEW` is the default. */
export const WORK_ITEM_STATUSES = [
  'NEW',
  'PLANNED',
  'IN_PROGRESS',
  'IN_REVIEW',
  'READY_TO_PROMOTE',
  'MERGE_CONFLICT',
  'PROMOTED',
  'CLOSED',
  'NEVERED',
  'COMBINED',
  'MIGRATION_PENDING',
] as const;

export type WorkItemStatus = (typeof WORK_ITEM_STATUSES)[number];

export interface DevOpsCenterProject {
  id: string;
  name: string;
  /** From the `DevopsProjectPipeline` junction. Projects and pipelines are many-to-many. */
  pipelineIds: string[];
}

export interface DevOpsCenterPipeline {
  id: string;
  name: string;
  isActive: boolean;
}

export interface DevOpsCenterStage {
  id: string;
  name: string;
  /** `null` when the host didn't send it. */
  pipelineId: string | null;
  /**
   * `null` on the last stage, or when the host didn't send it. Stages have no
   * order field, so follow this link.
   */
  nextStageId: string | null;
  environmentId: string | null;
  branchName: string | null;
  /** `null` when the host didn't send it. */
  isBundled: boolean | null;
}

export interface DevOpsCenterEnvironment {
  id: string;
  name: string;
  orgType: string | null;
  isDevEnvironment: boolean;
}

export interface DevOpsCenterWorkItem {
  id: string;
  /** The autonumber name, for example `WI-000123`. */
  name: string;
  subject: string;
  /** A `WorkItem.Status` value, possibly one this plugin doesn't know yet. */
  status: string;
  projectId: string;
  /** `WorkItem.DevopsPipelineStageId`, the work item's current stage. `null` when it has none. */
  stageId: string | null;
  developmentEnvironmentId: string | null;
  assigneeName: string | null;
  /** ISO 8601, or `null` when the host didn't send it. */
  lastModified: string | null;
}

/** An in-flight promotion. The host sends only promotions that haven't finished. */
export interface DevOpsCenterPromotion {
  id: string;
  targetStageId: string;
  status: string;
  workItemIds: string[];
}

export interface DevOpsCenterError {
  code: string;
  message: string;
}

/**
 * Which page the view shows. `work-items`, the default, is the Kanban board.
 * `pipeline` is one pipeline's stages, like the pipeline page in core.
 */
export type DevOpsCenterViewKind = 'work-items' | 'pipeline';

export const DEVOPS_CENTER_VIEW_KINDS: readonly DevOpsCenterViewKind[] = ['work-items', 'pipeline'];

/** The pipeline's `SourceCodeRepository`. */
export interface DevOpsCenterRepository {
  /** `Provider`, for example `GITHUB`. */
  provider: string | null;
  /** `RepositoryOwner`. */
  owner: string | null;
  name: string;
}

/** A stage's tests, from its `DevopsPipelineStageTrigger` records. */
export interface DevOpsCenterStageTests {
  stageId: string;
  /** Test suites across the stage's triggers. 0 means no test plan is assigned. */
  testSuiteCount: number;
  /** `LastExecutionStatus` (`Passed`, `Failed`, `InProgress`, `Error`), or `null` before the first run. */
  lastExecutionStatus: string | null;
}

/** A finished promotion (`DevopsPipelnStgProm` with status `SUCCESS`) into a stage. */
export interface DevOpsCenterCompletedPromotion {
  id: string;
  stageId: string;
  /** ISO 8601 `CompletionDate`, or `null` when the host doesn't have it. */
  completionDate: string | null;
  /** From `DevopsPipelnStgPromWkItem`. The work items are in `workItems`. */
  workItemIds: string[];
}

/**
 * What the pipeline page shows beyond the collections. The pipeline, its stages,
 * their environments and the work items in the pipeline's projects come in the
 * collections as usual.
 */
export interface DevOpsCenterPipelineDetails {
  /** The pipeline to show, one of `pipelines`. */
  pipelineId: string;
  repository: DevOpsCenterRepository | null;
  /** `DevopsPipelineEnvironment` rows whose environment is a development environment. */
  developmentEnvironmentCount: number;
  /** The pipeline environment with `IsVibeEnvironment`, or `null` when none is set. */
  vibeEnvironmentName: string | null;
  /** One entry per stage that has triggers, or `null` when the host can't read them. */
  stageTests: DevOpsCenterStageTests[] | null;
  /** The newest finished promotions into the final stage. The page shows three. */
  latestPromotions: DevOpsCenterCompletedPromotion[];
}

/** The parsed view data. The parser always fills every collection. */
export interface DevOpsCenterViewData {
  schemaVersion: typeof DEVOPS_CENTER_SCHEMA_VERSION;
  viewState: DevOpsCenterViewState;
  /** ISO 8601. When the host fetched this snapshot. */
  fetchedAt: string;
  projects: DevOpsCenterProject[];
  pipelines: DevOpsCenterPipeline[];
  stages: DevOpsCenterStage[];
  environments: DevOpsCenterEnvironment[];
  workItems: DevOpsCenterWorkItem[];
  /**
   * How many work items the source has, when the host sent only some of them,
   * for example the first 50. The board then reads "50 of 627 Work Items".
   */
  totalWorkItemCount?: number;
  promotions?: DevOpsCenterPromotion[];
  /** Set when `viewState` is `error`. */
  error?: DevOpsCenterError;
  /** Left out for the work item board. */
  view?: DevOpsCenterViewKind;
  /** Sent with `view: 'pipeline'`. */
  pipelineView?: DevOpsCenterPipelineDetails;
}

export type DevOpsCenterCollectionKey =
  | 'projects'
  | 'pipelines'
  | 'stages'
  | 'environments'
  | 'workItems';

type Omittable<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/**
 * Record fields a host may not know. A host may leave one out, and the parser
 * stores `null` (`[]` for `pipelineIds`). For example, Builder Central's chat
 * gets its rows from the sf CLI, which returns no `isBundled` or `lastModified`.
 * The stage and the assignee are never omittable, so a missing value can't be
 * read as "none".
 */
export const DEVOPS_CENTER_OMITTABLE_FIELDS = {
  projects: ['pipelineIds'],
  stages: ['pipelineId', 'nextStageId', 'environmentId', 'branchName', 'isBundled'],
  workItems: ['developmentEnvironmentId', 'lastModified'],
} as const satisfies {
  projects: readonly (keyof DevOpsCenterProject)[];
  stages: readonly (keyof DevOpsCenterStage)[];
  workItems: readonly (keyof DevOpsCenterWorkItem)[];
};

type OmittableField<K extends keyof typeof DEVOPS_CENTER_OMITTABLE_FIELDS> =
  (typeof DEVOPS_CENTER_OMITTABLE_FIELDS)[K][number];

export type DevOpsCenterProjectInput = Omittable<DevOpsCenterProject, OmittableField<'projects'>>;
export type DevOpsCenterStageInput = Omittable<DevOpsCenterStage, OmittableField<'stages'>>;
export type DevOpsCenterWorkItemInput = Omittable<
  DevOpsCenterWorkItem,
  OmittableField<'workItems'>
>;

/**
 * What a host sends. Collections may be omitted unless `viewState` is `ready`,
 * so a host can push a bare `loading` or `error` state. Within a record, only
 * the fields in {@link DEVOPS_CENTER_OMITTABLE_FIELDS} may be omitted.
 */
export interface DevOpsCenterPayload extends Omit<DevOpsCenterViewData, DevOpsCenterCollectionKey> {
  projects?: DevOpsCenterProjectInput[];
  pipelines?: DevOpsCenterPipeline[];
  stages?: DevOpsCenterStageInput[];
  environments?: DevOpsCenterEnvironment[];
  workItems?: DevOpsCenterWorkItemInput[];
}
