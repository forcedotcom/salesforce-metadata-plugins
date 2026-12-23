/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { WorkItemCard } from '../workItemBoard';
import {
  LATEST_PROMOTIONS_LABEL,
  PIPELINE_EYEBROW,
  PIPELINE_TABS,
  type PipelineColumn,
  type PipelineViewModel,
  type PromotionBundle,
} from '../pipelineView';
import { promoteLabel, promoteStageMessage, type PromoteStageParams } from '../promoteAction';
import { VIEW_ACTION_LABELS, ViewActionButton } from '../viewActions';

export const PROMOTE_SENT_LABEL = VIEW_ACTION_LABELS.sent;

/**
 * Asks the host (Codey Studio) to promote a lane through chat. While the host
 * reports the action as in flight, the button shows its state and stays disabled.
 */
function PromoteButton({ params }: { params: PromoteStageParams }): React.ReactElement {
  const { text, ariaLabel } = promoteLabel(params);
  return (
    <ViewActionButton
      action="promoteStage"
      params={{ ...promoteStageMessage(params).params }}
      text={text}
      ariaLabel={ariaLabel}
      className="devopscenter-stage-promote"
      suffix={<span aria-hidden="true"> →</span>}
    />
  );
}

/** Asks the host to fetch this pipeline again through chat. */
export function PipelineRefreshButton({
  pipelineId,
  pipelineName,
}: {
  pipelineId: string;
  pipelineName: string;
}): React.ReactElement {
  return (
    <ViewActionButton
      action="refreshView"
      params={{ view: 'pipeline', pipelineId, pipelineName }}
      text="Refresh"
      ariaLabel={`Refresh pipeline ${pipelineName}`}
      className="devopscenter-refresh"
    />
  );
}

/** A pipeline in a filled circle, like the object icon on core's pipeline header. */
function PipelineIcon(): React.ReactElement {
  return (
    <svg
      className="devopscenter-header-icon"
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="devopscenter-pipeline-icon-disc" cx="16" cy="16" r="16" />
      <path
        className="devopscenter-header-icon-glyph"
        d="M9 16h14M9 16a2 2 0 1 0 0 .01M16 16a2 2 0 1 0 0 .01M23 16a2 2 0 1 0 0 .01"
      />
    </svg>
  );
}

/** A flask, like core's test status icon. */
function TestIcon(): React.ReactElement {
  return (
    <svg
      className="devopscenter-stage-test-icon"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 2h4M7 2v4l-3.5 6.5A1 1 0 0 0 4.4 14h7.2a1 1 0 0 0 .9-1.5L9 6V2" />
    </svg>
  );
}

