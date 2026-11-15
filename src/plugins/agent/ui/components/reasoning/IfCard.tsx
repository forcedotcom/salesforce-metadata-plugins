/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useId } from 'react';
import { opGlyph, parseInline, type Clause, type IfBlock, type ReasoningBlock } from '../../../extract/reasoningParser.js';
import type { InlineCtx } from '../types';
import { Operand, RhsOperand } from './Operand';
import { InlineNodes } from './InlineNodes';
import { useOpenCard } from './openCardsContext';
import { ChevronIcon } from '../icons';
import { t } from '../../i18n';

/**
 * True when the clause's left token is either an explicit `@variables.X` /
 * `@system_variables.X` ref or a bare name that matches a declared variable.
 * Anything else is English / prose and should not render as a structural
 * branch card.
 */
function clauseLeftIsKnownVariable(
  clause: Clause,
  variableTypes: Record<string, string>
): boolean {
  if (clause.group) {
    return clause.group.some((c) => clauseLeftIsKnownVariable(c, variableTypes));
  }
  const left = clause.left;
  if (!left) return false;
  if (/^@(?:system_)?variables\.\w/.test(left)) return true;
  if (left.startsWith('@')) return false;
  const root = left.split('.')[0];
  return Object.prototype.hasOwnProperty.call(variableTypes, root);
}

/**
 * Shared expanded-body markup for top-level `IfCard` and `NestedIf`. The two
 * differ only in their outer wrapper and header styling — the body (consequent,
 * children, optional `Else` branch) is identical, so it lives here once.
 */
