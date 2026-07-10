/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Heuristic parser that lifts the prose inside `reasoning.instructions`
 * into a structured tree of blocks for the detail panel to render.
 *
 * The agentscript parser exposes `instructions:` only as a flattened
 * template string, so we re-derive the structure here. Supported shapes:
 *
 *   **Label**: identifier               → declaration block
 *   ## Heading                          → header block (1-6 levels)
 *   - bullet item                       → bullet block
 *   1. numbered item                    → numbered block
 *   If <expr>                           → if block; following indented
 *     <body>                              lines become its body. The
 *                                         condition supports multiple
 *                                         clauses joined by `And` / `Or`.
 *   If <expr> → <consequent>            → inline consequent (no body)
 *   anything else                       → prose block
 *
 * Inline content (used inside every block body / consequent) supports
 * **bold**, snake_case identifiers, `@variables.X` refs, and `→` arrows.
 * Quoted strings are left as plain text so any identifiers nested inside
 * them (e.g. `"...vai su order_url_over5"`) still surface as chips.
 *
 * The parser is forgiving — anything it can't classify falls through to
 * a prose block so the renderer still shows every line.
 */

import { assertNever } from './assertNever.js';

export type Op = '==' | '!=' | '>=' | '<=' | '>' | '<' | '=' | 'is' | 'is not';

export interface Clause {
  /** undefined for the first clause; `'and'` / `'or'` for subsequent ones. */
  joiner?: 'and' | 'or';
  /** Unary `not` prefix on the clause (e.g. `not @variables.flag`). */
  negate?: boolean;
  left: string;
  op: Op;
  right: string;
  /** True when the right-hand side was authored as a `"quoted"` literal. */
  rightIsString: boolean;
  /**
   * Nested clause list when this slot came from a parenthesized sub-expression
   * like `(A or B)`. When present, `left`/`op`/`right` are placeholders and the
   * renderer shows the sub-list inside parens.
   */
  group?: Clause[];
}

export type Inline =
  | { kind: 'text'; text: string }
  // Bold carries its own inline children so chips/identifiers nested inside
  // `**...**` (e.g. `**{!@variables.foo}**`) still render as chips, not as
  // raw text inside a `<strong>`.
  | { kind: 'bold'; children: Inline[] }
  | { kind: 'ident'; name: string }
  | { kind: 'varRef'; path: string }
  | { kind: 'arrow' };

export interface IfBlock {
  kind: 'if';
  clauses: Clause[];
  /** Inline consequent when the source uses `If X → Y` on a single line. */
  consequent?: Inline[];
  body: ReasoningBlock[];
  /** Body of the `else:` block when the If has one. If + Else collapse together. */
  elseBody?: ReasoningBlock[];
}

/** Top-level `set @var = expr`. */
export interface SetBlock {
  kind: 'set';
  target: string;
  value: string;
  valueIsString: boolean;
}

/** Top-level `to @target` / `transition @target`. */
export interface TransitionBlock {
  kind: 'transition';
  target: string;
}

/** `run @action` followed by zero+ indented `with` / `set` / `to` clauses. */
export interface RunBlock {
  kind: 'run';
  action: string;
  clauses: RunClause[];
}

export interface RunClause {
  /** `with X = Y` (input), `set @X = Y` (output), or `to X` (transition target). */
  kind: 'with' | 'set' | 'to';
  target: string;
  value?: string;
  valueIsString?: boolean;
}

export interface DeclarationBlock {
  kind: 'declaration';
  label: Inline[];
  value: string;
}

export interface HeaderBlock {
  kind: 'header';
  level: number;
  inline: Inline[];
}

export interface BulletBlock {
  kind: 'bullet';
  inline: Inline[];
}

export interface NumberedBlock {
  kind: 'numbered';
  n: number;
  inline: Inline[];
}

export interface ProseBlock {
  kind: 'prose';
  inline: Inline[];
}

