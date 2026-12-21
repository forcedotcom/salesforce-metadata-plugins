/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  NO_TEST_PLAN_LABEL,
  NOT_SET_LABEL,
  NOT_TESTED_LABEL,
  buildPipelineView,
  orderStages,
  pipelineAnnouncement,
  repositoryLabel,
  stageCountLabel,
  stageTestStatus,
  type PipelineViewModel,
} from '../ui/pipelineView';
import type { DevOpsCenterStage, DevOpsCenterViewData } from '../types';
import { loadPipelineSample, makeViewData } from './testUtils';

function stage(id: string, nextStageId: string | null): DevOpsCenterStage {
  return {
    id,
    name: id,
    pipelineId: null,
    nextStageId,
    environmentId: null,
    branchName: null,
    isBundled: null,
  };
}

function build(data: DevOpsCenterViewData = loadPipelineSample()): PipelineViewModel {
  const pipeline = buildPipelineView(data);
  if (!pipeline) {
    throw new Error('expected a pipeline view');
  }
  return pipeline;
}

function withDetails(
  overrides: Partial<NonNullable<DevOpsCenterViewData['pipelineView']>>
): DevOpsCenterViewData {
  const data = loadPipelineSample();
  return { ...data, pipelineView: { ...data.pipelineView!, ...overrides } };
}

describe('orderStages', () => {
  it('follows nextStageId from the stage nothing points to', () => {
    const ordered = orderStages([stage('prod', null), stage('uat', 'stg'), stage('stg', 'prod')]);

    expect(ordered.map((s) => s.id)).toEqual(['uat', 'stg', 'prod']);
  });

  it('keeps every stage when the chain is broken or loops', () => {
    expect(orderStages([stage('a', 'missing'), stage('b', null)]).map((s) => s.id)).toEqual([
      'a',
      'b',
    ]);
    expect(orderStages([stage('a', 'b'), stage('b', 'a')]).map((s) => s.id)).toEqual(['a', 'b']);
  });
});

describe('repositoryLabel', () => {
  it('reads like core’s header', () => {
    expect(repositoryLabel({ provider: 'GITHUB', owner: 'acme', name: 'portal' })).toBe(
      'github.com/acme/portal'
    );
    expect(repositoryLabel({ provider: 'BITBUCKET', owner: 'acme', name: 'portal' })).toBe(
      'acme/portal'
    );
    expect(repositoryLabel({ provider: null, owner: null, name: 'portal' })).toBe('portal');
    expect(repositoryLabel(null)).toBeNull();
  });
});

describe('stageTestStatus', () => {
  it('says no test plan is assigned when no suite runs at the stage', () => {
    expect(stageTestStatus('s1', [])).toBe(NO_TEST_PLAN_LABEL);
    expect(
      stageTestStatus('s1', [{ stageId: 's1', testSuiteCount: 0, lastExecutionStatus: null }])
    ).toBe(NO_TEST_PLAN_LABEL);
  });

  it('shows the worst latest result, or Not Tested before the first run', () => {
    expect(
      stageTestStatus('s1', [
        { stageId: 's1', testSuiteCount: 1, lastExecutionStatus: 'Passed' },
        { stageId: 's1', testSuiteCount: 2, lastExecutionStatus: 'Failed' },
      ])
    ).toBe('Tests Failed');
    expect(
      stageTestStatus('s1', [{ stageId: 's1', testSuiteCount: 1, lastExecutionStatus: null }])
    ).toBe(NOT_TESTED_LABEL);
  });

  it('shows nothing when the host can’t read tests', () => {
    expect(stageTestStatus('s1', null)).toBeNull();
  });
});

