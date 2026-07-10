/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  collectActionRefs,
  hasStructure,
  opGlyph,
  parseInline,
  parseReasoning,
  type IfBlock,
  type ReasoningBlock,
} from '../reasoningParser';

function only<K extends ReasoningBlock['kind']>(
  blocks: ReasoningBlock[],
  kind: K
): Array<Extract<ReasoningBlock, { kind: K }>> {
  return blocks.filter((b): b is Extract<ReasoningBlock, { kind: K }> => b.kind === kind);
}

describe('parseReasoning - If blocks', () => {
  it('captures an If with a single comparison clause and indented body', () => {
    const src = [
      'If @variables.order_total > @variables.maximum_allowed',
      '  do something special',
    ].join('\n');
    const blocks = parseReasoning(src);
    expect(blocks).toHaveLength(1);
    const ifBlock = blocks[0] as IfBlock;
    expect(ifBlock.kind).toBe('if');
    expect(ifBlock.clauses).toEqual([
      {
        joiner: undefined,
        left: '@variables.order_total',
        op: '>',
        right: '@variables.maximum_allowed',
        rightIsString: false,
      },
    ]);
    expect(ifBlock.body).toHaveLength(1);
    expect(ifBlock.body[0].kind).toBe('prose');
  });

  it('captures multi-clause conditions joined by And / Or with quoted strings', () => {
    const src = 'If @variables.a <= @variables.b And @variables.status != "COMPLETED"';
    const ifBlock = parseReasoning(src)[0] as IfBlock;
    expect(ifBlock.clauses).toHaveLength(2);
    expect(ifBlock.clauses[0]).toMatchObject({
      joiner: undefined,
      left: '@variables.a',
      op: '<=',
      right: '@variables.b',
      rightIsString: false,
    });
    expect(ifBlock.clauses[1]).toMatchObject({
      joiner: 'and',
      left: '@variables.status',
      op: '!=',
      right: 'COMPLETED',
      rightIsString: true,
    });
  });

  it('captures the inline consequent when If uses → on a single line', () => {
    const src = 'If @variables.product_list is empty → ask the user to provide product_name';
    const ifBlock = parseReasoning(src)[0] as IfBlock;
    expect(ifBlock.consequent).toBeDefined();
    const consequent = ifBlock.consequent!;
    // The consequent surfaces the identifier `product_name` as an ident chip
    // and the surrounding words as plain text — never as another `if`/clause
    // body.
    expect(consequent.find((p) => p.kind === 'ident')).toMatchObject({
      kind: 'ident',
      name: 'product_name',
    });
    expect(consequent.some((p) => p.kind === 'text')).toBe(true);
  });

  it('produces sibling If branches at the top level (no nesting)', () => {
    const src = ['If @variables.a == 1', '  do x', 'If @variables.b == 2', '  do y'].join('\n');
    const ifs = only(parseReasoning(src), 'if');
    expect(ifs).toHaveLength(2);
  });

  it('recognizes `is` / `is not` identity checks', () => {
    const a = (parseReasoning('If @variables.value is None')[0] as IfBlock).clauses[0];
    expect(a).toMatchObject({ left: '@variables.value', op: 'is', right: 'None' });
    const b = (parseReasoning('If @variables.data is not None')[0] as IfBlock).clauses[0];
    expect(b).toMatchObject({ left: '@variables.data', op: 'is not', right: 'None' });
  });

  it('does not split on an arrow that appears inside a quoted string', () => {
    // The `→` lives inside the "a → b" string literal, so the whole line is
    // one condition with no inline consequent.
    const src = 'If @variables.status == "a → b"';
    const ifBlock = parseReasoning(src)[0] as IfBlock;
    expect(ifBlock.consequent).toBeUndefined();
    expect(ifBlock.clauses[0]).toMatchObject({
      left: '@variables.status',
      op: '==',
      right: 'a → b',
    });
  });

  it('captures the inline consequent even when no space surrounds the arrow', () => {
    const ifBlock = parseReasoning('If @variables.x is empty→ask')[0] as IfBlock;
    expect(ifBlock.consequent).toBeDefined();
    // The consequent text after the arrow ("ask") is captured as plain text;
    // no further structural parsing happens on inline consequents.
    expect(ifBlock.consequent!.some((p) => p.kind === 'text' && /ask/.test(p.text))).toBe(true);
  });

  it('keeps a quoted RHS literal when the arrow follows it (== operator)', () => {
    // Regression: masking blanks `"done"` to spaces; a leading `\s*` in the
    // arrow regex used to swallow that run and chop the RHS off the condition.
    const ifBlock = parseReasoning('If @variables.status == "done" → transition')[0] as IfBlock;
    expect(ifBlock.clauses[0]).toMatchObject({
      left: '@variables.status',
      op: '==',
      right: 'done',
      rightIsString: true,
    });
    expect(ifBlock.consequent).toBeDefined();
    expect(ifBlock.consequent!.some((p) => p.kind === 'text' && /transition/.test(p.text))).toBe(
      true
    );
  });

  it('keeps a quoted RHS literal when the arrow follows it (is operator)', () => {
    const ifBlock = parseReasoning('If @variables.name is "Bob" → greet')[0] as IfBlock;
    expect(ifBlock.clauses[0]).toMatchObject({
      left: '@variables.name',
      op: 'is',
      right: 'Bob',
      rightIsString: true,
    });
    expect(ifBlock.consequent).toBeDefined();
    expect(ifBlock.consequent!.some((p) => p.kind === 'text' && /greet/.test(p.text))).toBe(true);
  });

  it('keeps the trailing RHS of a multi-clause condition ending in a quoted string', () => {
    const ifBlock = parseReasoning(
      'If @variables.a == "x" or @variables.b == "y" → go'
    )[0] as IfBlock;
    expect(ifBlock.clauses).toHaveLength(2);
    expect(ifBlock.clauses[1]).toMatchObject({
      joiner: 'or',
      left: '@variables.b',
      op: '==',
      right: 'y',
      rightIsString: true,
    });
    expect(ifBlock.consequent).toBeDefined();
    expect(ifBlock.consequent!.some((p) => p.kind === 'text' && /go/.test(p.text))).toBe(true);
  });

  it('groups `and` runs above `or` to honor standard precedence', () => {
    // `A or B and C` should bind as `A or (B and C)`.
    const ifBlock = parseReasoning(
      'If @variables.a == 1 or @variables.b == 2 and @variables.c == 3'
    )[0] as IfBlock;
    expect(ifBlock.clauses).toHaveLength(2);
    expect(ifBlock.clauses[0]).toMatchObject({ left: '@variables.a' });
    expect(ifBlock.clauses[1].joiner).toBe('or');
    expect(ifBlock.clauses[1].group).toBeDefined();
    expect(ifBlock.clauses[1].group).toHaveLength(2);
    expect(ifBlock.clauses[1].group![0]).toMatchObject({ left: '@variables.b', joiner: undefined });
    expect(ifBlock.clauses[1].group![1]).toMatchObject({ left: '@variables.c', joiner: 'and' });
  });

  it('does not split on `and` / `or` inside escaped string literals', () => {
    const ifBlock = parseReasoning('If @variables.note == "a \\"and\\" b"')[0] as IfBlock;
    expect(ifBlock.clauses).toHaveLength(1);
    expect(ifBlock.clauses[0].rightIsString).toBe(true);
  });

  it('captures unary `not` as a clause-level negate flag', () => {
    const c = (parseReasoning('If not @variables.flag')[0] as IfBlock).clauses[0];
    expect(c).toMatchObject({ negate: true, left: '@variables.flag' });
  });

  it('strips a single set of outer parens around the condition', () => {
    const ifBlock = parseReasoning(
      'If (@variables.x or @variables.y) and @variables.z'
    )[0] as IfBlock;
    expect(ifBlock.clauses).toHaveLength(2);
  });

  it('keeps nested parenthesized sub-expressions as a clause `group`', () => {
    const src =
      'If (@variables.Lista_CodiciCUP == "" or @variables.Lista_CUP_KO != "") and @variables.Lista_CUP_KO != "":';
    const ifBlock = parseReasoning(src)[0] as IfBlock;
    expect(ifBlock.clauses).toHaveLength(2);
    expect(ifBlock.clauses[0].group).toBeDefined();
    expect(ifBlock.clauses[0].group).toHaveLength(2);
    expect(ifBlock.clauses[0].group![0]).toMatchObject({
      left: '@variables.Lista_CodiciCUP',
      op: '==',
      rightIsString: true,
    });
    expect(ifBlock.clauses[0].group![1]).toMatchObject({
      joiner: 'or',
      left: '@variables.Lista_CUP_KO',
      op: '!=',
    });
    expect(ifBlock.clauses[1]).toMatchObject({
      joiner: 'and',
      left: '@variables.Lista_CUP_KO',
      op: '!=',
      rightIsString: true,
    });
  });

  it('demotes a nested `If` inside an If body to prose (flat visual hierarchy)', () => {
    const src = ['If @variables.a == 1', '  If @variables.b == 2', '    do y'].join('\n');
    const blocks = parseReasoning(src);
    expect(blocks).toHaveLength(1);
    const outer = blocks[0] as IfBlock;
    // The nested `if` line renders as prose; the following indented line is
    // parsed at its own indent as a sibling prose entry.
    expect(outer.body.every((b) => b.kind !== 'if')).toBe(true);
    // The demoted nested `If` line surfaces as a prose block whose inline
    // tokens include the `@variables.b` ref.
    const proseInlines = outer.body
      .filter((b) => b.kind === 'prose')
      .flatMap(
        (b) => (b as { inline: Array<{ kind: string; path?: string; text?: string }> }).inline
      );
    const hasNestedIfPath = proseInlines.some(
      (p) => p.kind === 'varRef' && p.path === '@variables.b'
    );
    const hasIfLeader = proseInlines.some(
      (p) => p.kind === 'text' && typeof p.text === 'string' && /^If\b/.test(p.text)
    );
    expect(hasNestedIfPath).toBe(true);
    expect(hasIfLeader).toBe(true);
  });

  it('demotes a narrative `If ...` (no operator, no variables) to a prose block', () => {
    const blocks = parseReasoning('If you must, apologize');
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('prose');
  });

  it('demotes an `If` whose condition has no `@`-ref to prose (snake_case alone is not enough)', () => {
    // `order_total` and `maximum_allowed` look identifier-like but do not
    // carry the `@variables.` prefix that marks a real script variable.
    // Without one the line is narrative prose, not a structural branch.
    const blocks = parseReasoning('If order_total > maximum_allowed');
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('prose');
  });

  it('demotes an `If` whose only `@`-refs are non-variable namespaces (actions / outputs) to prose', () => {
    // Only `@variables.X` (or `@system_variables.X`) earn an If card.
    // `@actions.X` / `@outputs.X` references look structural but the line
    // is still narrative — the script is talking about an action, not
    // gating on a real variable.
    expect(parseReasoning('If @actions.foo returns success')[0].kind).toBe('prose');
    expect(parseReasoning('If @outputs.amount is not None')[0].kind).toBe('prose');
  });

  it('demotes an `If ... if ...` line to prose even when the condition has variables', () => {
    // The inner `if` word gives away that the leading `If` is part of an
    // English sentence ("If we should check if the order is valid"), not a
    // real branch keyword.
    const blocks = parseReasoning('If we should check if @variables.order is valid');
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('prose');
  });

  it('keeps an `If` whose only inner "if" sits inside a string literal as a real branch', () => {
    const blocks = parseReasoning('If @variables.status == "completed if reviewed"');
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('if');
  });

  it('attaches an `else:` body to the preceding If', () => {
    const src = ['If @variables.a == 1', '  do x', 'else:', '  do y'].join('\n');
    const ifBlock = parseReasoning(src)[0] as IfBlock;
    expect(ifBlock.elseBody).toHaveLength(1);
    const elseLine = ifBlock.elseBody![0];
    expect(elseLine.kind).toBe('prose');
    // The else body picked up the indented line `do y` — make sure it kept
    // the actual content, not the consequent of the If above.
    if (elseLine.kind === 'prose') {
      const text = elseLine.inline.map((p) => (p.kind === 'text' ? p.text : '')).join('');
      expect(text).toMatch(/do y/);
    }
  });

  it('flattens single-clause parens back to a bare clause', () => {
    const ifBlock = parseReasoning('If (@variables.x == "y")')[0] as IfBlock;
    expect(ifBlock.clauses).toHaveLength(1);
    expect(ifBlock.clauses[0].group).toBeUndefined();
    expect(ifBlock.clauses[0]).toMatchObject({
      left: '@variables.x',
      op: '==',
      right: 'y',
      rightIsString: true,
    });
  });
});

