/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * View model for the pipeline page. Kept out of the components so the display
 * rules can be tested without a DOM.
 *
 * The page mirrors the Pipeline Stages tab of a pipeline in core's DevOps
 * Center: an Approved Work Items column, then one column per stage in
 * `NextStageId` order. Each stage shows its environment and test status; the
 * final stage shows its latest promotions. Each lane that can promote carries
 * a {@link PromoteStageParams}; the page turns a click into a host message.
 */

import type {
  DevOpsCenterCompletedPromotion,
  DevOpsCenterPipelineDetails,
  DevOpsCenterRepository,
  DevOpsCenterStage,
  DevOpsCenterStageTests,
  DevOpsCenterViewData,
  DevOpsCenterWorkItem,
} from '../types/index.js';
import { APPROVED_SOURCE_NAME, type PromoteStageParams } from './promoteAction.js';
import { compareNewestFirst, formatTimestamp, toCard, type WorkItemCard } from './workItemBoard.js';

/** Core's `PipelineStageLabels` and pipeline header labels, in English. */
export const PIPELINE_EYEBROW = 'Pipeline';
export const UNNAMED_PIPELINE = 'Unnamed pipeline';
export const APPROVED_COLUMN_NAME = 'Approved Work Items';
export const LATEST_PROMOTIONS_LABEL = 'Latest Promotions';
export const NO_TEST_PLAN_LABEL = 'No test plan assigned';
export const NOT_TESTED_LABEL = 'Not Tested';
export const NOT_SET_LABEL = 'Not Set';
export const NO_VALUE_LABEL = '—';
export const PIPELINE_TABS = ['Pipeline Stages', 'Tests', 'Activity History'] as const;

/** Core shows the three newest finished promotions on the final stage. */
export const LATEST_PROMOTION_COUNT = 3;

/** Statuses of the work items a stage column shows. Ready to Promote has its own column. */
const STAGE_STATUSES = new Set(['PROMOTED', 'CLOSED']);
const APPROVED_STATUS = 'READY_TO_PROMOTE';

const TEST_STATUS_LABELS = new Map<string, string>([
  ['Error', 'Test Run Error'],
  ['Failed', 'Tests Failed'],
  ['InProgress', 'Tests Running'],
  ['Passed', 'Tests Passed'],
]);

/** A finished promotion, shown as one card with its work items. */
export interface PromotionBundle {
  id: string;
  /** "Promoted: Nov 13, 2026, 10:00 AM", or "Promoted" without a date. */
  label: string;
  completionDate: string | null;
  cards: WorkItemCard[];
}

export interface PipelineColumn {
  key: string;
  name: string;
  /** A stage's environment, or the approved column's development environment count. */
  detail: string;
  /** `null` on the approved column, or when the host can't read tests. */
  testStatus: string | null;
  /** What the Promote button sends. `null` on the final stage, or when there is nothing to promote. */
  promote: PromoteStageParams | null;
  /** A bundled stage shows all its work items on one card. */
  bundled: boolean;
  cards: WorkItemCard[];
  /** Set only on the final stage, which shows its latest promotions instead of cards. */
  latestPromotions: PromotionBundle[] | null;
  emptyMessage: string;
}

export interface PipelineSummaryField {
  label: string;
  value: string;
  /** A placeholder such as {@link NOT_SET_LABEL}, shown dimmed. */
  isPlaceholder: boolean;
}

export interface PipelineViewModel {
  id: string;
  name: string;
  fields: PipelineSummaryField[];
  /** The approved column first, then the stages. */
  columns: PipelineColumn[];
  stageCount: number;
}

/**
 * Stages have no order field. Like core, start at the stage no other stage
 * points to and follow `nextStageId`. A broken chain or a cycle can't hide a
 * stage: the ones not reached follow in the order sent.
 */
export function orderStages(stages: readonly DevOpsCenterStage[]): DevOpsCenterStage[] {
  const byId = new Map(stages.map((stage) => [stage.id, stage]));
  const pointedTo = new Set(stages.map((stage) => stage.nextStageId));
  const ordered: DevOpsCenterStage[] = [];
  const seen = new Set<string>();
  let stage = stages.find((candidate) => !pointedTo.has(candidate.id));
  while (stage && !seen.has(stage.id)) {
    ordered.push(stage);
    seen.add(stage.id);
    stage = stage.nextStageId === null ? undefined : byId.get(stage.nextStageId);
  }
  return [...ordered, ...stages.filter((candidate) => !seen.has(candidate.id))];
}

/** "github.com/owner/name" for GitHub, like core's header, else "owner/name". */
export function repositoryLabel(repository: DevOpsCenterRepository | null): string | null {
  if (repository === null || repository.name === '') {
    return null;
  }
  const path = repository.owner ? `${repository.owner}/${repository.name}` : repository.name;
  return repository.provider === 'GITHUB' ? `github.com/${path}` : path;
}

/**
 * Core reads "No test plan assigned" when no test suite runs at the stage, and
 * otherwise the latest result. With several triggers, the worst result wins.
 */