export type ReasoningBlock =
  | IfBlock
  | SetBlock
  | TransitionBlock
  | RunBlock
  | DeclarationBlock
  | HeaderBlock
  | BulletBlock
  | NumberedBlock
  | ProseBlock;

interface ParsedLine {
  indent: number;
  trimmed: string;
}

/**
 * Recursion cap for the block parser. Agent reasoning bodies are authored by
 * hand and never reach this depth; the cap is a defence against pathological
 * or adversarial input (e.g. thousands of leading-indent levels) causing a
 * stack overflow inside the webview.
 */
const MAX_BLOCK_DEPTH = 64;

/**
 * Cap the length of a single clause text passed to the comparison regexes.
 * The patterns use bounded greedy/lazy quantifiers (`.+?` / `.+`) which are
 * safe but can still spike CPU on adversarial input. Anything longer than
 * this is treated as a single-left-side clause with no comparison.
 */
const MAX_CLAUSE_LENGTH = 4096;

/** Top-level entry point. Returns the structured tree of blocks. */
export function parseReasoning(text: string): ReasoningBlock[] {
  const lines = preprocessLines(text);
  const { blocks } = parseBlocks(lines, 0, -1, 0);
  return blocks;
}

/** True when the parser produced at least one structural block. */
export function hasStructure(blocks: ReasoningBlock[]): boolean {
  return blocks.some(
    (b) =>
      b.kind === 'if' ||
      b.kind === 'run' ||
      b.kind === 'set' ||
      b.kind === 'transition' ||
      b.kind === 'declaration' ||
      b.kind === 'header' ||
      b.kind === 'bullet' ||
      b.kind === 'numbered'
  );
}

/**
 * Collect identifier names that match a known action set, walking the
 * block tree in source order. Used by the header flow strip as a
 * navigation aid.
 */