describe('buildPipelineView', () => {
  it('is null without pipeline details', () => {
    expect(buildPipelineView(makeViewData())).toBeNull();
  });

  it('puts the approved column first, then the stages in order', () => {
    const pipeline = build();

    expect(pipeline.name).toBe('Demo Pipeline');
    expect(pipeline.columns.map((column) => column.name)).toEqual([
      'Approved Work Items',
      'UAT',
      'Staging',
      'Production',
    ]);
    expect(stageCountLabel(pipeline)).toBe('3 Stages');
    expect(pipelineAnnouncement(pipeline)).toBe('Demo Pipeline, 3 stages.');
  });

  it('fills the summary strip like core', () => {
    expect(build().fields).toEqual([
      { label: 'Project', value: 'Demo Project', isPlaceholder: false },
      { label: 'Release Environment', value: 'prod', isPlaceholder: false },
      {
        label: 'Repository',
        value: 'github.com/satyam-chouksey_sfemu/Demo_Pipeline',
        isPlaceholder: false,
      },
      { label: 'Agentforce Vibes Org', value: NOT_SET_LABEL, isPlaceholder: true },
    ]);
  });

  it('counts projects when there are several, and dims a missing one', () => {
    const data = loadPipelineSample();
    const second = { ...data.projects[0], id: '1Qg000000000012CAA', name: 'Second' };

    expect(build({ ...data, projects: [...data.projects, second] }).fields[0].value).toBe(
      '2 Projects'
    );
    expect(build({ ...data, projects: [] }).fields[0]).toEqual({
      label: 'Project',
      value: '—',
      isPlaceholder: true,
    });
  });

  it('shows the Agentforce Vibes org when one is set', () => {
    expect(build(withDetails({ vibeEnvironmentName: 'vibes' })).fields[3]).toEqual({
      label: 'Agentforce Vibes Org',
      value: 'vibes',
      isPlaceholder: false,
    });
  });

  it('describes each column', () => {
    const [approved, uat, staging, production] = build().columns;

    expect(approved).toMatchObject({
      detail: '0 Development Environments',
      testStatus: null,
      promote: expect.objectContaining({
        sourceStageId: null,
        sourceStageName: 'Approved work items',
        targetStageName: 'UAT',
      }),
      cards: [expect.objectContaining({ name: 'WI-000011' })],
    });
    expect(uat).toMatchObject({
      detail: 'integration',
      testStatus: NO_TEST_PLAN_LABEL,
      promote: expect.objectContaining({ sourceStageName: 'UAT', targetStageName: 'Staging' }),
      bundled: false,
      latestPromotions: null,
      emptyMessage: 'No Work Items in UAT',
    });
    expect(uat.cards.map((card) => card.name)).toEqual(['WI-000012']);
    expect(staging).toMatchObject({ detail: 'staging', bundled: true });
    expect(staging.promote).toMatchObject({
      sourceStageName: 'Staging',
      targetStageName: 'Production',
    });
    expect(staging.cards.map((card) => card.name)).toEqual(['WI-000013']);
    expect(production).toMatchObject({ detail: 'prod', promote: null, cards: [] });
  });

  it('shows the final stage’s latest promotions, newest first, at most three', () => {
    const promotion = (id: string, day: number) => ({
      id,
      stageId: '1QV000000000013GAA',
      completionDate: `2026-11-0${day}T10:00:00.000Z`,
      workItemIds: ['1fk000000000014AAA', 'not-sent'],
    });
    const production = build(
      withDetails({
        latestPromotions: [
          promotion('p1', 1),
          promotion('p3', 3),
          promotion('p4', 4),
          promotion('p2', 2),
        ],
      })
    ).columns[3];

    expect(production.latestPromotions?.map((bundle) => bundle.id)).toEqual(['p4', 'p3', 'p2']);
    expect(production.latestPromotions?.[0].label).toMatch(/^Promoted: /);
    // Work items the host didn't send are left out.
    expect(production.latestPromotions?.[0].cards.map((card) => card.name)).toEqual(['WI-000014']);
  });

  it('falls back to the stage name when the environment is unknown', () => {
    const data = loadPipelineSample();

    expect(build({ ...data, environments: [] }).columns[1].detail).toBe('UAT Environment');
  });

  it('shows no Promote button on the approved column when nothing is approved', () => {
    const data = loadPipelineSample();
    const workItems = data.workItems.filter((item) => item.status !== 'READY_TO_PROMOTE');

    expect(build({ ...data, workItems }).columns[0].promote).toBeNull();
  });

  it('leaves out stages of other pipelines', () => {
    const data = loadPipelineSample();
    const other = { ...data.stages[0], id: 'other', pipelineId: 'another-pipeline' };

    expect(build({ ...data, stages: [...data.stages, other] }).stageCount).toBe(3);
  });
});
