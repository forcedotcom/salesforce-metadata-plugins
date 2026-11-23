/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { buildDecisionDiagram, type DecisionDiagram } from './decisionDiagram.js';
import { astTokens as tokens } from './astTokens.js';
import {
  parse,
  syntaxRules as generatedRules,
  syntaxTokens as generatedTokens,
} from './generated/formulaParser.js';

const syntaxRules = generatedRules as readonly string[];
const syntaxTokens = generatedTokens as readonly string[];

export type FormulaAst = { type: number; text: string; children: FormulaAst[] };
type ParseOptions = {
  allowSubscripts?: boolean;
  parseAsReference?: boolean;
  parseAsTemplate?: boolean;
  failOnEmbeddedFormulaExceptions?: boolean;
};

type SyntaxToken = { type: number; text: string; start: number; stop: number };
type Rule = { ruleIndex: number; children: SyntaxNode[]; start: SyntaxToken; stop: SyntaxToken };
type Terminal = { symbol: SyntaxToken };
type SyntaxNode = Rule | Terminal;
type Span = { start: number; end: number };
const sourceSpans = new WeakMap<FormulaAst, Span>();

function ast(type: number, text: string, children: FormulaAst[] = []): FormulaAst {
  return { type, text, children };
}

function tokenName(node: SyntaxNode): string | undefined {
  return 'symbol' in node ? syntaxTokens[node.symbol.type] : undefined;
}

function ruleName(node: SyntaxNode): string | undefined {
  return 'ruleIndex' in node ? syntaxRules[node.ruleIndex] : undefined;
}

// These aliases are the canonical AST tokens in ANTLR4GrammarVisitor.
const infixAliases: Partial<Record<number, [number, string]>> = {
  [tokens.INFIX_OR]: [tokens.OR, 'or'],
  [tokens.INFIX_AND]: [tokens.AND, 'and'],
  [tokens.NOT_EQUAL2]: [tokens.NOT_EQUAL, '<>'],
  [tokens.EQUAL2]: [tokens.EQUAL, '='],
};

const unaryAliases: Partial<Record<number, number>> = {
  [tokens.PLUS]: tokens.UNARY_PLUS,
  [tokens.MINUS]: tokens.UNARY_MINUS,
  [tokens.BANG]: tokens.NOT,
};

function visitInfix(children: SyntaxNode[]): FormulaAst {
  let left = visit(children[0]);
  for (let index = 1; index < children.length; index += 2) {
    const operator = visit(children[index]);
    const [type, text] = infixAliases[operator.type] ?? [operator.type, operator.text];
    const right = visit(children[index + 1]);
    const start = sourceSpans.get(left)?.start;
    const end = sourceSpans.get(right)?.end;
    left = ast(type, text, [left, right]);
    if (start !== undefined && end !== undefined) {
      sourceSpans.set(left, { start, end });
    }
  }
  return left;
}

function visitMap(children: SyntaxNode[]): FormulaAst {
  const entries: FormulaAst[] = [];
  for (let index = 1; index < children.length - 1; index += 4) {
    const key = visit(children[index]);
    if (key.type === tokens.IDENT) {
      key.type = tokens.NOUNESCAPE_STRING_LITERAL;
    }
    entries.push(key, visit(children[index + 2]));
  }
  return ast(tokens.FUNCTION_CALL, 'map', entries);
}

function visit(node: SyntaxNode): FormulaAst {
  const result = visitSyntax(node);
  const first = 'symbol' in node ? node.symbol : node.start;
  const last = 'symbol' in node ? node.symbol : node.stop;
  if (first && last && first.start >= 0 && last.stop >= first.start) {
    sourceSpans.set(result, { start: first.start, end: last.stop + 1 });
  }
  return result;
}

function visitSyntax(node: SyntaxNode): FormulaAst {
  if ('symbol' in node) {
    return ast(tokens[syntaxTokens[node.symbol.type]], node.symbol.text);
  }
  const { children } = node;
  switch (ruleName(node)) {
    case 'formula':
      return ast(tokens.ROOT, 'root', [visit(children[0])]);
    case 'fieldReferenceRoot':
      return ast(tokens.DYNAMIC_REF_ROOT, 'referenceroot', [visit(children[0])]);
    case 'fieldReference':
    case 'fieldReferenceLiteral':
    case 'constant':
    case 'map':
    case 'expression':
      return visit(children[0]);
    case 'logicalOrExpression':
    case 'logicalAndExpression':
    case 'equalityExpression':
    case 'relationalExpression':
    case 'additiveExpression':
    case 'multiplicativeExpression':
    case 'exponentExpression':
      return visitInfix(children);
    case 'unaryExpression': {
      const first = visit(children[0]);
      if (children.length === 1) {
        return first;
      }
      return ast(
        unaryAliases[first.type] ?? first.type,
        first.type === tokens.BANG ? 'not' : first.text,
        [visit(children[1])]
      );
    }
    case 'primaryExpression':
      return visit(children[tokenName(children[0]) === 'LPAREN' ? 1 : 0]);
    case 'functionCall':
      return ast(
        tokens.FUNCTION_CALL,
        visit(children[0]).text,
        children.filter((child) => ruleName(child) === 'expression').map(visit)
      );
    case 'map_content':
      return visitMap(children);
    case 'subscriptedExpression':
      return children.slice(1).reduce((base, child) => {
        const selector = visit(child);
        selector.children.unshift(base);
        return selector;
      }, visit(children[0]));
    case 'fieldSelector': {
      const selector = visit(children[1]);
      if (tokenName(children[0]) === 'DOT') {
        selector.type = tokens.DYNAMIC_REF_IDENT;
      }
      return ast(tokens.DYNAMIC_REF, '[]', [selector]);
    }
    default:
      throw new Error(`Unexpected formula grammar rule: ${ruleName(node)}`);
  }
}