export function collectActionRefs(blocks: ReasoningBlock[], actionNames: Set<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (name: string) => {
    if (actionNames.has(name) && !seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  };
  const walkInline = (parts: Inline[]) => {
    for (const p of parts) {
      if (p.kind === 'ident') {
        push(p.name);
      } else if (p.kind === 'bold') {
        walkInline(p.children);
      }
    }
  };
  const walkClauses = (cs: Clause[]) => {
    for (const c of cs) {
      if (c.group) {
        walkClauses(c.group);
        continue;
      }
      push(c.left);
      if (!c.rightIsString) {
        push(c.right);
      }
    }
  };
  const walk = (b: ReasoningBlock) => {
    switch (b.kind) {
      case 'if':
        walkClauses(b.clauses);
        if (b.consequent) {
          walkInline(b.consequent);
        }
        for (const child of b.body) {
          walk(child);
        }
        if (b.elseBody) {
          for (const child of b.elseBody) {
            walk(child);
          }
        }
        break;
      case 'run':
        push(stripAt(b.action));
        break;
      case 'set':
        push(stripAt(b.target));
        if (!b.valueIsString) {
          push(stripAt(b.value));
        }
        break;
      case 'transition':
        push(stripAt(b.target));
        break;
      case 'declaration':
        push(b.value);
        walkInline(b.label);
        break;
      case 'header':
      case 'bullet':
      case 'numbered':
      case 'prose':
        walkInline(b.inline);
        break;
      default:
        assertNever(b);
    }
  };
  for (const b of blocks) {
    walk(b);
  }
  return out;
}

function preprocessLines(text: string): ParsedLine[] {
  return text
    .split(/\r?\n/)
    .map((raw) => {
      const match = raw.match(/^[ \t]*/);
      const lead = match ? match[0] : '';
      // Treat each tab as 4 spaces so mixed indentation still compares.
      const indent = lead.replace(/\t/g, '    ').length;
      const trimmed = raw.replace(/^[ \t]+/, '').replace(/\s+$/, '');
      return { indent, trimmed };
    })
    .filter((l) => l.trimmed.length > 0);
}

/**
 * Recursively consume lines whose indent is strictly greater than
 * `parentIndent`. Each `If` line opens a nested scope.
 */
function parseBlocks(
  lines: ParsedLine[],
  startIdx: number,
  parentIndent: number,
  depth: number,
  /**
   * True when the current scope is the body of an `If` (or `else`) block.
   * Nested `if` lines inside an existing If body are demoted to prose so
   * the visual hierarchy stays flat — only the outermost branch becomes a
   * structural If card. The inner `if` still reads as a regular sentence.
   */
  insideIf = false
): { blocks: ReasoningBlock[]; nextIdx: number } {
  const blocks: ReasoningBlock[] = [];
  let i = startIdx;
  // Hit the depth cap → render the remainder of the indented region as flat
  // prose lines so nothing is silently dropped, and bail out without recursing.
  if (depth >= MAX_BLOCK_DEPTH) {
    while (i < lines.length && lines[i].indent > parentIndent) {
      blocks.push({ kind: 'prose', inline: parseInline(lines[i].trimmed) });
      i++;
    }
    return { blocks, nextIdx: i };
  }

  while (i < lines.length) {
    const line = lines[i];
    if (line.indent <= parentIndent) {
      break;
    }

    const ifMatch = matchIfLine(line.trimmed);
    if (ifMatch) {
      const clauses = parseConditionExpr(ifMatch.conditionText);
      // If the condition references no variables / identifiers, treat the
      // whole `If ...` line as prose — it's narrative rather than a real
      // branch. Any following indented lines fall through to be parsed as
      // siblings at this scope.
      //
      // Also demote when the condition itself contains another `if` word —
      // e.g. "If we should check if the order is valid". That second `if`
      // means the leading `If` is part of an English sentence, not a real
      // branch keyword.
      // When already inside an If body, demote any further `if` line to
      // prose so we don't render nested If cards — the visual hierarchy
      // stays one level deep and the nested condition reads as text.
      // Indented follow-on lines belonging to that nested `if` are NOT
      // re-parsed as structure either; they fall through this loop and
      // get picked up by the regular block matchers at their own indent.
      if (insideIf) {
        blocks.push({ kind: 'prose', inline: parseInline(line.trimmed) });
        i++;
        continue;
      }
      if (!clausesHaveVariables(clauses) || containsInnerIf(ifMatch.conditionText)) {
        blocks.push({ kind: 'prose', inline: parseInline(line.trimmed) });
        i++;
        continue;
      }
      const consequent = ifMatch.consequent ? parseInline(ifMatch.consequent) : undefined;
      const { blocks: body, nextIdx } = parseBlocks(lines, i + 1, line.indent, depth + 1, true);
      let nextI = nextIdx;
      // If the very next sibling is an `else:` at the same indent, attach it.
      let elseBody: ReasoningBlock[] | undefined;
      if (
        nextI < lines.length &&
        lines[nextI].indent === line.indent &&
        /^else\s*:?\s*$/i.test(lines[nextI].trimmed)
      ) {
        const { blocks: eBody, nextIdx: nextAfterElse } = parseBlocks(
          lines,
          nextI + 1,
          line.indent,
          depth + 1,
          true
        );
        elseBody = eBody;
        nextI = nextAfterElse;
      }
      blocks.push({ kind: 'if', clauses, consequent, body, elseBody });
      i = nextI;
      continue;
    }

    const runMatch = matchRunLine(line.trimmed);
    if (runMatch) {
      const { clauses: runClauses, nextIdx } = parseRunClauses(lines, i + 1, line.indent);
      // A run with no `with` (input) and no `set` (output) clauses carries
      // no I/O — render it as prose instead of a structural Run row. A
      // `to`-only run still has no inputs/outputs, so it demotes too. Emit
      // every consumed line (header + indented clauses) as prose so the
      // indented `to @x` doesn't get re-parsed as an orphan transition.
      const hasIO = runClauses.some((c) => c.kind === 'with' || c.kind === 'set');
      if (!hasIO) {
        for (let j = i; j < nextIdx; j++) {
          blocks.push({ kind: 'prose', inline: parseInline(lines[j].trimmed) });
        }
        i = nextIdx;
        continue;
      }
      blocks.push({ kind: 'run', action: runMatch.action, clauses: runClauses });
      i = nextIdx;
      continue;
    }

    const setMatch = matchSetLine(line.trimmed);
    if (setMatch) {
      blocks.push({
        kind: 'set',
        target: setMatch.target,
        value: setMatch.value,
        valueIsString: setMatch.valueIsString,
      });
      i++;
      continue;
    }

    const toMatch = matchTransitionLine(line.trimmed);
    if (toMatch) {
      blocks.push({ kind: 'transition', target: toMatch.target });
      i++;
      continue;
    }

    const headerMatch = line.trimmed.match(/^(#{2,6})\s+(.+)$/);
    if (headerMatch) {
      blocks.push({
        kind: 'header',
        level: headerMatch[1].length,
        inline: parseInline(headerMatch[2]),
      });
      i++;
      continue;
    }

    const bulletMatch = line.trimmed.match(/^[-*+]\s+(.+)$/);
    if (bulletMatch) {
      blocks.push({ kind: 'bullet', inline: parseInline(bulletMatch[1]) });
      i++;
      continue;
    }

    const numberedMatch = line.trimmed.match(/^(\d+)[.)]\s+(.+)$/);
    if (numberedMatch) {
      blocks.push({
        kind: 'numbered',
        n: parseInt(numberedMatch[1], 10),
        inline: parseInline(numberedMatch[2]),
      });
      i++;
      continue;
    }

    const declMatch = line.trimmed.match(
      /^(\*\*[^*\n]+\*\*[^:\n]*)\s*:\s*([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\s*$/
    );
    if (declMatch) {
      blocks.push({
        kind: 'declaration',
        label: parseInline(declMatch[1].trim()),
        value: declMatch[2],
      });
      i++;
      continue;
    }

    blocks.push({ kind: 'prose', inline: parseInline(line.trimmed) });
    i++;
  }
  return { blocks, nextIdx: i };
}

interface IfMatch {
  conditionText: string;
  consequent?: string;
}

/**
 * Match a line that begins with `If` (case-insensitive). When the line
 * contains `→` / `->`, the text after the arrow is captured as an inline
 * consequent — these `If X → Y` forms render without an indented body.
 */
/** Strip the leading `@` from a variable/action reference, if present. */
function stripAt(s: string): string {
  return s.startsWith('@') ? s.slice(1) : s;
}

/**
 * True when the condition references at least one `@variables.X` (or
 * `@system_variables.X`) ref. An `If` line that only references actions /
 * outputs / subagents / utils — or that has no `@`-ref at all — is narrative
 * prose and must not render as a structural branch. Only conditions that
 * gate on a real variable earn an If card.
 *
 * Note: prior versions treated any snake_case identifier or comparison
 * operator as "structural", which over-matched English sentences like
 * `If status_code is unclear`. An intermediate version relaxed this to any
 * `@`-prefixed ref, which still over-matched lines like
 * `If @actions.foo returns success`. The stricter `@variables`-only rule
 * eliminates both false-positive classes at the cost of demoting genuinely
 * structural conditions that omit the `@variables` prefix — those should be
 * flagged to the script author to add the prefix rather than be silently
 * rescued here.
 */
function clausesHaveVariables(clauses: Clause[]): boolean {
  for (const c of clauses) {
    if (c.group && clausesHaveVariables(c.group)) {
      return true;
    }
    if (looksLikeVariable(c.left)) {
      return true;
    }
    if (!c.rightIsString && looksLikeVariable(c.right)) {
      return true;
    }
  }
  return false;
}

const VAR_REF_RE = /@(?:system_)?variables\.\w/;
function looksLikeVariable(s: string): boolean {
  if (!s) {
    return false;
  }
  return VAR_REF_RE.test(s);
}

/**
 * True when the condition text contains a standalone `if` word (case
 * insensitive). Used to demote `If ... if ...` lines like
 * "If we should check if the order is valid" to prose — the second `if`
 * gives away that the leading `If` is English, not a branch keyword.
 *
 * Skips matches inside quoted strings so a literal like
 * `If status == "completed if reviewed"` stays a real branch.
 */
function containsInnerIf(s: string): boolean {
  if (!s) {
    return false;
  }
  // Strip double-quoted string literals so `"... if ..."` doesn't count.
  const stripped = s.replace(/"(?:[^"\\]|\\.)*"/g, '');
  return /\bif\b/i.test(stripped);
}

/**
 * Replace every double-quoted string in `s` with spaces of the same length,
 * so callers can scan for delimiters (`→`, `->`, `and`, `or`, ...) without
 * mis-firing on characters inside string literals — while keeping the
 * resulting indices aligned with the original text for slicing.
 */
function maskQuotedStrings(s: string): string {
  return s.replace(/"(?:[^"\\]|\\.)*"/g, (m) => ' '.repeat(m.length));
}

interface RunMatch {
  action: string;
}

function matchRunLine(line: string): RunMatch | null {
  const m = line.match(/^run\s+(@?[\w.]+)\s*:?\s*$/i);
  if (!m) {
    return null;
  }
  return { action: m[1] };
}

interface SetMatch {
  target: string;
  value: string;
  valueIsString: boolean;
}

function matchSetLine(line: string): SetMatch | null {
  const m = line.match(/^set\s+(@?[\w.]+)\s*=\s*(.+)$/i);
  if (!m) {
    return null;
  }
  const raw = m[2].trim();
  const isString = /^"(?:[^"\\]|\\.)*"$/.test(raw);
  return {
    target: m[1],
    value: isString ? raw.slice(1, -1) : raw,
    valueIsString: isString,
  };
}