export function stageTestStatus(
  stageId: string,
  stageTests: readonly DevOpsCenterStageTests[] | null
): string | null {
  if (stageTests === null) {
    return null;
  }
  const triggers = stageTests.filter((tests) => tests.stageId === stageId);
  if (triggers.reduce((sum, tests) => sum + tests.testSuiteCount, 0) === 0) {
    return NO_TEST_PLAN_LABEL;
  }
  const statuses = new Set(triggers.map((tests) => tests.lastExecutionStatus));
  for (const [status, label] of TEST_STATUS_LABELS) {
    if (statuses.has(status)) {
      return label;
    }
  }
  const other = triggers.find((tests) => tests.lastExecutionStatus !== null);
  return other?.lastExecutionStatus ?? NOT_TESTED_LABEL;
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

function emptyMessage(name: string): string {
  return `No Work Items in ${name}`;
}

function completionTime(promotion: DevOpsCenterCompletedPromotion): number {
  const ms = promotion.completionDate === null ? Number.NaN : Date.parse(promotion.completionDate);
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms;
}

function promotionBundles(
  stageId: string,
  details: DevOpsCenterPipelineDetails,
  workItemsById: ReadonlyMap<string, DevOpsCenterWorkItem>
): PromotionBundle[] {
  return details.latestPromotions
    .filter((promotion) => promotion.stageId === stageId)
    .sort((a, b) => completionTime(b) - completionTime(a))
    .slice(0, LATEST_PROMOTION_COUNT)
    .map((promotion) => {
      const date =
        promotion.completionDate === null ? null : formatTimestamp(promotion.completionDate);
      return {
        id: promotion.id,
        label: date ? `Promoted: ${date}` : 'Promoted',
        completionDate: promotion.completionDate,
        cards: promotion.workItemIds.flatMap((id) => {
          const item = workItemsById.get(id);
          return item ? [toCard(item)] : [];
        }),
      };
    });
}

function summaryField(label: string, value: string | null, placeholder = NO_VALUE_LABEL) {
  return value
    ? { label, value, isPlaceholder: false }
    : { label, value: placeholder, isPlaceholder: true };
}

/** The pipeline page, or `null` when the host sent no `pipelineView`. */
export function buildPipelineView(data: DevOpsCenterViewData): PipelineViewModel | null {
  const details = data.pipelineView;
  if (!details) {
    return null;
  }
  const { pipelineId } = details;
  const pipeline = data.pipelines.find((candidate) => candidate.id === pipelineId);
  // A stage the host sent without its pipeline still belongs to this page.
  const stages = orderStages(
    data.stages.filter((stage) => stage.pipelineId === pipelineId || stage.pipelineId === null)
  );
  const environmentNames = new Map(data.environments.map((env) => [env.id, env.name]));
  const workItemsById = new Map(data.workItems.map((item) => [item.id, item]));
  const sortedItems = [...data.workItems].sort(compareNewestFirst);
  const firstBundled = stages.findIndex((stage) => stage.isBundled === true);

  const approvedCards = sortedItems.filter((item) => item.status === APPROVED_STATUS).map(toCard);
  const pipelineName = pipeline?.name || UNNAMED_PIPELINE;
  const firstStage = stages.at(0);
  const approved: PipelineColumn = {
    key: 'approved',
    name: APPROVED_COLUMN_NAME,
    detail: plural(
      details.developmentEnvironmentCount,
      'Development Environment',
      'Development Environments'
    ),
    testStatus: null,
    // Like core, an empty approved lane has no button.
    promote:
      approvedCards.length > 0 && firstStage
        ? {
            pipelineId,
            pipelineName,
            sourceStageId: null,
            sourceStageName: APPROVED_SOURCE_NAME,
            targetStageId: firstStage.id,
            targetStageName: firstStage.name,
          }
        : null,
    bundled: false,
    cards: approvedCards,
    latestPromotions: null,
    emptyMessage: emptyMessage(APPROVED_COLUMN_NAME),
  };

  const stageColumns = stages.map((stage, index): PipelineColumn => {
    const isFinal = index === stages.length - 1;
    // Core bundles every stage from the first bundled one on.
    const bundled = firstBundled !== -1 && index >= firstBundled;
    const nextStage =
      stage.nextStageId === null ? undefined : stages.find((s) => s.id === stage.nextStageId);
    const environmentName =
      stage.environmentId === null ? undefined : environmentNames.get(stage.environmentId);
    return {
      key: stage.id,
      name: stage.name,
      detail: environmentName || `${stage.name} Environment`,
      testStatus: stageTestStatus(stage.id, details.stageTests),
      promote:
        isFinal || !nextStage
          ? null
          : {
              pipelineId,
              pipelineName,
              sourceStageId: stage.id,
              sourceStageName: stage.name,
              targetStageId: nextStage.id,
              targetStageName: nextStage.name,
            },
      bundled,
      cards: isFinal
        ? []
        : sortedItems
            .filter((item) => item.stageId === stage.id && STAGE_STATUSES.has(item.status))
            .map(toCard),
      latestPromotions: isFinal ? promotionBundles(stage.id, details, workItemsById) : null,
      emptyMessage: emptyMessage(stage.name),
    };
  });

  const finalStage = stages[stages.length - 1] as DevOpsCenterStage | undefined;
  const projects = data.projects.filter((project) => project.pipelineIds.includes(pipelineId));
  const projectValue =
    projects.length === 0
      ? null
      : projects.length === 1
        ? projects[0].name || null
        : `${projects.length} Projects`;
  const releaseEnvironment =
    finalStage?.environmentId == null ? null : environmentNames.get(finalStage.environmentId);

  return {
    id: pipelineId,
    name: pipelineName,
    fields: [
      summaryField('Project', projectValue),
      summaryField('Release Environment', releaseEnvironment ?? null),
      summaryField('Repository', repositoryLabel(details.repository)),
      summaryField('Agentforce Vibes Org', details.vibeEnvironmentName, NOT_SET_LABEL),
    ],
    columns: [approved, ...stageColumns],
    stageCount: stages.length,
  };
}

/** "3 Stages". */
export function stageCountLabel(pipeline: PipelineViewModel): string {
  return plural(pipeline.stageCount, 'Stage', 'Stages');
}

/** What the live region reads. */
export function pipelineAnnouncement(pipeline: PipelineViewModel): string {
  return `${pipeline.name}, ${plural(pipeline.stageCount, 'stage', 'stages')}.`;
}