describe('parseReasoning - top-level statements', () => {
  it('captures a top-level `set` with a quoted-string value', () => {
    const blocks = parseReasoning('set @variables.status = "done"');
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({
      kind: 'set',
      target: '@variables.status',
      value: 'done',
      valueIsString: true,
    });
  });

  it('captures a top-level `set` with an unquoted expression', () => {
    const blocks = parseReasoning('set @variables.total = @outputs.amount');
    expect(blocks[0]).toMatchObject({
      kind: 'set',
      value: '@outputs.amount',
      valueIsString: false,
    });
  });

  it('captures `to`, `transition`, and `transition to` forms', () => {
    expect(parseReasoning('to @subagent.next')[0]).toMatchObject({
      kind: 'transition',
      target: '@subagent.next',
    });
    expect(parseReasoning('transition @subagent.next')[0]).toMatchObject({
      kind: 'transition',
    });
    expect(parseReasoning('transition to @subagent.next')[0]).toMatchObject({
      kind: 'transition',
    });
  });

  it('captures `run` with `with`, `set`, and `to` clauses', () => {
    const src = [
      'run @actions.do_thing',
      '  with input = "value"',
      '  set @variables.out = @outputs.result',
      '  to @subagent.next',
    ].join('\n');
    const blocks = parseReasoning(src);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('run');
    if (blocks[0].kind !== 'run') {
      return;
    }
    expect(blocks[0].action).toBe('@actions.do_thing');
    expect(blocks[0].clauses).toEqual([
      { kind: 'with', target: 'input', value: 'value', valueIsString: true },
      {
        kind: 'set',
        target: '@variables.out',
        value: '@outputs.result',
        valueIsString: false,
      },
      { kind: 'to', target: '@subagent.next' },
    ]);
  });

  it('stops a `run` body at a non-clause line', () => {
    const src = ['run @actions.do_thing', '  with a = 1', 'something else'].join('\n');
    const blocks = parseReasoning(src);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].kind).toBe('run');
    expect(blocks[1].kind).toBe('prose');
  });

  it('demotes a clause-less `run` to prose (no inputs, no outputs)', () => {
    const blocks = parseReasoning('run @actions.do_thing');
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('prose');
  });

  it('demotes a `to`-only `run` to prose and emits the indented `to` as its own prose line', () => {
    // Without `with` or `set`, the run carries no I/O. The indented `to @x`
    // is consumed alongside the header so it does not re-parse as a
    // standalone transition at the outer scope.
    const src = ['run @actions.do_thing', '  to @subagent.next'].join('\n');
    const blocks = parseReasoning(src);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].kind).toBe('prose');
    expect(blocks[1].kind).toBe('prose');
  });

  it('keeps a `run` with only a `set` clause as structural (set counts as output)', () => {
    const src = ['run @actions.do_thing', '  set @variables.out = @outputs.result'].join('\n');
    const blocks = parseReasoning(src);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('run');
  });

  it('keeps a `run` with only a `with` clause as structural (with counts as input)', () => {
    const src = ['run @actions.do_thing', '  with input = "x"'].join('\n');
    const blocks = parseReasoning(src);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('run');
  });
});