interface ToMatch {
  target: string;
}

function matchTransitionLine(line: string): ToMatch | null {
  // Accepts `to @x`, `transition @x`, or `transition to @x` — the agentscript
  // source uses any of these forms interchangeably.
  const m = line.match(/^(?:transition\s+to|transition|to)\s+(@?[\w.]+)\s*$/i);
  if (!m) {
    return null;
  }
  return { target: m[1] };
}

/**
 * Consume the indented clauses that follow a `run` line. Each clause is one
 * of `with X = Y`, `set @X = Y`, or `to @X`. Stops at the first line whose
 * indent is `<= parentIndent` or whose content is none of the above.
 */
function parseRunClauses(
  lines: ParsedLine[],
  startIdx: number,
  parentIndent: number
): { clauses: RunClause[]; nextIdx: number } {
  const clauses: RunClause[] = [];
  let i = startIdx;
  while (i < lines.length) {
    const line = lines[i];
    if (line.indent <= parentIndent) {
      break;
    }

    const withMatch = line.trimmed.match(/^with\s+(@?[\w.]+)\s*=\s*(.+)$/i);
    if (withMatch) {
      const raw = withMatch[2].trim();
      const isString = /^"(?:[^"\\]|\\.)*"$/.test(raw);
      clauses.push({
        kind: 'with',
        target: withMatch[1],
        value: isString ? raw.slice(1, -1) : raw,
        valueIsString: isString,
      });
      i++;
      continue;
    }
    const setMatch = line.trimmed.match(/^set\s+(@?[\w.]+)\s*=\s*(.+)$/i);
    if (setMatch) {
      const raw = setMatch[2].trim();
      const isString = /^"(?:[^"\\]|\\.)*"$/.test(raw);
      clauses.push({
        kind: 'set',
        target: setMatch[1],
        value: isString ? raw.slice(1, -1) : raw,
        valueIsString: isString,
      });
      i++;
      continue;
    }
    const toMatch = line.trimmed.match(/^(?:transition\s+to|transition|to)\s+(@?[\w.]+)\s*$/i);
    if (toMatch) {
      clauses.push({ kind: 'to', target: toMatch[1] });
      i++;
      continue;
    }
    break;
  }
  return { clauses, nextIdx: i };
}

