/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useId } from 'react';
import type { RunBlock, RunClause, SetBlock, TransitionBlock } from '../../../extract/reasoningParser.js';
import { parseNamespacedRef } from '../../../extract/parseNamespacedRef.js';
import type { InlineCtx } from '../types';
import { RefChip, variableTypeDecoration, humanize } from '../chips/RefChip';
import { Operand, RhsOperand } from './Operand';
import { useOpenCard } from './openCardsContext';
import { ChevronIcon } from '../icons';
import { t } from '../../i18n';

/**
 * Collapsible `run @action` card. Shows the action name on the header;
 * expanding reveals each `with` (input) / `set` (output) / `to`
 * (transition) clause as a labeled chip row.
 */
export const RunCard = React.memo(function RunCard({ block, ctx }: { block: RunBlock; ctx: InlineCtx }) {
  const bodyId = useId();
  const [open, toggle] = useOpenCard(bodyId);
  const actionPath = block.action.startsWith('@') ? block.action : `@actions.${block.action}`;
  const hasBody = block.clauses.length > 0;
  return (
    <div className={`agent-detail-runcard${open ? ' agent-detail-runcard--open' : ''}`}>
      <button
        type="button"
        className="agent-detail-runcard__header"
        aria-expanded={open}
        aria-controls={hasBody ? bodyId : undefined}
        onClick={toggle}
      >
        <span className="agent-detail-runcard__chevron" aria-hidden>
          <ChevronIcon />
        </span>
        <span className="agent-detail-kw-badge">{t('kw.run')}</span>
        <RefChip
          path={actionPath}
          variableTypes={ctx.variableTypes}
          actionTargets={ctx.actionTargets}
          actionNames={ctx.actionNames}
          onSelectAction={ctx.onSelectAction}
          labelByName={ctx.labelByName}
        />
      </button>
      {open && hasBody && (
        <div id={bodyId} className="agent-detail-runcard__body">
          {block.clauses.map((c, i) => (
            <RunClauseRow key={i} clause={c} ctx={ctx} />
          ))}
        </div>
      )}
    </div>
  );
});

export function RunClauseRow({ clause, ctx }: { clause: RunClause; ctx: InlineCtx }) {
  // Inside a run block a `set` clause is only labelled "Set output:" when its
  // RHS actually references an `@outputs.X` of the action being run — that's
  // the case where the user is capturing an action output into a variable.
  // When the RHS is a literal or any other ref (e.g. `"TECH-001"`,
  // `@variables.Y`), treat it as a plain variable assignment and label it
  // "Set variable:" so the badge matches the semantics.
  const isOutputAssignment =
    clause.kind === 'set' &&
    !clause.valueIsString &&
    typeof clause.value === 'string' &&
    /^@outputs\./i.test(clause.value.trim());
  const kwLabel =
    clause.kind === 'with'
      ? 'With input:'
      : clause.kind === 'set'
        ? isOutputAssignment
          ? 'Set output:'
          : 'Set variable:'
        : 'Transition to';
  // Both sides of a `with` / `set` clause should share the icon of the
  // `@variables.X` operand — whichever side it appears on. Resolve the
  // variable's declared type and reuse the same `variableTypeDecoration`
  // kind on the partner chip (`with input = @variables.X`,
  // `set @variables.X = @outputs.Y`).
  const sharedVarKind = clause.valueIsString
    ? undefined
    : pickVarKind(clause.target, clause.value, ctx.variableTypes);
  // Within a run clause, the partner chip (the action's input param on a
  // `With input:` row, or the `@outputs.X` on a `Set output:` row) renders
  // against the dark run-clause surface. For `with input:` that's the LEFT
  // operand; for `set output:` it's the RIGHT operand.
  const darkLeft = clause.kind === 'with';
  const darkRight = clause.kind === 'set';
  return (
    <div
      className={`agent-detail-runcard__clause agent-detail-runcard__clause--${clause.kind}`}
    >
      <span className="agent-detail-kw-badge">{kwLabel}</span>
      <Operand text={clause.target} ctx={ctx} forceVarKind={sharedVarKind} useDark={darkLeft} />
      {clause.value !== undefined && (
        <>
          <span className="agent-detail-flow__op">=</span>
          <RhsOperand
            text={clause.value}
            isString={clause.valueIsString}
            ctx={ctx}
            forceVarKind={sharedVarKind}
            useDark={darkRight}
          />
        </>
      )}
    </div>
  );
}

/**
 * Find the `@variables.X` root in either operand of a run clause and return
 * the visual kind that should be applied to both sides. Returns undefined
 * when neither side references a declared variable.
 */
function pickVarKind(
  left: string,
  right: string | undefined,
  variableTypes: Record<string, string>
): string | undefined {
  const fromRef = (text?: string): string | undefined => {
    if (!text || !text.startsWith('@')) return undefined;
    const parsed = parseNamespacedRef(text);
    if (!parsed || parsed.namespace !== 'variables') return undefined;
    const declared = variableTypes[parsed.root];
    return declared ? variableTypeDecoration(declared).kind : undefined;
  };
  return fromRef(left) ?? fromRef(right);
}

export function SetRow({ block, ctx }: { block: SetBlock; ctx: InlineCtx }) {
  return (
    <div className="agent-detail-flow__statement">
      <span className="agent-detail-kw-badge">Set variable:</span>
      <Operand text={block.target} ctx={ctx} />
      <span className="agent-detail-flow__op">=</span>
      <RhsOperand text={block.value} isString={block.valueIsString} ctx={ctx} />
    </div>
  );
}

export function TransitionRow({ block, ctx }: { block: TransitionBlock; ctx: InlineCtx }) {
  // Only `@subagent.<name>` / `@topic.<name>` (and the bare `@<name>` shorthand
  // handled by the parser before it gets here) is a real subagent transition.
  // `topic` is the deprecated v65 keyword for `subagent` — render it with the
  // same chip so a `transition to @topic.X` reads as a hand-off. Other schemes
  // like `@variables.X` or `@utils.escalate` are not subagent refs — render
  // the raw target so the user sees what's actually in the script rather
  // than a misleading subagent chip.
  const isSubagentRef = /^@?(subagent|topic)\./.test(block.target);
  const name = isSubagentRef ? block.target.replace(/^@?(?:subagent|topic)\./, '') : block.target;
  return (
    <div className="agent-detail-flow__statement">
      <span className="agent-detail-kw-badge">{t('kw.transitionTo')}</span>
      {isSubagentRef ? (
        <span className="agent-chip agent-chip--subagent">
          <span className="agent-chip__icon" aria-hidden>
            #
          </span>
          {ctx.labelByName.get(name) ?? humanize(name)}
        </span>
      ) : (
        <span className="agent-chip">{name}</span>
      )}
    </div>
  );
}