function IfBody({
  block,
  ctx,
  renderNonIf,
}: {
  block: IfBlock;
  ctx: InlineCtx;
  renderNonIf: (block: ReasoningBlock, ctx: InlineCtx) => React.ReactNode;
}) {
  return (
    <div className="agent-detail-ifcard__body">
      {block.consequent && (
        <div className="agent-detail-flow__consequent">
          <InlineNodes inline={block.consequent} {...ctx} />
        </div>
      )}
      {block.body.map((child, i) => (
        <BodyBlock key={i} block={child} ctx={ctx} renderNonIf={renderNonIf} />
      ))}
      {block.elseBody && block.elseBody.length > 0 && (
        <>
          <div className="agent-detail-ifcard__else-label">
            <span className="agent-detail-flow__kw">{t('kw.else')}</span>
          </div>
          <div className="agent-detail-ifcard__else-body">
            {block.elseBody.map((child, i) => (
              <BodyBlock key={`e-${i}`} block={child} ctx={ctx} renderNonIf={renderNonIf} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Reconstruct the original `If ... [then ...] [else ...]` source as plain
 * prose when the condition doesn't reference any known variable. The parser
 * already discarded the raw text, so we serialize from the structured block —
 * good enough to preserve the author's words.
 */
function ifBlockAsProse(block: IfBlock): string {
  const renderClause = (c: Clause): string => {
    if (c.group) {
      const inner = c.group.map((g, i) => (i === 0 ? renderClause(g) : `${g.joiner === 'or' ? 'Or' : 'And'} ${renderClause(g)}`)).join(' ');
      return `${c.negate ? 'Not ' : ''}(${inner})`;
    }
    const lhs = c.left;
    if (!c.right && !c.rightIsString) return `${c.negate ? 'Not ' : ''}${lhs}`;
    const rhs = c.rightIsString ? `"${c.right}"` : c.right;
    return `${c.negate ? 'Not ' : ''}${lhs} ${opGlyph(c.op)} ${rhs}`;
  };
  const cond = block.clauses
    .map((c, i) => (i === 0 ? renderClause(c) : `${c.joiner === 'or' ? 'Or' : 'And'} ${renderClause(c)}`))
    .join(' ');
  return `If ${cond}`;
}

/** Collapsible card for a single top-level `If` (+ optional `Else`) branch. */
export const IfCard = React.memo(function IfCard({
  block,
  ctx,
  renderNonIf,
}: {
  block: IfBlock;
  ctx: InlineCtx;
  renderNonIf: (block: ReasoningBlock, ctx: InlineCtx) => React.ReactNode;
}) {
  const id = useId();
  const [open, toggle] = useOpenCard(id);
  // If none of the clauses on the leading line reference a known variable
  // (either `@variables.X` / `@system_variables.X` or a bare name declared
  // in `variableTypes`), the whole `If`/`Else` branch is English, not
  // structure — demote to inline prose along with its body so we don't
  // render an empty card around a sentence.
  const condIsStructural = block.clauses.some((c) => clauseLeftIsKnownVariable(c, ctx.variableTypes));
  if (!condIsStructural) {
    return (
      <>
        <p className="agent-detail-flow__prose">
          <InlineNodes inline={parseInline(ifBlockAsProse(block))} {...ctx} />
        </p>
        {block.consequent && (
          <p className="agent-detail-flow__prose">
            <InlineNodes inline={block.consequent} {...ctx} />
          </p>
        )}
        {block.body.map((child, i) => (
          <BodyBlock key={i} block={child} ctx={ctx} renderNonIf={renderNonIf} />
        ))}
        {block.elseBody && block.elseBody.length > 0 && (
          <>
            <p className="agent-detail-flow__prose">{t('kw.else')}</p>
            {block.elseBody.map((child, i) => (
              <BodyBlock key={`e-${i}`} block={child} ctx={ctx} renderNonIf={renderNonIf} />
            ))}
          </>
        )}
      </>
    );
  }
  return (
    <div className={`agent-detail-ifcard${open ? ' agent-detail-ifcard--open' : ''}`}>
      <button
        type="button"
        className="agent-detail-ifcard__header"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="agent-detail-ifcard__chevron" aria-hidden>
          <ChevronIcon />
        </span>
        <ClauseStrip clauses={block.clauses} ctx={ctx} />
      </button>
      {open && <IfBody block={block} ctx={ctx} renderNonIf={renderNonIf} />}
    </div>
  );
});

export const NestedIf = React.memo(function NestedIf({
  block,
  ctx,
  renderNonIf,
}: {
  block: IfBlock;
  ctx: InlineCtx;
  renderNonIf: (block: ReasoningBlock, ctx: InlineCtx) => React.ReactNode;
}) {
  const id = useId();
  const [open, toggle] = useOpenCard(id);
  const condIsStructural = block.clauses.some((c) => clauseLeftIsKnownVariable(c, ctx.variableTypes));
  if (!condIsStructural) {
    return (
      <>
        <p className="agent-detail-flow__prose">
          <InlineNodes inline={parseInline(ifBlockAsProse(block))} {...ctx} />
        </p>
        {block.consequent && (
          <p className="agent-detail-flow__prose">
            <InlineNodes inline={block.consequent} {...ctx} />
          </p>
        )}
        {block.body.map((child, i) => (
          <BodyBlock key={i} block={child} ctx={ctx} renderNonIf={renderNonIf} />
        ))}
        {block.elseBody && block.elseBody.length > 0 && (
          <>
            <p className="agent-detail-flow__prose">{t('kw.else')}</p>
            {block.elseBody.map((child, i) => (
              <BodyBlock key={`e-${i}`} block={child} ctx={ctx} renderNonIf={renderNonIf} />
            ))}
          </>
        )}
      </>
    );
  }
  return (
    <>
      <button
        type="button"
        className="agent-detail-ifcard__header agent-detail-ifcard__header--nested"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="agent-detail-ifcard__chevron" aria-hidden>
          <ChevronIcon />
        </span>
        <ClauseStrip clauses={block.clauses} ctx={ctx} />
      </button>
      {open && <IfBody block={block} ctx={ctx} renderNonIf={renderNonIf} />}
    </>
  );
});

/** Render a clause list (e.g. `A == B And C != "X"`) on the If header. */
export function ClauseStrip({ clauses, ctx }: { clauses: Clause[]; ctx: InlineCtx }) {
  return (
    <span className="agent-detail-clauses">
      <span className="agent-detail-flow__kw">{t('kw.if')}</span>
      <ClauseList clauses={clauses} ctx={ctx} />
    </span>
  );
}

/**
 * Render an ordered list of clauses joined by `And`/`Or`. Used both at the
 * top of an If header and recursively for parenthesized sub-expressions.
 */
export function ClauseList({ clauses, ctx }: { clauses: Clause[]; ctx: InlineCtx }) {
  return (
    <>
      {clauses.map((c, i) => (
        <React.Fragment key={i}>
          {c.joiner && (
            <span className="agent-detail-clauses__joiner">
              {c.joiner === 'and' ? t('kw.and') : t('kw.or')}
            </span>
          )}
          <ClausePill clause={c} ctx={ctx} />
        </React.Fragment>
      ))}
    </>
  );
}

export function ClausePill({ clause, ctx }: { clause: Clause; ctx: InlineCtx }) {
  // Parenthesized sub-expression — render its inner clause list inside
  // visible parens so grouping is preserved on screen.
  if (clause.group) {
    return (
      <span className="agent-detail-clause agent-detail-clause--group">
        {clause.negate && <span className="agent-detail-flow__kw">{t('kw.not')}</span>}
        <span className="agent-detail-clauses__paren">(</span>
        <ClauseList clauses={clause.group} ctx={ctx} />
        <span className="agent-detail-clauses__paren">)</span>
      </span>
    );
  }
  // Render the right-hand side whenever the source actually had a comparison —
  // a quoted empty string (`!= ""`) is meaningful and must not be hidden by a
  // raw `.length > 0` check.
  const hasRhs = clause.rightIsString || clause.right.length > 0;
  // The token after `If` / `If Not` is only a variable chip when it's an
  // explicit `@variables.X` ref or a bare name that matches a declared
  // variable. Anything else (a literal phrase, unknown identifier) renders
  // as plain text — the chip family belongs to known variables.
  const leftIsRef = clause.left.startsWith('@');
  const leftRoot = clause.left.split('.')[0];
  const leftIsKnownVar =
    !leftIsRef && Object.prototype.hasOwnProperty.call(ctx.variableTypes, leftRoot);
  const renderLeftAsText = !leftIsRef && !leftIsKnownVar;
  return (
    <span className="agent-detail-clause">
      {clause.negate && <span className="agent-detail-flow__kw">{t('kw.not')}</span>}
      {renderLeftAsText ? <span>{clause.left}</span> : <Operand text={clause.left} ctx={ctx} />}
      {hasRhs && (
        <>
          <span className="agent-detail-flow__op">{opGlyph(clause.op)}</span>
          <RhsOperand
            text={clause.right}
            isString={clause.rightIsString}
            ctx={ctx}
          />
        </>
      )}
    </span>
  );
}

/**
 * Non-If blocks rendered inside the body of an If or at the top level.
 * For nested Ifs, renders the NestedIf component. For other block types,
 * the parent must provide a `renderNonIf` callback.
 */
export function BodyBlock({
  block,
  ctx,
  renderNonIf,
}: {
  block: ReasoningBlock;
  ctx: InlineCtx;
  renderNonIf: (block: ReasoningBlock, ctx: InlineCtx) => React.ReactNode;
}) {
  if (block.kind === 'if') {
    // Nested If — still a card but with a tighter indent.
    return (
      <div className="agent-detail-ifcard agent-detail-ifcard--nested">
        <NestedIf block={block} ctx={ctx} renderNonIf={renderNonIf} />
      </div>
    );
  }
  return <>{renderNonIf(block, ctx)}</>;
}
