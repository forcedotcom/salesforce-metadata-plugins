/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { Inline } from '../../../extract/reasoningParser.js';
import { assertNever } from '../../../extract/assertNever.js';
import { RefChip, humanize } from '../chips/RefChip';
import type { InlineCtx } from '../types';
import { t } from '../../i18n';

/** Walk inline tokens and render each with the right chip / element. */
export function InlineNodes({
  inline,
  actionNames,
  labelByName,
  onSelectAction,
  variableTypes,
  actionTargets,
}: {
  inline: Inline[];
} & InlineCtx) {
  return (
    <>
      {inline.map((part, i) => {
        switch (part.kind) {
          case 'text':
            return <React.Fragment key={i}>{part.text}</React.Fragment>;
          case 'bold':
            return (
              <strong key={i}>
                <InlineNodes
                  inline={part.children}
                  actionNames={actionNames}
                  labelByName={labelByName}
                  onSelectAction={onSelectAction}
                  variableTypes={variableTypes}
                  actionTargets={actionTargets}
                />
              </strong>
            );
          case 'arrow':
            return (
              <span key={i} className="agent-detail-flow__arrow" aria-hidden>
                {' '}
                →{' '}
              </span>
            );
          case 'varRef':
            return (
              <RefChip
                key={i}
                path={part.path}
                variableTypes={variableTypes}
                actionTargets={actionTargets}
                actionNames={actionNames}
                onSelectAction={onSelectAction}
                labelByName={labelByName}
              />
            );
          case 'ident': {
            const isAction = actionNames.has(part.name);
            if (isAction) {
              const label = labelByName.get(part.name) ?? humanize(part.name);
              return (
                <button
                  key={i}
                  type="button"
                  className="agent-chip agent-chip--step agent-chip--clickable"
                  onClick={() => onSelectAction(part.name)}
                  title={t('aria.open', { name: part.name })}
                >
                  <span aria-hidden>▶</span> {label}
                </button>
              );
            }
            return (
              <span key={i} className="agent-chip agent-chip--var">
                {part.name}
              </span>
            );
          }
          default:
            assertNever(part);
        }
      })}
    </>
  );
}
