/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { DevOpsCenterViewData } from '../../types';
import {
  boardAnnouncement,
  boardCountLabel,
  buildWorkItemBoard,
  formatTimestamp,
  offBoardNote,
  type WorkItemBoard as WorkItemBoardModel,
} from '../workItemBoard';
import {
  buildPipelineView,
  pipelineAnnouncement,
  stageCountLabel,
  type PipelineViewModel,
} from '../pipelineView';
import { PipelinePage } from './PipelinePage';
import { WorkItemBoard } from './WorkItemBoard';
import { ViewActionButton } from '../viewActions';

/** Asks the host to fetch the board again through chat, scoped to its one project if it has one. */
function WorkItemsRefreshButton({ data }: DevOpsCenterViewProps): React.ReactElement {
  const project = data.projects.length === 1 ? data.projects[0] : null;
  return (
    <ViewActionButton
      action="refreshView"
      params={
        project
          ? { view: 'work-items', projectId: project.id, projectName: project.name }
          : { view: 'work-items' }
      }
      text="Refresh"
      ariaLabel={project ? `Refresh work items in ${project.name}` : 'Refresh work items'}
      className="devopscenter-refresh"
    />
  );
}

export const PAGE_TITLE = 'Work Items';
export const EMPTY_STATE_MESSAGE = 'No DevOps Center data to show yet.';
export const LOADING_MESSAGE = 'Loading work items…';
export const PIPELINE_LOADING_MESSAGE = 'Loading the pipeline…';
export const DEFAULT_ERROR_MESSAGE = 'Couldn’t load DevOps Center data.';
export const STALE_DATA_NOTE = 'Showing the last data received.';
/** Core's `noWorkItemsToDisplay`. */
export const NO_WORK_ITEMS_MESSAGE = 'No work items to display';

interface DevOpsCenterViewProps {
  data: DevOpsCenterViewData;
}

function errorMessage(data: DevOpsCenterViewData): string {
  return data.error?.message || DEFAULT_ERROR_MESSAGE;
}

function StateMessage({
  message,
  busy = false,
  alert = false,
}: {
  message: string;
  busy?: boolean;
  alert?: boolean;
}): React.ReactElement {
  return (
    <main className="devopscenter-state" aria-busy={busy || undefined}>
      {busy ? <span className="mv-spinner" aria-hidden="true" /> : null}
      <p role={alert ? 'alert' : undefined}>{message}</p>
    </main>
  );
}

/** A list in a filled circle, like the object icon on core's board header. */
function HeaderIcon(): React.ReactElement {
  return (
    <svg
      className="devopscenter-header-icon"
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="devopscenter-header-icon-disc" cx="16" cy="16" r="16" />
      <path
        className="devopscenter-header-icon-glyph"
        d="M10 11h1.5M14 11h8M10 16h1.5M14 16h8M10 21h1.5M14 21h8"
      />
    </svg>
  );
}

function WorkItemsPage({
  data,
  board,
}: DevOpsCenterViewProps & { board: WorkItemBoardModel }): React.ReactElement {
  const updated = formatTimestamp(data.fetchedAt);
  const note = offBoardNote(board.offBoard);
  return (
    <main className="devopscenter-page" aria-labelledby="devopscenter-title">
      <header className="mv-header devopscenter-header">
        <HeaderIcon />
        <div>
          <h1 id="devopscenter-title" className="mv-header-title">
            {PAGE_TITLE}
          </h1>
          <p className="mv-header-subtitle">
            {boardCountLabel(board)}
            {updated ? (
              <>
                <span aria-hidden="true"> · </span>
                Updated <time dateTime={data.fetchedAt}>{updated}</time>
              </>
            ) : null}
            {data.viewState === 'loading' ? (
              <>
                <span aria-hidden="true"> · </span>
                Refreshing…
              </>
            ) : null}
          </p>
        </div>
        <div className="devopscenter-header-actions">
          <WorkItemsRefreshButton data={data} />
        </div>
      </header>
      {data.viewState === 'error' ? (
        <p className="devopscenter-banner" role="alert">
          {errorMessage(data)} {STALE_DATA_NOTE}
        </p>
      ) : null}
      {note ? <p className="devopscenter-note mv-text-secondary">{note}</p> : null}
      {data.workItems.length === 0 ? (
        <p className="devopscenter-note mv-text-secondary">{NO_WORK_ITEMS_MESSAGE}</p>
      ) : (
        <WorkItemBoard board={board} />
      )}
    </main>
  );
}

