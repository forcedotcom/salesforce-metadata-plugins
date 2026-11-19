/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import * as fs from 'fs';
import * as path from 'path';
import {
  NoOpTelemetry,
  type IPlatformContext,
  type ILogger,
  type ITelemetry,
  type ITelemetrySpan,
  type TelemetryMeasurements,
  type TelemetryProperties,
} from '@salesforce/metadata-core-sdk';
import type { DevOpsCenterViewData, DevOpsCenterWorkItem } from '../types';

const SAMPLE_PATH = path.join(__dirname, 'sample', 'sample.devopscenter.json');

export const PROJECT_ID = '1Qg000000000001CAA';
export const PIPELINE_ID = '1PJ000000000001GAA';
export const STAGE_ID = '1QV000000000001GAA';

/** A fresh copy of the sample payload, the same JSON a host would send. */
export function loadSample(): DevOpsCenterViewData {
  return JSON.parse(fs.readFileSync(SAMPLE_PATH, 'utf-8')) as DevOpsCenterViewData;
}

const PIPELINE_SAMPLE_PATH = path.join(__dirname, 'sample', 'sample.pipeline.devopscenter.json');

/**
 * A fresh copy of the pipeline sample: the shape of a real three-stage pipeline
 * (UAT, Staging, Production), with a few work items and one finished promotion.
 */
export function loadPipelineSample(): DevOpsCenterViewData {
  return JSON.parse(fs.readFileSync(PIPELINE_SAMPLE_PATH, 'utf-8')) as DevOpsCenterViewData;
}

export function makeWorkItem(overrides: Partial<DevOpsCenterWorkItem> = {}): DevOpsCenterWorkItem {
  return {
    id: '1fk000000000001AAA',
    name: 'WI-000001',
    subject: 'Sample work item',
    status: 'IN_PROGRESS',
    projectId: PROJECT_ID,
    stageId: null,
    developmentEnvironmentId: null,
    assigneeName: 'Avery Johnson',
    lastModified: '2026-10-05T09:00:00.000Z',
    ...overrides,
  };
}

/** A small valid snapshot: one project, one pipeline, one stage, one work item. */
export function makeViewData(overrides: Partial<DevOpsCenterViewData> = {}): DevOpsCenterViewData {
  return {
    schemaVersion: 1,
    viewState: 'ready',
    fetchedAt: '2026-10-05T10:00:00.000Z',
    projects: [{ id: PROJECT_ID, name: 'Customer Portal', pipelineIds: [PIPELINE_ID] }],
    pipelines: [{ id: PIPELINE_ID, name: 'Customer Portal Pipeline', isActive: true }],
    stages: [
      {
        id: STAGE_ID,
        name: 'Integration',
        pipelineId: PIPELINE_ID,
        nextStageId: null,
        environmentId: null,
        branchName: 'integration',
        isBundled: false,
      },
    ],
    environments: [],
    workItems: [makeWorkItem()],
    ...overrides,
  };
}

function makeSilentLogger(): ILogger {
  const logger: ILogger = {
    debug: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    success: () => undefined,
    log: () => undefined,
    setLevel: () => undefined,
    getLevel: () => 'info' as unknown as ReturnType<ILogger['getLevel']>,
    createChild: () => logger,
  };
  return logger;
}

export interface RecordedSpan {
  name: string;
  properties: TelemetryProperties;
  attributes: Record<string, string | number | boolean>;
  errors: unknown[];
  ended: boolean;
}

export interface RecordedEvent {
  name: string;
  properties: TelemetryProperties;
  measurements: TelemetryMeasurements;
}

interface RecordingState {
  spans: RecordedSpan[];
  events: RecordedEvent[];
}

/** In-memory telemetry for span and event assertions. Children share one record. */
export class RecordingTelemetry implements ITelemetry {
  private readonly state: RecordingState;
  private readonly defaults: TelemetryProperties;

  public constructor(state?: RecordingState, defaults: TelemetryProperties = {}) {
    this.state = state ?? { spans: [], events: [] };
    this.defaults = defaults;
  }

  public get spans(): RecordedSpan[] {
    return this.state.spans;
  }

  public get events(): RecordedEvent[] {
    return this.state.events;
  }

  public sendEvent(
    name: string,
    properties: TelemetryProperties = {},
    measurements: TelemetryMeasurements = {}
  ): void {
    this.state.events.push({
      name,
      properties: { ...this.defaults, ...properties },
      measurements: { ...measurements },
    });
  }

  public sendException(): void {
    // Not used by the parser.
  }

  public startSpan(name: string, properties: TelemetryProperties = {}): ITelemetrySpan {
    const recorded: RecordedSpan = {
      name,
      properties: { ...this.defaults, ...properties },
      attributes: {},
      errors: [],
      ended: false,
    };
    this.state.spans.push(recorded);
    return {
      setAttribute: (key, value) => {
        recorded.attributes[key] = value;
      },
      recordError: (error) => {
        recorded.errors.push(error);
      },
      end: () => {
        recorded.ended = true;
      },
    };
  }

  public async withSpan<T>(
    name: string,
    fn: (span: ITelemetrySpan) => Promise<T>,
    properties: TelemetryProperties = {}
  ): Promise<T> {
    const span = this.startSpan(name, properties);
    try {
      return await fn(span);
    } catch (error) {
      span.recordError(error);
      throw error;
    } finally {
      span.end();
    }
  }

  public createChild(defaultProperties: TelemetryProperties): ITelemetry {
    return new RecordingTelemetry(this.state, { ...this.defaults, ...defaultProperties });
  }

  public isTelemetryEnabled(): boolean {
    return true;
  }

  public async dispose(): Promise<void> {
    // Nothing to release.
  }
}

/** A platform context for the parser. The parser never reads files. */
export function makeContext(telemetry: ITelemetry = new NoOpTelemetry()): IPlatformContext {
  return {
    logger: makeSilentLogger(),
    telemetry,
    fileSystem: {},
  } as unknown as IPlatformContext;
}