describe('parseInline - merge fields', () => {
  it('strips `{!...}` agentscript merge-field wrappers', () => {
    const inline = parseInline('Use {!@variables.product_list} now');
    const varRef = inline.find((p) => p.kind === 'varRef');
    expect(varRef).toMatchObject({ kind: 'varRef', path: '@variables.product_list' });
  });

  it('strips `{!...}` around action and subagent merge fields', () => {
    const action = parseInline('Invoke {!@actions.SaveOrder} now');
    expect(action.find((p) => p.kind === 'varRef')).toMatchObject({
      kind: 'varRef',
      path: '@actions.SaveOrder',
    });

    const subagent = parseInline('Route via {!@subagent.topic_orchestrator}');
    expect(subagent.find((p) => p.kind === 'varRef')).toMatchObject({
      kind: 'varRef',
      path: '@subagent.topic_orchestrator',
    });
  });
});

describe('parseInline - reference namespaces (§9 / §10)', () => {
  it('captures @utils.<name> built-in utility references', () => {
    for (const name of ['escalate', 'setVariables', 'end_session']) {
      const inline = parseInline(`Call @utils.${name} now`);
      const ref = inline.find((p) => p.kind === 'varRef');
      expect(ref).toMatchObject({ kind: 'varRef', path: `@utils.${name}` });
    }
  });

  it('captures @outputs.<path> from a run clause expression', () => {
    const inline = parseInline('set @variables.x = @outputs.result_field');
    const refs = inline.filter((p) => p.kind === 'varRef');
    expect(refs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: '@variables.x' }),
        expect.objectContaining({ path: '@outputs.result_field' }),
      ])
    );
  });

  it('captures @MessagingSession / @MessagingEndUser / @VoiceCall linked-variable references', () => {
    const inline = parseInline(
      'Use @MessagingSession.EndUserLanguage and @MessagingEndUser.ContactId and @VoiceCall.Id'
    );
    const paths = inline
      .filter((p) => p.kind === 'varRef')
      .map((p) => (p as { path: string }).path);
    expect(paths).toEqual(
      expect.arrayContaining([
        '@MessagingSession.EndUserLanguage',
        '@MessagingEndUser.ContactId',
        '@VoiceCall.Id',
      ])
    );
  });
});