function PipelineStatus({
  data,
  pipeline,
}: DevOpsCenterViewProps & { pipeline: PipelineViewModel }): React.ReactElement {
  const updated = formatTimestamp(data.fetchedAt);
  return (
    <>
      {stageCountLabel(pipeline)}
      {updated ? (
        <>
          <span aria-hidden="true"> · </span>
          Updated <time dateTime={data.fetchedAt}>{updated}</time>
        </>
      ) : null}
      {data.viewState === 'loading' ? (
        <>
          <span aria-hidden="true"> · </span>
          Refreshing…
        </>
      ) : null}
    </>
  );
}

function ErrorBanner({ data }: DevOpsCenterViewProps): React.ReactElement | null {
  return data.viewState === 'error' ? (
    <p className="devopscenter-banner" role="alert">
      {errorMessage(data)} {STALE_DATA_NOTE}
    </p>
  ) : null;
}

/** The pipeline page, with the same empty, loading and error states as the board. */
function pipelineBody(
  data: DevOpsCenterViewData,
  pipeline: PipelineViewModel | null
): { announcement: string; body: React.ReactElement } {
  if (data.viewState === 'empty') {
    return {
      announcement: EMPTY_STATE_MESSAGE,
      body: <StateMessage message={EMPTY_STATE_MESSAGE} />,
    };
  }
  if (pipeline === null && data.viewState === 'loading') {
    return {
      announcement: PIPELINE_LOADING_MESSAGE,
      body: <StateMessage message={PIPELINE_LOADING_MESSAGE} busy />,
    };
  }
  if (pipeline === null) {
    // The alert announces itself.
    return { announcement: '', body: <StateMessage message={errorMessage(data)} alert /> };
  }
  return {
    announcement: pipelineAnnouncement(pipeline),
    body: (
      <PipelinePage
        pipeline={pipeline}
        status={<PipelineStatus data={data} pipeline={pipeline} />}
        banner={<ErrorBanner data={data} />}
      />
    ),
  };
}

/**
 * Top-level view. `loading` and `error` keep showing the last snapshot when the
 * host sends one, so a failed refresh doesn't blank the board. The polite live
 * region stays mounted so screen readers hear state and count changes.
 */
export function DevOpsCenterView({ data }: DevOpsCenterViewProps): React.ReactElement {
  if (data.view === 'pipeline') {
    const { announcement, body } = pipelineBody(data, buildPipelineView(data));
    return (
      <>
        <p className="visually-hidden" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>
        {body}
      </>
    );
  }

  const hasWorkItems = data.workItems.length > 0;
  const board = buildWorkItemBoard(data);
  let announcement = boardAnnouncement(board);
  let body: React.ReactElement;

  if (data.viewState === 'empty') {
    announcement = EMPTY_STATE_MESSAGE;
    body = <StateMessage message={EMPTY_STATE_MESSAGE} />;
  } else if (data.viewState === 'loading' && !hasWorkItems) {
    announcement = LOADING_MESSAGE;
    body = <StateMessage message={LOADING_MESSAGE} busy />;
  } else if (data.viewState === 'error' && !hasWorkItems) {
    // The alert announces itself.
    announcement = '';
    body = <StateMessage message={errorMessage(data)} alert />;
  } else {
    body = <WorkItemsPage data={data} board={board} />;
  }

  return (
    <>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {body}
    </>
  );
}