function matchIfLine(line: string): IfMatch | null {
  const m = line.match(/^if\s+(.+)$/i);
  if (!m) {
    return null;
  }
  // Strip trailing `:` (agentscript Python-style block) before parsing.
  const body = m[1].replace(/\s*:\s*$/, '');
  // Arrow split for the inline-consequent form `If X → Y`. The unicode `→`
  // tolerates optional whitespace on either side, but ASCII `->` MUST be
  // surrounded by whitespace — otherwise code-like content such as
  // `response->status` would be mis-parsed as condition=`response` /
  // consequent=`status`.
  //
  // Mask quoted strings first (same length so offsets stay aligned) so an
  // arrow inside a string literal like `"a → b"` doesn't split the line.
  //
  // Anchor the match on the arrow glyph itself — do NOT include leading
  // whitespace. Masking blanks quoted literals to spaces, so a leading `\s*`
  // would greedily swallow the run of whitespace that used to be a masked
  // literal (e.g. `== "done" → x` → the `\s*` consumes `"done"`'s mask and
  // the RHS gets sliced off). `.trim()` on the condition and consequent
  // handles the surrounding whitespace instead.
  const masked = maskQuotedStrings(body);
  const arrowMatch = masked.match(/→|(?<=\s)->(?=\s)/);
  if (arrowMatch && arrowMatch.index !== undefined && arrowMatch.index > 0) {
    const idx = arrowMatch.index;
    const conditionText = body.slice(0, idx).trim();
    const consequent = body.slice(idx + arrowMatch[0].length).trim();
    if (conditionText.length > 0 && consequent.length > 0) {
      return { conditionText, consequent };
    }
  }
  return { conditionText: body.trim() };
}