function WorkItemCards({ cards }: { cards: readonly WorkItemCard[] }): React.ReactElement {
  return (
    <ul className="devopscenter-stage-cards">
      {cards.map((card) => (
        <li key={card.id} className="devopscenter-stage-card">
          <span className="devopscenter-stage-card-name">{card.name}</span>
          <span
            className={
              card.hasSubject
                ? 'devopscenter-stage-card-subject'
                : 'devopscenter-stage-card-subject mv-text-secondary'
            }
            title={card.hasSubject ? card.subject : undefined}
          >
            {card.subject}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Core's bundle card: one card that lists every work item it carries. */
function BundleCard({
  label,
  cards,
}: {
  label: string | null;
  cards: readonly WorkItemCard[];
}): React.ReactElement {
  return (
    <div className="devopscenter-bundle">
      {label ? <p className="devopscenter-bundle-label">{label}</p> : null}
      <WorkItemCards cards={cards} />
    </div>
  );
}

function LatestPromotions({
  bundles,
  emptyMessage,
}: {
  bundles: readonly PromotionBundle[];
  emptyMessage: string;
}): React.ReactElement {
  return (
    <>
      <p className="devopscenter-stage-section">{LATEST_PROMOTIONS_LABEL}</p>
      {bundles.length === 0 ? (
        <p className="devopscenter-stage-empty">{emptyMessage}</p>
      ) : (
        bundles.map((bundle) => (
          <BundleCard key={bundle.id} label={bundle.label} cards={bundle.cards} />
        ))
      )}
    </>
  );
}

function StageColumn({
  column,
  index,
}: {
  column: PipelineColumn;
  index: number;
}): React.ReactElement {
  const headingId = `devopscenter-stage-${index}`;
  let body: React.ReactNode;
  if (column.latestPromotions) {
    body = (
      <LatestPromotions bundles={column.latestPromotions} emptyMessage={column.emptyMessage} />
    );
  } else if (column.cards.length === 0) {
    body = <p className="devopscenter-stage-empty">{column.emptyMessage}</p>;
  } else if (column.bundled) {
    body = <BundleCard label={null} cards={column.cards} />;
  } else {
    body = <WorkItemCards cards={column.cards} />;
  }
  return (
    <li className="devopscenter-stage">
      <section className="devopscenter-stage-panel" aria-labelledby={headingId}>
        <header className="devopscenter-stage-header">
          <div className="devopscenter-stage-heading">
            <h2 id={headingId} className="devopscenter-stage-name">
              {column.name}
            </h2>
            <span className="devopscenter-stage-menu" aria-hidden="true" />
          </div>
          <p className="devopscenter-stage-detail">{column.detail}</p>
          {column.testStatus ? (
            <p className="devopscenter-stage-test">
              <TestIcon />
              {column.testStatus}
            </p>
          ) : null}
          {column.promote ? <PromoteButton params={column.promote} /> : null}
        </header>
        <div className="devopscenter-stage-body">{body}</div>
      </section>
    </li>
  );
}

/**
 * Core's pipeline page: the header, the summary strip, the tabs and the stage
 * columns, which scroll sideways when they don't fit. Only Pipeline Stages has
 * content here, so the other tabs are shown disabled.
 */
export function PipelinePage({
  pipeline,
  status,
  banner,
}: {
  pipeline: PipelineViewModel;
  /** The subtitle under the name: stage count, update time, refresh state. */
  status: React.ReactNode;
  banner: React.ReactNode;
}): React.ReactElement {
  return (
    <main className="devopscenter-page" aria-labelledby="devopscenter-title">
      <header className="mv-header devopscenter-header">
        <PipelineIcon />
        <div>
          <p className="devopscenter-eyebrow">{PIPELINE_EYEBROW}</p>
          <h1 id="devopscenter-title" className="mv-header-title">
            {pipeline.name}
          </h1>
          <p className="mv-header-subtitle">{status}</p>
        </div>
        <div className="devopscenter-header-actions">
          <PipelineRefreshButton pipelineId={pipeline.id} pipelineName={pipeline.name} />
        </div>
      </header>
      <dl className="devopscenter-summary">
        {pipeline.fields.map((field) => (
          <div key={field.label} className="devopscenter-summary-field">
            <dt>{field.label}</dt>
            <dd className={field.isPlaceholder ? 'mv-text-secondary' : undefined}>{field.value}</dd>
          </div>
        ))}
      </dl>
      {banner}
      <div className="devopscenter-tabs" role="tablist" aria-label="Pipeline views">
        {PIPELINE_TABS.map((tab, index) => (
          <button
            key={tab}
            type="button"
            role="tab"
            className="devopscenter-tab"
            aria-selected={index === 0}
            aria-disabled={index === 0 ? undefined : true}
            tabIndex={index === 0 ? 0 : -1}
          >
            {tab}
          </button>
        ))}
      </div>
      {/* Focusable so keyboard users can scroll the stages sideways. */}
      <div
        className="devopscenter-stages"
        role="tabpanel"
        aria-label="Pipeline stages"
        tabIndex={0}
      >
        <ol className="devopscenter-stage-list">
          {pipeline.columns.map((column, index) => (
            <StageColumn key={column.key} column={column} index={index} />
          ))}
        </ol>
      </div>
    </main>
  );
}
