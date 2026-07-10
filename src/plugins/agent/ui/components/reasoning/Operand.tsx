/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { parseInline } from '../../../extract/reasoningParser.js';
import { parseNamespacedRef } from '../../../extract/parseNamespacedRef.js';
import { RefChip, variableTypeDecoration } from '../chips/RefChip';
import { iconForVariableKind } from '../icons';
import type { InlineCtx } from '../types';
import { InlineNodes } from './InlineNodes';

/**
 * Render an operand: a `@namespace.X` ref becomes a typed chip; bare text
 * (action input/output param names) still renders a chip with a generic
 * icon so the run-clause CSS that tints the action-side icon black has
 * something to target.
 *
 * `forceVarKind` lets a run-clause force the variable-icon family on a side
 * that wouldn't normally pick one (bare input names; `@outputs.X` refs) so
 * both sides of a `with`/`set` clause share the icon derived from the
 * `@variables.X` side. See `RunClauseRow`.
 */
export function Operand({
  text,
  ctx,
  forceVarKind,
  useDark,
}: {
  text: string;
  ctx: InlineCtx;
  forceVarKind?: string;
  useDark?: boolean;
}) {
  if (text.startsWith('@')) {
    return (
      <RefChip
        path={text}
        variableTypes={ctx.variableTypes}
        actionTargets={ctx.actionTargets}
        actionNames={ctx.actionNames}
        onSelectAction={ctx.onSelectAction}
        forceVarKind={forceVarKind}
        labelByName={ctx.labelByName}
        useDark={useDark}
      />
    );
  }
  // Pick the chip's icon from, in order:
  //   1. `forceVarKind` (set by run-clause partner-icon sharing)
  //   2. the declared type of the bare-name variable (e.g. `set foo = ...`
  //      where `foo` is declared as `Boolean` should render the `◐` icon,
  //      not the default `Aa` string-variable fallback)
  //   3. fall back to whatever `variableTypeDecoration(undefined)` yields
  //      (the `Aa` / unknown chip).
  const varRoot = parseNamespacedRef(`@x.${text}`)?.root ?? text.split('.')[0];
  const declaredType = ctx.variableTypes[varRoot];
  const deco = forceVarKind
    ? { kind: forceVarKind, glyph: variableTypeDecoration(forceVarKind).glyph }
    : variableTypeDecoration(declaredType);
  const Icon = iconForVariableKind(deco.kind, { dark: useDark });
  return (
    <span className={`agent-chip agent-chip--var var-${deco.kind}`}>
      <span className="agent-chip__icon agent-chip__icon--svg" aria-hidden>
        <Icon size={14} />
      </span>
      {text}
    </span>
  );
}

/**
 * Right-hand-side / value operand. Constants (string literals OR bare tokens
 * such as `True`, `0`, `null`) render as a plain text chip with no icon —
 * the icon family belongs to variables/refs, and putting an `Aa` icon next
 * to a literal misleads the reader into thinking the value is a variable.
 * References (`@variables.X`, `@outputs.X`, …) still flow through `Operand`
 * so they pick up the right ref-chip decoration.
 */
export function RhsOperand({
  text,
  isString,
  ctx,
  forceVarKind,
  useDark,
}: {
  text: string;
  isString?: boolean;
  ctx: InlineCtx;
  forceVarKind?: string;
  useDark?: boolean;
}) {
  // A templated string OR an expression that mixes a reference with surrounding
  // text reads better as inline text+chips than as a single solid chip. The
  // triggers are:
  //   - `isString` AND the literal contains a `{!@...}` merge field or any `@`
  //     reference (e.g. `"hello @variables.name"` from a template)
  //   - the expression points to an action (`@actions.X` / `@action.X`) —
  //     surface as text so the action chip renders inline rather than the
  //     whole expression collapsing into one ref chip
  //   - the expression has a reference mixed with other content (anything
  //     before/after the `@`) — render inline so the surrounding text shows.
  const hasRef = /@\w/.test(text);
  const isActionRef = /@actions?\./.test(text);
  const isPureRef = /^@[\w.]+$/.test(text.trim());
  const renderAsInline =
    (isString && hasRef) || (hasRef && (isActionRef || !isPureRef));
  if (renderAsInline) {
    const body = isString ? `"${text}"` : text;
    return (
      <span className="agent-detail-flow__inline-rhs">
        <InlineNodes inline={parseInline(body)} {...ctx} />
      </span>
    );
  }
  if (isString) {
    return <span className="agent-chip agent-chip--value">{`"${text}"`}</span>;
  }
  if (text.startsWith('@')) {
    return <Operand text={text} ctx={ctx} forceVarKind={forceVarKind} useDark={useDark} />;
  }
  return <span className="agent-chip agent-chip--value">{text}</span>;
}
