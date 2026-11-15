/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { SubagentNodeData } from '../../extract/ast-to-graph.js';
import { humanize } from './chips/RefChip';
import { useSubagentActions } from './subagentActionsContext';
import {
  subagentDetailNodeId,
  subagentDescriptionNodeId,
  subagentSystemNodeId,
  headingNodeId,
} from '../../agentSelectionGraph.js';
import { t } from '../i18n';

export function SubagentHeaderCard({
  data,
  flowRefs,
  onSelectStep,
  selectedAction,
}: {
  data: SubagentNodeData;
  flowRefs: string[];
  onSelectStep: (name: string) => void;
  selectedAction: string | null;
}) {
  const { labelByName } = useSubagentActions();

  return (
    <div
      className="agent-detail-card agent-detail-card--subagent"
      data-mv-id={subagentDetailNodeId(data.apiName)}
    >
      <div className="agent-detail-card__row">
        <span className="agent-detail-card__icon agent-detail-card__icon--subagent" aria-hidden>
          #
        </span>
        <div className="agent-detail-card__heading-group">
          <h1 className="agent-detail-card__heading" data-mv-id={headingNodeId('subagent-role')}>
            {data.label}
          </h1>
          <div className="agent-detail-card__subheading">
            {data.sourceKeyword === 'topic' ? t('kind.topic') : t('kind.subagent')}
          </div>
        </div>
      </div>
      {data.description && (
        <div className="agent-detail-card__description" data-mv-id={subagentDescriptionNodeId()}>
          {data.description}
        </div>
      )}
      {data.systemInstructions && (
        <div className="agent-detail-card__system" data-mv-id={subagentSystemNodeId()}>
          <span className="agent-detail-card__system-link">{t('meta.systemInstructions')}</span>
          <div className="agent-detail-card__system-popover nowheel" role="tooltip">
            <div className="agent-detail-card__system-popover-title">{t('meta.systemInstructions')}</div>
            <pre className="agent-detail-card__system-body">{data.systemInstructions}</pre>
          </div>
        </div>
      )}
      {flowRefs.length > 1 && (
        <FlowStrip steps={flowRefs} labelByName={labelByName} onSelect={onSelectStep} selectedStep={selectedAction} />
      )}
    </div>
  );
}

/**
 * Horizontal mini-map of action references found in the reasoning, in
 * source order. Clicking a chip opens (and scrolls to) the matching
 * action card in the ACTIONS list.
 */
export function FlowStrip({
  steps,
  labelByName,
  onSelect,
  selectedStep,
}: {
  steps: string[];
  labelByName: Map<string, string>;
  onSelect: (name: string) => void;
  selectedStep: string | null;
}) {
  return (
    <nav className="agent-detail-flowstrip" aria-label={t('flow.label')}>
      <ol className="agent-detail-flowstrip__list">
        {steps.map((name, i) => {
          const isCurrent = name === selectedStep;
          return (
            <li key={`${name}-${i}`} className="agent-detail-flowstrip__item">
              {i > 0 && (
                <span className="agent-detail-flowstrip__arrow" aria-hidden>
                  →
                </span>
              )}
              <button
                type="button"
                className={`agent-detail-flowstrip__step${isCurrent ? ' agent-detail-flowstrip__step--current' : ''}`}
                onClick={() => {
                  if (isCurrent) return;
                  onSelect(name);
                }}
                title={t('aria.jumpTo', { name })}
                aria-label={t('aria.jumpTo', { name })}
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span className="agent-detail-flowstrip__index">{i + 1}</span>
                {labelByName.get(name) ?? humanize(name)}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