/**
 * Split a condition expression into clauses joined by `And` / `Or`.
 * Each clause supports the standard comparison operators. Predicate
 * clauses without an explicit operator (e.g. `X is empty`) survive as
 * a single-left-side clause with op `=` and empty right side, so the
 * renderer can show them as a lone variable chip.
 */
/**
 * Split a condition body on top-level `and` / `or` keywords, ignoring any
 * that appear inside parens or quoted strings. Returns an alternating list
 * `[clause, joiner, clause, joiner, ...]` matching `String.split` shape.
 */
function splitTopLevelLogical(text: string): string[] {
  const out: string[] = [];
  let buf = '';
  let depth = 0;
  let inStr = false;
  let i = 0;
  const lower = text.toLowerCase();
  while (i < text.length) {
    const ch = text[i];
    if (inStr) {
      buf += ch;
      // Preserve `\"` escapes: keep the escaped char as literal content.
      if (ch === '\\' && i + 1 < text.length) {
        buf += text[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') {
        inStr = false;
      }
      i++;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      buf += ch;
      i++;
      continue;
    }
    if (ch === '(') {
      depth++;
      buf += ch;
      i++;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      buf += ch;
      i++;
      continue;
    }
    if (depth === 0 && /\s/.test(ch)) {
      // Look ahead for `and` / `or` surrounded by whitespace.
      const rest = lower.slice(i);
      const m = rest.match(/^\s+(and|or)\s+/);
      if (m) {
        out.push(buf.trim());
        out.push(m[1]);
        buf = '';
        i += m[0].length;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  out.push(buf.trim());
  return out;
}

/**
 * True when the entire string is wrapped in a single matching pair of parens —
 * i.e. the opening `(` closes only at the very last character. Distinguishes
 * `(A and B)` (wrapped) from `(A) and (B)` (not wrapped).
 */
function isFullyWrapped(s: string): boolean {
  if (!s.startsWith('(') || !s.endsWith(')')) {
    return false;
  }
  let depth = 0;
  let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (ch === '\\' && i + 1 < s.length) {
        i++;
        continue;
      }
      if (ch === '"') {
        inStr = false;
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth === 0 && i !== s.length - 1) {
        return false;
      }
    }
  }
  return depth === 0;
}

function parseConditionExpr(text: string): Clause[] {
  // Strip a single set of outer parens so `(A or B) and C` still tokenizes.
  // After building the flat clause list we re-group `and`-runs so the
  // renderer shows standard `and`-before-`or` precedence.
  let body = text.trim();
  if (isFullyWrapped(body)) {
    body = body.slice(1, -1).trim();
  }
  // Guard against pathological input — anything longer than the cap is
  // treated as a single bare-left clause so the regex matchers below run on
  // bounded input.
  if (body.length > MAX_CLAUSE_LENGTH) {
    return [{ left: body.slice(0, MAX_CLAUSE_LENGTH), op: '=', right: '', rightIsString: false }];
  }
  const parts = splitTopLevelLogical(body);
  const clauses: Clause[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    let clauseText = parts[i].trim();
    const joinerRaw = i > 0 ? parts[i - 1].toLowerCase() : undefined;
    const joiner = joinerRaw === 'and' || joinerRaw === 'or' ? joinerRaw : undefined;

    // Unary `not <expr>` prefix on the clause.
    let negate = false;
    const notMatch = clauseText.match(/^not\s+(.+)$/i);
    if (notMatch) {
      negate = true;
      clauseText = notMatch[1].trim();
    }

    // Parenthesized sub-expression — recurse so `(A or B) and C` keeps the
    // inner OR as a nested clause list.
    if (isFullyWrapped(clauseText)) {
      const inner = parseConditionExpr(clauseText.slice(1, -1));
      if (inner.length > 1) {
        clauses.push({
          joiner,
          ...(negate ? { negate: true } : {}),
          left: '',
          op: '=',
          right: '',
          rightIsString: false,
          group: inner,
        });
        continue;
      }
      // Single inner clause — flatten back to plain text so downstream
      // matching still works.
      clauseText = clauseText.slice(1, -1).trim();
    }

    // `is not` / `is` identity checks (Python-style). Match before `==`/`!=`
    // since the keyword form is otherwise ambiguous with bare idents.
    const isMatch = clauseText.match(/^(.+?)\s+(is\s+not|is)\s+(.+)$/i);
    if (isMatch) {
      const op = /^is\s+not$/i.test(isMatch[2]) ? 'is not' : 'is';
      const right = isMatch[3].trim();
      const rightIsString = /^"(?:[^"\\]|\\.)*"$/.test(right);
      clauses.push({
        joiner,
        ...(negate ? { negate: true } : {}),
        left: isMatch[1].trim(),
        op,
        right: rightIsString ? right.slice(1, -1) : right,
        rightIsString,
      });
      continue;
    }

    const cmpMatch = clauseText.match(/^(.+?)\s*(==|!=|>=|<=|>|<|=)\s*(.+)$/);
    if (cmpMatch) {
      const right = cmpMatch[3].trim();
      const isString = /^"(?:[^"\\]|\\.)*"$/.test(right);
      clauses.push({
        joiner,
        ...(negate ? { negate: true } : {}),
        left: cmpMatch[1].trim(),
        op: cmpMatch[2] as Op,
        right: isString ? right.slice(1, -1) : right,
        rightIsString: isString,
      });
    } else {
      clauses.push({
        joiner,
        ...(negate ? { negate: true } : {}),
        left: clauseText,
        op: '=',
        right: '',
        rightIsString: false,
      });
    }
  }
  return regroupByPrecedence(clauses);
}

