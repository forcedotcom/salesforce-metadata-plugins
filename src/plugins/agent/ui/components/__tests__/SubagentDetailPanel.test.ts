/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { SubagentNodeData, ActionDetail } from '../../../extract/ast-to-graph.js';
import {
  parseReasoning,
  collectActionRefs,
  hasStructure,
} from '../../../extract/reasoningParser.js';

/**
 * Integration test for SubagentDetailPanel data processing pipeline.
 * Tests that a realistic subagent fixture (with actions + reasoning) produces
 * the expected parsed reasoning blocks and action references.
 */

describe('SubagentDetailPanel integration', () => {
  it('parses a subagent with actions and structured reasoning containing if-blocks and variable references', () => {
    // Build a realistic fixture with:
    // - 3 actions (one with params, two without)
    // - reasoning with an if-block containing a variable reference and a set statement
    const fixture: SubagentNodeData = {
      nodeType: 'subagent',
      name: 'order_handler',
      label: 'Order Handler',
      description: 'Processes customer orders',
      actions: [
        {
          name: 'validate_order',
          label: 'Validate Order',
          target: 'apex://OrderValidator',
          inputs: [
            { name: 'order_id', type: 'String', required: true },
            { name: 'check_inventory', type: 'Boolean', required: false },
          ],
          outputs: [{ name: 'is_valid', type: 'Boolean', required: true }],
        },
        {
          name: 'send_confirmation',
          label: 'Send Confirmation',
          target: 'flow://SendEmail',
          inputs: [],
          outputs: [],
        },
        {
          name: 'update_status',
          label: 'Update Status',
          target: 'apex://StatusUpdater',
          inputs: [],
          outputs: [],
        },
      ] as ActionDetail[],
      reasoning: {
        instructions: `If @variables.order_total >= 100
  run validate_order
    with order_id = @variables.order_id
    set @variables.validation_result = @outputs.is_valid

set @variables.status = "processed"`,
        actions: {},
        variables: {
          order_total: { type: 'Number', value: undefined },
          order_id: { type: 'String', value: undefined },
          validation_result: { type: 'Boolean', value: undefined },
          status: { type: 'String', value: undefined },
        },
      },
    };

    // Parse the reasoning instructions into structured blocks
    const reasoningBlocks = parseReasoning(fixture.reasoning.instructions);

    // Verify we got structural blocks (not just prose)
    expect(hasStructure(reasoningBlocks)).toBe(true);

    // Should have 2 top-level blocks: an if-block and a set-block
    expect(reasoningBlocks).toHaveLength(2);

    // First block should be an if-block with the variable comparison
    const ifBlock = reasoningBlocks[0];
    expect(ifBlock.kind).toBe('if');
    if (ifBlock.kind === 'if') {
      expect(ifBlock.clauses).toHaveLength(1);
      expect(ifBlock.clauses[0].left).toBe('@variables.order_total');
      expect(ifBlock.clauses[0].op).toBe('>=');
      expect(ifBlock.clauses[0].right).toBe('100');
      expect(ifBlock.clauses[0].rightIsString).toBe(false);

      // The if-block body should contain a run-block
      expect(ifBlock.body).toHaveLength(1);
      const runBlock = ifBlock.body[0];
      expect(runBlock.kind).toBe('run');
      if (runBlock.kind === 'run') {
        expect(runBlock.action).toBe('validate_order');
        expect(runBlock.clauses).toHaveLength(2);
        expect(runBlock.clauses[0].kind).toBe('with');
        expect(runBlock.clauses[0].target).toBe('order_id');
        expect(runBlock.clauses[0].value).toBe('@variables.order_id');
        expect(runBlock.clauses[1].kind).toBe('set');
        expect(runBlock.clauses[1].target).toBe('@variables.validation_result');
        expect(runBlock.clauses[1].value).toBe('@outputs.is_valid');
      }
    }

    // Second block should be a set-block
    const setBlock = reasoningBlocks[1];
    expect(setBlock.kind).toBe('set');
    if (setBlock.kind === 'set') {
      expect(setBlock.target).toBe('@variables.status');
      expect(setBlock.value).toBe('processed');
      expect(setBlock.valueIsString).toBe(true);
    }

    // Collect action references from reasoning (should find validate_order)
    const actionNames = new Set(fixture.actions.map((a) => a.name));
    const actionRefs = collectActionRefs(reasoningBlocks, actionNames);
    expect(actionRefs).toContain('validate_order');
    expect(actionRefs).not.toContain('send_confirmation'); // not referenced in reasoning
  });

  it('handles a subagent with no reasoning gracefully', () => {
    const fixture: SubagentNodeData = {
      nodeType: 'subagent',
      name: 'simple',
      label: 'Simple',
      description: 'A simple subagent',
      actions: [
        {
          name: 'do_something',
          label: 'Do Something',
          target: 'apex://Foo',
          inputs: [],
          outputs: [],
        },
      ] as ActionDetail[],
      reasoning: undefined,
    };

    const reasoningBlocks = parseReasoning('');
    expect(reasoningBlocks).toHaveLength(0);
    expect(hasStructure(reasoningBlocks)).toBe(false);

    const actionNames = new Set(fixture.actions.map((a) => a.name));
    const actionRefs = collectActionRefs(reasoningBlocks, actionNames);
    expect(actionRefs).toHaveLength(0);
  });

  it('handles reasoning with only prose (no structural blocks)', () => {
    const fixture: SubagentNodeData = {
      nodeType: 'subagent',
      name: 'prose_only',
      label: 'Prose Only',
      description: 'Has only narrative instructions',
      actions: [],
      reasoning: {
        instructions: 'This is a plain text instruction.\nIt has no structural elements.',
        actions: {},
        variables: {},
      },
    };

    const reasoningBlocks = parseReasoning(fixture.reasoning.instructions);
    expect(reasoningBlocks.length).toBeGreaterThan(0);
    // All blocks should be prose
    expect(reasoningBlocks.every((b) => b.kind === 'prose')).toBe(true);
    expect(hasStructure(reasoningBlocks)).toBe(false);
  });

  it('parses multi-segment variable paths correctly', () => {
    const fixture: SubagentNodeData = {
      nodeType: 'subagent',
      name: 'nested_vars',
      label: 'Nested Variables',
      description: 'Uses nested variable paths',
      actions: [],
      reasoning: {
        instructions:
          'If @variables.customer.account.status == "active"\n  set @variables.flag = "ok"',
        actions: {},
        variables: {
          customer: { type: 'Object', value: undefined },
          flag: { type: 'String', value: undefined },
        },
      },
    };

    const reasoningBlocks = parseReasoning(fixture.reasoning.instructions);
    expect(reasoningBlocks).toHaveLength(1);
    const ifBlock = reasoningBlocks[0];
    expect(ifBlock.kind).toBe('if');
    if (ifBlock.kind === 'if') {
      expect(ifBlock.clauses[0].left).toBe('@variables.customer.account.status');
      expect(ifBlock.clauses[0].right).toBe('active');
    }
  });
});
