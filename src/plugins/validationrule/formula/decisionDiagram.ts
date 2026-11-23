/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { FormulaAst } from './analyzeFormula.js';
import { astTokens as tokens } from './astTokens.js';

type Destination = number;
type DecisionNode =
  | { kind: 'outcome'; blocksSave: boolean }
  | {
      kind: 'check' | 'match';
      label: string;
      match?: string;
      inputs?: string[];
      yes: Destination;
      no: Destination;
    };
export type DecisionDiagram = { entry: Destination; nodes: DecisionNode[] };

function construct(node: FormulaAst): string {
  if (node.type === tokens.AND) {
    return 'AND';
  }
  if (node.type === tokens.OR) {
    return 'OR';
  }
  if (node.type === tokens.NOT) {
    return 'NOT';
  }
  if (node.type === tokens.FUNCTION_CALL) {
    return node.text.toUpperCase();
  }
  return '';
}

// Without schema or runtime values, only literal Boolean operands are known here.
function booleanLiteral(node: FormulaAst): boolean {
  return node.type === tokens.TRUE || node.type === tokens.FALSE;
}

export function buildDecisionDiagram(
  expression: FormulaAst,
  label: (node: FormulaAst) => string
): DecisionDiagram {
  const nodes: DecisionNode[] = [
    { kind: 'outcome', blocksSave: true },
    { kind: 'outcome', blocksSave: false },
  ];

  function append(node: DecisionNode): Destination {
    return nodes.push(node) - 1;
  }

  // Destinations describe possible results, not an engine execution trace.
  function build(node: FormulaAst, yes: Destination, no: Destination): Destination {
    if (node.type === tokens.TRUE) {
      return yes;
    }
    if (node.type === tokens.FALSE) {
      return no;
    }

    const children = node.children;
    const name = construct(node);
    if (name === 'AND' && children.length > 0) {
      return children.reduceRight((next, child) => build(child, next, no), yes);
    }
    if (name === 'OR' && children.length > 0) {
      return children.reduceRight((next, child) => build(child, yes, next), no);
    }
    if (name === 'NOT' && children.length === 1 && booleanLiteral(children[0])) {
      return build(children[0], no, yes);
    }
    if (name === 'IF' && children.length === 3) {
      return build(children[0], build(children[1], yes, no), build(children[2], yes, no));
    }
    if (name === 'CASE' && children.length >= 4 && children.length % 2 === 0) {
      const selector = label(children[0]);
      let next = build(children[children.length - 1], yes, no);
      for (let index = children.length - 3; index >= 1; index -= 2) {
        next = append({
          kind: 'match',
          label: selector,
          match: label(children[index]),
          yes: build(children[index + 1], yes, no),
          no: next,
        });
      }
      return next;
    }
    return append({ kind: 'check', label: label(node), inputs: children.map(label), yes, no });
  }

  return { entry: build(expression, 0, 1), nodes };
}