/**
 * Re-bind a flat clause list so `and` has higher precedence than `or`.
 * `A or B and C` → `A or (B and C)` (the `and`-run becomes a `group`).
 * No-op when the list mixes only one joiner kind.
 */
function regroupByPrecedence(clauses: Clause[]): Clause[] {
  if (clauses.length < 2) {
    return clauses;
  }
  const joiners = clauses.slice(1).map((c) => c.joiner);
  const hasAnd = joiners.includes('and');
  const hasOr = joiners.includes('or');
  if (!hasAnd || !hasOr) {
    return clauses;
  }
  const out: Clause[] = [];
  let i = 0;
  while (i < clauses.length) {
    // Greedily collect an `and`-run starting at i.
    let j = i + 1;
    while (j < clauses.length && clauses[j].joiner === 'and') {
      j++;
    }
    const run = clauses.slice(i, j);
    if (run.length === 1) {
      out.push(run[0]);
    } else {
      // Re-anchor the run as a `group`; first clause's joiner inside the
      // group is undefined, the group itself inherits the run-head joiner.
      const inner: Clause[] = run.map((c, idx) => (idx === 0 ? { ...c, joiner: undefined } : c));
      out.push({
        joiner: run[0].joiner,
        left: '',
        op: '=',
        right: '',
        rightIsString: false,
        group: inner,
      });
    }
    i = j;
  }
  return out;
}

