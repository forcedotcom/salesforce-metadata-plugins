/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { DevOpsCenterParser } from '../DevOpsCenterParser';
import type { DevOpsCenterViewData } from '../types';
import {
  loadSample,
  makeContext,
  makeViewData,
  makeWorkItem,
  PROJECT_ID,
  RecordingTelemetry,
  STAGE_ID,
  type RecordedEvent,
  type RecordedSpan,
} from './testUtils';

const INVALID = 'Invalid DevOps Center payload.';

function withoutField<T extends object>(record: T, field: keyof T): T {
  const copy = { ...record };
  delete copy[field];
  return copy;
}
const FETCHED_AT = '2026-10-05T10:00:00.000Z';

function withoutWorkItems(): Partial<DevOpsCenterViewData> {
  const data: Partial<DevOpsCenterViewData> = makeViewData();
  delete data.workItems;
  return data;
}

function recorded(telemetry: RecordingTelemetry): string {
  const record: { spans: RecordedSpan[]; events: RecordedEvent[] } = {
    spans: telemetry.spans,
    events: telemetry.events,
  };
  return JSON.stringify(record);
}

describe('DevOpsCenterParser', () => {
  it('parses the sample payload without errors or warnings', async () => {
    const parser = new DevOpsCenterParser();
    const data = await parser.parseContent(loadSample());

    expect(data.viewState).toBe('ready');
    expect(data.projects).toHaveLength(1);
    expect(data.pipelines).toHaveLength(1);
    expect(data.stages).toHaveLength(3);
    expect(data.environments).toHaveLength(5);
    expect(data.workItems).toHaveLength(8);
    expect(data.promotions).toHaveLength(1);
    expect(parser.validate(data)).toEqual({ valid: true, errors: [], warnings: [] });
  });

  it('returns a detached canonical copy without unknown fields', async () => {
    const raw = loadSample();
    Object.assign(raw, { extra: 'drop me' });
    Object.assign(raw.workItems[0], { Description: 'drop me' });

    const data = await new DevOpsCenterParser().parseContent(raw);

    expect(data).not.toBe(raw);
    expect(data.workItems[0]).not.toBe(raw.workItems[0]);
    expect(data.projects[0].pipelineIds).not.toBe(raw.projects[0].pipelineIds);
    expect(data).not.toHaveProperty('extra');
    expect(data.workItems[0]).not.toHaveProperty('Description');

    raw.workItems[0].subject = 'changed after parse';
    expect(data.workItems[0].subject).toBe('Add a case deflection widget to the help center');
  });

  it('fills omitted collections for a bare loading state', async () => {
    const data = await new DevOpsCenterParser().parseContent({
      schemaVersion: 1,
      viewState: 'loading',
      fetchedAt: FETCHED_AT,
    });

    expect(data).toStrictEqual({
      schemaVersion: 1,
      viewState: 'loading',
      fetchedAt: FETCHED_AT,
      projects: [],
      pipelines: [],
      stages: [],
      environments: [],
      workItems: [],
    });
  });

  it('keeps the details of an error state', async () => {
    const error = { code: 'QUERY_FAILED', message: 'DevOps Center is not enabled in this org.' };
    const data = await new DevOpsCenterParser().parseContent({
      schemaVersion: 1,
      viewState: 'error',
      fetchedAt: FETCHED_AT,
      error,
    });

    expect(data.error).toEqual(error);
    expect(data.error).not.toBe(error);
  });

  it.each<[string, unknown]>([
    ['a null root', null],
    ['an array root', []],
    ['an unsupported schema version', { ...makeViewData(), schemaVersion: 2 }],
    ['an unknown view state', { ...makeViewData(), viewState: 'done' }],
    ['a non-string fetchedAt', { ...makeViewData(), fetchedAt: 0 }],
    ['a ready state without work items', withoutWorkItems()],
    ['a work item without a name', makeViewData({ workItems: [makeWorkItem({ name: '' })] })],
    [
      'a work item with a non-string assignee',
      makeViewData({ workItems: [{ ...makeWorkItem(), assigneeName: 7 as unknown as string }] }),
    ],
    [
      'duplicate work item ids',
      makeViewData({ workItems: [makeWorkItem(), makeWorkItem({ name: 'WI-000002' })] }),
    ],
    ['a malformed error object', { ...makeViewData(), error: { code: 1 } }],
    ['a negative total work item count', { ...makeViewData(), totalWorkItemCount: -1 }],
    ['a fractional total work item count', { ...makeViewData(), totalWorkItemCount: 2.5 }],
    ['a string total work item count', { ...makeViewData(), totalWorkItemCount: '627' }],
    [
      'an omitted field that is not omittable',
      makeViewData({ workItems: [withoutField(makeWorkItem(), 'stageId')] }),
    ],
    [
      'an omittable field with the wrong type',
      makeViewData({
        stages: [{ ...makeViewData().stages[0], isBundled: 'no' as unknown as null }],
      }),
    ],
  ])('rejects %s', async (_label, raw) => {
    await expect(new DevOpsCenterParser().parseContent(raw)).rejects.toThrow(INVALID);
  });

  it('stores null for omitted omittable fields', async () => {
    const parser = new DevOpsCenterParser();
    // The shape Builder Central's chat sends: what the sf CLI returns, nothing more.
    const data = await parser.parseContent({
      schemaVersion: 1,
      viewState: 'ready',
      fetchedAt: FETCHED_AT,
      projects: [{ id: PROJECT_ID, name: 'Customer Portal' }],
      pipelines: [],
      stages: [{ id: STAGE_ID, name: 'Integration' }],
      environments: [],
      workItems: [
        withoutField(
          withoutField(makeWorkItem({ stageId: STAGE_ID }), 'lastModified'),
          'developmentEnvironmentId'
        ),
      ],
    });

    expect(data.projects[0].pipelineIds).toEqual([]);
    expect(data.stages[0]).toStrictEqual({
      id: STAGE_ID,
      name: 'Integration',
      pipelineId: null,
      nextStageId: null,
      environmentId: null,
      branchName: null,
      isBundled: null,
    });
    expect(data.workItems[0]).toMatchObject({ developmentEnvironmentId: null, lastModified: null });
    expect(parser.validate(data)).toEqual({ valid: true, errors: [], warnings: [] });
  });

  it('accepts unknown statuses and broken references, which are only warnings', async () => {
    const parser = new DevOpsCenterParser();
    const raw = makeViewData({
      workItems: [makeWorkItem({ status: 'SOMETHING_NEW', stageId: '1QV000000000099GAA' })],
    });

    const data = await parser.parseContent(raw);

    expect(data.workItems[0].status).toBe('SOMETHING_NEW');
    expect(parser.validate(data).warnings).toEqual([
      'workItems[0].stageId: references a stage that is not in the payload.',
      'workItems[0].status: not a WorkItem.Status value this plugin knows.',
    ]);
  });

  it('keeps the total work item count only when the host sends one', async () => {
    const parser = new DevOpsCenterParser();
    const partial = await parser.parseContent(makeViewData({ totalWorkItemCount: 627 }));

    expect(partial.totalWorkItemCount).toBe(627);
    expect(parser.validate(partial).warnings).toEqual([]);
    expect(await parser.parseContent(makeViewData())).not.toHaveProperty('totalWorkItemCount');
  });

  it('warns when the total is below the number of work items sent', async () => {
    const parser = new DevOpsCenterParser();
    const data = await parser.parseContent(makeViewData({ totalWorkItemCount: 0 }));

    expect(parser.validate(data).warnings).toEqual([
      'totalWorkItemCount: is less than the number of work items sent.',
    ]);
  });

  it('parse(filePath) throws because the plugin is payload-only', async () => {
    await expect(new DevOpsCenterParser().parse('/any/file.json')).rejects.toThrow(/payload-only/);
  });

  describe('telemetry', () => {
    it('records a span and a parse_complete event with counts only', async () => {
      const telemetry = new RecordingTelemetry();
      const parser = new DevOpsCenterParser();
      parser.setPlatformContext(makeContext(telemetry));

      await parser.parseContent(loadSample());

      expect(telemetry.spans).toHaveLength(1);
      expect(telemetry.spans[0]).toMatchObject({
        name: 'devopscenter.parse',
        properties: { component: 'DevOpsCenterParser', pluginId: 'devopscenter' },
        attributes: { viewState: 'ready', workItemCount: 8 },
        errors: [],
        ended: true,
      });
      expect(telemetry.events).toEqual([
        {
          name: 'devopscenter.parse_complete',
          properties: {
            component: 'DevOpsCenterParser',
            pluginId: 'devopscenter',
            viewState: 'ready',
            warningCodes: '',
          },
          measurements: { projectCount: 1, stageCount: 3, workItemCount: 8 },
        },
      ]);
      expect(recorded(telemetry)).not.toContain('Customer Portal');
    });

    it('lists sorted warning codes on success', async () => {
      const telemetry = new RecordingTelemetry();
      const parser = new DevOpsCenterParser();
      parser.setPlatformContext(makeContext(telemetry));

      await parser.parseContent(
        makeViewData({
          workItems: [makeWorkItem({ status: 'SOMETHING_NEW', stageId: '1QV000000000099GAA' })],
        })
      );

      expect(telemetry.events[0].properties).toMatchObject({
        warningCodes: 'UNKNOWN_REFERENCE,UNKNOWN_STATUS',
      });
    });

    it('records sorted unique error codes and the error count, never payload content', async () => {
      const telemetry = new RecordingTelemetry();
      const parser = new DevOpsCenterParser();
      parser.setPlatformContext(makeContext(telemetry));
      const raw = {
        ...makeViewData({
          workItems: [
            makeWorkItem({ name: '', subject: 'customer-secret-subject' }),
            makeWorkItem({ id: 'customer-secret-id', status: '' }),
          ],
        }),
        schemaVersion: 2,
      };

      await expect(parser.parseContent(raw)).rejects.toThrow(INVALID);

      const codes = 'INVALID_FIELD,UNSUPPORTED_SCHEMA_VERSION';
      expect(telemetry.spans[0].attributes).toMatchObject({
        validationCodes: codes,
        validationErrorCount: 3,
      });
      expect(telemetry.spans[0].errors).toEqual([new Error(INVALID)]);
      expect(telemetry.events).toContainEqual({
        name: 'devopscenter.parse_error',
        properties: {
          component: 'DevOpsCenterParser',
          pluginId: 'devopscenter',
          validationCodes: codes,
        },
        measurements: { validationErrorCount: 3 },
      });
      expect(recorded(telemetry)).not.toContain('customer-secret');
    });

    it('reports an unexpected failure as UNEXPECTED_ERROR without its message', async () => {
      const telemetry = new RecordingTelemetry();
      const parser = new DevOpsCenterParser();
      parser.setPlatformContext(makeContext(telemetry));
      const raw = new Proxy(
        {},
        {
          get: () => {
            throw new Error('customer-secret-proxy');
          },
        }
      );

      await expect(parser.parseContent(raw)).rejects.toThrow(INVALID);

      expect(telemetry.spans[0].attributes).toMatchObject({
        validationCodes: 'UNEXPECTED_ERROR',
        validationErrorCount: 1,
      });
      expect(recorded(telemetry)).not.toContain('customer-secret');
    });
  });

  describe('validate()', () => {
    it('maps issues to "path: message" strings', () => {
      const result = new DevOpsCenterParser().validate(
        makeViewData({ workItems: [makeWorkItem({ projectId: '' })] })
      );

      expect(result).toEqual({
        valid: false,
        errors: ['workItems[0].projectId: expected a non-empty string.'],
        warnings: [],
      });
    });

    it('formats an empty path as (root)', () => {
      const result = new DevOpsCenterParser().validate(null as unknown as DevOpsCenterViewData);

      expect(result.errors).toEqual(['(root): expected an object.']);
    });
  });
});
