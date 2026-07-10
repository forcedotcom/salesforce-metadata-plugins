/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type React from 'react';
import {
  ApexIcon,
  FlowIcon,
  PromptIcon,
  McpToolIcon,
  KnowledgeIcon,
  FilterCriteriaRuleIcon,
  StepsIcon,
  StandardActionIcon,
  EscalateActionIcon,
  EndSessionIcon,
  ProductTransferIcon,
  AstroIcon,
  LightningComponentIcon,
  TransitionIcon,
  OutcomeIcon,
  ActionsListComponentIcon,
  AiAcceleratorCardIcon,
  MulesoftIcon,
  IdVarIcon,
  IdVarIconDark,
  TextVarIcon,
  TextVarIconDark,
  NumberVarIcon,
  NumberVarIconDark,
  BooleanVarIcon,
  BooleanVarIconDark,
  DateVarIcon,
  DateVarIconDark,
  TimestampVarIcon,
  TimestampVarIconDark,
  ObjectVarIcon,
  ObjectVarIconDark,
  ArrayVarIcon,
  ArrayVarIconDark,
  CurrencyVarIcon,
  CurrencyVarIconDark,
  KnowledgeVarIcon,
  KnowledgeVarIconDark,
  SystemVarIcon,
  SystemVarIconDark,
  iconForActionKind,
  iconForVariableKind,
} from '../icons';

describe('iconForActionKind', () => {
  it.each<[string, React.FC<{ size?: number; className?: string }>]>([
    ['apex', ApexIcon],
    ['flow', FlowIcon],
    ['prompt', PromptIcon],
    ['mcp', McpToolIcon],
    ['knowledge', KnowledgeIcon],
    ['retriever', FilterCriteriaRuleIcon],
    ['mulesoft', MulesoftIcon],
    ['quickaction', AiAcceleratorCardIcon],
    ['runexpressionset', ActionsListComponentIcon],
    ['placeholder', StepsIcon],
    ['external', OutcomeIcon],
    ['transition', TransitionIcon],
    ['setvar', IdVarIcon],
    ['slack', StandardActionIcon],
    ['standard-invocable', StandardActionIcon],
    ['escalate', EscalateActionIcon],
    ['end-session', EndSessionIcon],
    ['subagent', ProductTransferIcon],
    ['subagent-util', ProductTransferIcon],
    ['connected-subagent', AstroIcon],
  ])('maps "%s" → expected icon', (kind, expected) => {
    expect(iconForActionKind(kind)).toBe(expected);
  });

  it('falls back to LightningComponentIcon for unknown kinds', () => {
    expect(iconForActionKind('definitely-not-a-kind')).toBe(LightningComponentIcon);
    expect(iconForActionKind('')).toBe(LightningComponentIcon);
  });
});

describe('iconForVariableKind', () => {
  // Light variants (default).
  it.each<[string, React.FC<{ size?: number; className?: string }>]>([
    ['string', TextVarIcon],
    ['number', NumberVarIcon],
    ['boolean', BooleanVarIcon],
    ['date', DateVarIcon],
    ['timestamp', TimestampVarIcon],
    ['id', IdVarIcon],
    ['object', ObjectVarIcon],
    ['array', ArrayVarIcon],
    ['currency', CurrencyVarIcon],
    ['knowledge', KnowledgeVarIcon],
    ['system', SystemVarIcon],
  ])('maps "%s" → its light variant', (kind, expected) => {
    expect(iconForVariableKind(kind)).toBe(expected);
    expect(iconForVariableKind(kind, { dark: false })).toBe(expected);
  });

  // Dark variants.
  it.each<[string, React.FC<{ size?: number; className?: string }>]>([
    ['string', TextVarIconDark],
    ['number', NumberVarIconDark],
    ['boolean', BooleanVarIconDark],
    ['date', DateVarIconDark],
    ['timestamp', TimestampVarIconDark],
    ['id', IdVarIconDark],
    ['object', ObjectVarIconDark],
    ['array', ArrayVarIconDark],
    ['currency', CurrencyVarIconDark],
    ['knowledge', KnowledgeVarIconDark],
    ['system', SystemVarIconDark],
  ])('maps "%s" → its dark variant when dark:true', (kind, expected) => {
    expect(iconForVariableKind(kind, { dark: true })).toBe(expected);
  });

  it('falls back to the text-variable icon for unknown / generic kinds', () => {
    expect(iconForVariableKind('unknown')).toBe(TextVarIcon);
    expect(iconForVariableKind('generic')).toBe(TextVarIcon);
    expect(iconForVariableKind('')).toBe(TextVarIcon);
    expect(iconForVariableKind('unknown', { dark: true })).toBe(TextVarIconDark);
  });
});