function parseExpression(source: string, options: ParseOptions): FormulaAst {
  return visit(
    parse(source, !!options.allowSubscripts, !!options.parseAsReference) as unknown as SyntaxNode
  );
}

function isEscaped(source: string, index: number): boolean {
  let previous = index - 1;
  while (source[previous] === '\\') {
    previous--;
  }
  return (index - previous - 1) % 2 === 1;
}

// FormulaUtils.parseTemplate scans delimiters before parsing embedded expressions.
function parseTemplate(source: string, options: ParseOptions): FormulaAst {
  const children: FormulaAst[] = [];
  let textStart = 0;
  let formulaStart = -1;
  let quote: '"' | "'" | undefined;
  let inComment = false;

  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    const next = source[index + 1];
    if (formulaStart === -1) {
      if (char === '{' && next === '!') {
        if (textStart < index) {
          children.push(ast(tokens.TEMPLATE_STRING_LITERAL, source.slice(textStart, index)));
        }
        formulaStart = index + 2;
        index++;
      }
    } else if (!inComment && !quote && char === '/' && next === '*') {
      inComment = true;
    } else if (inComment && char === '*' && next === '/') {
      inComment = false;
    } else if (!inComment && (char === '"' || char === "'") && (!quote || quote === char)) {
      if (!isEscaped(source, index)) {
        quote = quote ? undefined : char;
      }
    } else if (!inComment && !quote && char === '}') {
      if (formulaStart < index) {
        try {
          const embedded = parseExpression(source.slice(formulaStart, index), options);
          children.push(embedded.children[0]);
        } catch (error) {
          if (
            !(error instanceof SyntaxError) ||
            options.failOnEmbeddedFormulaExceptions !== false
          ) {
            throw error;
          }
          children.push(ast(tokens.STRING_LITERAL, '""'));
        }
      }
      formulaStart = -1;
      textStart = index + 1;
    }
  }

  if (formulaStart !== -1) {
    throw new SyntaxError('Unclosed embedded formula.');
  }
  if (textStart < source.length) {
    children.push(ast(tokens.TEMPLATE_STRING_LITERAL, source.slice(textStart)));
  }
  return ast(tokens.ROOT, 'root', [ast(tokens.FUNCTION_CALL, 'template', children)]);
}

export function parseFormula(source: string, options: ParseOptions = {}) {
  const root = options.parseAsTemplate
    ? parseTemplate(source, options)
    : parseExpression(source, options);
  const references = new Set<string>();
  // Match the Java visitor's in-order walk of its first-child/next-sibling tree.
  const pending = [{ node: root, expanded: false }];
  while (pending.length > 0) {
    const { node, expanded } = pending[pending.length - 1];
    pending.pop();
    if (!expanded && node.children.length > 0) {
      for (let index = node.children.length - 1; index > 0; index--) {
        pending.push({ node: node.children[index], expanded: false });
      }
      pending.push({ node, expanded: true });
      pending.push({ node: node.children[0], expanded: false });
    } else if (node.type === tokens.IDENT) {
      references.add(node.text.startsWith('ID:') ? node.text.slice(3) : node.text);
    }
  }

  return { ast: root, references: Array.from(references).sort() };
}

export function analyzeFormula(source: string): {
  diagram?: DecisionDiagram;
  references: string[];
  error?: string;
} {
  try {
    const { ast: root, references } = parseFormula(source);
    const expression = root.children[0];
    return {
      diagram: buildDecisionDiagram(expression, (node) => {
        const span = sourceSpans.get(node);
        return span ? source.slice(span.start, span.end) : node.text;
      }),
      references,
    };
  } catch (error) {
    if (!(error instanceof SyntaxError) && !(error instanceof RangeError)) {
      throw error;
    }
    return { references: [], error: 'Could not parse this formula.' };
  }
}