/** Single-pass inline tokenizer for the body of a block. */
export function parseInline(text: string): Inline[] {
  // Strip agentscript merge-field wrappers `{! ... }` — the surrounding
  // braces add visual noise around what is otherwise a normal reference
  // chip. The inner content keeps tokenizing as usual.
  text = text.replace(/\{!\s*([\s\S]*?)\s*\}/g, '$1');
  const out: Inline[] = [];
  // Anchors:
  //   \*\*[^*\n]+\*\*                       bold
  //   @<namespace>.X                        namespaced reference (rendered via RefChip).
  //                                         Recognized namespaces (per the rules doc §9 / §10):
  //                                           - variables / actions / action / subagent
  //                                           - system_variables (e.g. user_input)
  //                                           - utils (escalate, setVariables, end_session, ...)
  //                                           - outputs (named output of the enclosing run)
  //                                           - MessagingSession / MessagingEndUser / VoiceCall
  //                                             (linked-variable sources)
  //   → or ->                               arrow
  //   snake_case ident                      identifier with at least one underscore
  const re =
    /(\*\*[^*\n]+\*\*)|(@(?:system_variables|variables|actions|action|subagent|utils|outputs|MessagingSession|MessagingEndUser|VoiceCall)\.[\w.]+)|(→|->)|(\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      out.push({ kind: 'text', text: text.slice(last, m.index) });
    }
    if (m[1]) {
      // Recurse so refs/idents nested inside `**...**` still tokenize.
      out.push({ kind: 'bold', children: parseInline(m[1].slice(2, -2)) });
    } else if (m[2]) {
      out.push({ kind: 'varRef', path: m[2] });
    } else if (m[3]) {
      out.push({ kind: 'arrow' });
    } else if (m[4]) {
      out.push({ kind: 'ident', name: m[4] });
    }
    last = re.lastIndex;
  }
  if (last < text.length) {
    out.push({ kind: 'text', text: text.slice(last) });
  }
  return out;
}

/** Display glyph for an operator — `<=` becomes `≤`, etc. */
export function opGlyph(op: Op): string {
  switch (op) {
    case '==':
      return '==';
    case '!=':
      return '!=';
    case '>=':
      return '>=';
    case '<=':
      return '<=';
    case 'is':
      return 'is';
    case 'is not':
      return 'is not';
    default:
      return op;
  }
}