describe('parseReasoning - headers, lists, declarations', () => {
  it('treats single-`#` lines as comments and drops them, but keeps `##`+ headers', () => {
    const src = '## GOAL:\n# TITLE\nIf @variables.x == @variables.y';
    const blocks = parseReasoning(src);
    // Single `#` is a comment → dropped. `##`+ is a heading → kept.
    expect(only(blocks, 'header')).toHaveLength(1);
    expect(only(blocks, 'header')[0].level).toBe(2);
    expect(only(blocks, 'if')).toHaveLength(1);
  });

  it('recognizes bullet and numbered list items', () => {
    const src = '- alpha\n- beta\n1. first\n2) second';
    const blocks = parseReasoning(src);
    expect(only(blocks, 'bullet')).toHaveLength(2);
    expect(only(blocks, 'numbered')).toHaveLength(2);
  });

  it('recognizes a bold-label declaration pointing at a snake_case identifier', () => {
    const src = '**Allowed Total Order Amount Limit**: maximum_allowed_total_order_amount';
    const decls = only(parseReasoning(src), 'declaration');
    expect(decls).toHaveLength(1);
    expect(decls[0].value).toBe('maximum_allowed_total_order_amount');
    expect(decls[0].label[0].kind).toBe('bold');
  });
});

describe('parseInline', () => {
  it('splits prose into ident chips, bold runs, and arrows', () => {
    const inline = parseInline('Run extract_data → with **focus** on the_input');
    const kinds = inline.map((p) => p.kind);
    expect(kinds).toContain('ident');
    expect(kinds).toContain('arrow');
    expect(kinds).toContain('bold');
  });

  it('captures @variables.X references as a varRef', () => {
    const inline = parseInline('If @variables.product_list is empty');
    const varRef = inline.find((p) => p.kind === 'varRef');
    expect(varRef).toMatchObject({ kind: 'varRef', path: '@variables.product_list' });
  });
});

describe('collectActionRefs', () => {
  it('returns identifiers in source order that match the action set', () => {
    const blocks = parseReasoning(
      ['If extract_context_data == True', '  Run finalize_order'].join('\n')
    );
    const refs = collectActionRefs(blocks, new Set(['extract_context_data', 'finalize_order']));
    expect(refs).toEqual(['extract_context_data', 'finalize_order']);
  });

  it('ignores identifiers not in the action set', () => {
    const blocks = parseReasoning('Run not_an_action');
    expect(collectActionRefs(blocks, new Set(['real_action']))).toEqual([]);
  });

  it('walks nested clause `group` lists', () => {
    const blocks = parseReasoning('If (extract_data == "" or run_alpha != "") and run_beta != ""');
    const refs = collectActionRefs(blocks, new Set(['extract_data', 'run_alpha', 'run_beta']));
    expect(refs).toEqual(['extract_data', 'run_alpha', 'run_beta']);
  });

  it('walks run, set, transition, and declaration blocks', () => {
    // `stripAt` only strips the leading `@`, so namespaced paths surface with
    // their full namespace (e.g. `actions.alpha`). Plain identifiers like the
    // declaration value match the action set as-is.
    // Give the `run` a `with` clause so it stays structural — a clause-less
    // run is now demoted to prose since it has no inputs/outputs.
    const src = [
      'run @actions.alpha',
      '  with input = "x"',
      'set @variables.x = @variables.beta',
      'to @subagent.gamma',
      '**Bold label**: delta_value',
    ].join('\n');
    const blocks = parseReasoning(src);
    const refs = collectActionRefs(
      blocks,
      new Set(['actions.alpha', 'variables.x', 'variables.beta', 'subagent.gamma', 'delta_value'])
    );
    expect(refs).toEqual(
      expect.arrayContaining([
        'actions.alpha',
        'variables.x',
        'variables.beta',
        'subagent.gamma',
        'delta_value',
      ])
    );
  });

  it('walks consequent inline and else-body identifiers', () => {
    const src = ['If a == 1 → run_alpha', 'If b == 2', '  do x', 'else:', '  run_beta'].join('\n');
    const blocks = parseReasoning(src);
    const refs = collectActionRefs(blocks, new Set(['run_alpha', 'run_beta']));
    expect(refs).toEqual(expect.arrayContaining(['run_alpha', 'run_beta']));
  });
});

describe('hasStructure', () => {
  it('is true when at least one structural block is present', () => {
    expect(hasStructure(parseReasoning('If @variables.x == @variables.y'))).toBe(true);
    expect(hasStructure(parseReasoning('- bullet item'))).toBe(true);
    expect(hasStructure(parseReasoning('- bullet'))).toBe(true);
  });

  it('is false for pure prose', () => {
    expect(hasStructure(parseReasoning('just plain helpful prose'))).toBe(false);
  });
});

describe('parseReasoning - input bounds (DoS guards)', () => {
  it('caps recursive block depth — extreme nesting falls back to flat prose at the leaves', () => {
    // Build a deeply nested ladder of `If` blocks. Each line indents two more
    // spaces than the previous. We go well past the 64-level cap so the
    // parser MUST stop recursing without throwing.
    const lines: string[] = [];
    for (let d = 0; d < 80; d++) {
      lines.push(`${' '.repeat(d * 2)}If @variables.a == ${d}`);
    }
    lines.push(`${' '.repeat(80 * 2)}do something`);
    const src = lines.join('\n');
    // The parser must return a tree, not stack-overflow.
    const blocks = parseReasoning(src);
    expect(blocks).toHaveLength(1);
    // The outer If exists; somewhere down the chain, recursion stops and the
    // remaining indented lines render as prose siblings instead of nested Ifs.
    expect(blocks[0].kind).toBe('if');
    const flatten = (bs: ReasoningBlock[]): ReasoningBlock[] =>
      bs.flatMap((b) =>
        b.kind === 'if' ? [b, ...flatten(b.body), ...flatten(b.elseBody ?? [])] : [b]
      );
    const all = flatten(blocks);
    expect(all.some((b) => b.kind === 'prose')).toBe(true);
  });

  it('caps clause length — a pathologically long condition produces one bounded clause', () => {
    // The condition has to look variable-like (so the If survives the prose
    // demotion gate), but be long enough to trip the 4096-char cap. Repeat a
    // short snake_case identifier until we are well past the limit.
    const huge = '@variables.long_path '.repeat(500); // > 4096 chars
    const block = parseReasoning(`If ${huge.trim()}`)[0];
    expect(block.kind).toBe('if');
    if (block.kind !== 'if') {
      return;
    }
    expect(block.clauses).toHaveLength(1);
    // Cap is 4096 — the resulting clause text never exceeds it.
    expect(block.clauses[0].left.length).toBeLessThanOrEqual(4096);
  });

  it('does not split clauses on `and` / `or` inside escaped quotes', () => {
    // Double-escaped so the JS literal really contains `\"and\"` between
    // unescaped outer quotes — the parser sees `"a \"and\" b"`.
    const src = 'If @variables.note == "a \\"and\\" b" and @variables.flag == true';
    const ifBlock = parseReasoning(src)[0] as IfBlock;
    expect(ifBlock.clauses).toHaveLength(2);
    expect(ifBlock.clauses[0]).toMatchObject({
      left: '@variables.note',
      op: '==',
      rightIsString: true,
    });
    expect(ifBlock.clauses[1]).toMatchObject({
      joiner: 'and',
      left: '@variables.flag',
    });
  });
});

describe('opGlyph', () => {
  it('returns the operator literal for comparison ops', () => {
    expect(opGlyph('<=')).toBe('<=');
    expect(opGlyph('>=')).toBe('>=');
    expect(opGlyph('!=')).toBe('!=');
    expect(opGlyph('==')).toBe('==');
    expect(opGlyph('>')).toBe('>');
  });

  it('returns `is` / `is not` for identity ops', () => {
    expect(opGlyph('is')).toBe('is');
    expect(opGlyph('is not')).toBe('is not');
  });
});
