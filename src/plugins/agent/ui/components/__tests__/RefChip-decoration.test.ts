/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  humanize,
  variableTypeDecoration,
  actionTargetDecoration,
  typeKind,
} from '../chips/RefChip';

describe('humanize', () => {
  it('replaces underscores with spaces and trims', () => {
    expect(humanize('send_email_to_user')).toBe('send email to user');
    expect(humanize('  padded_name  ')).toBe('padded name');
  });

  it('returns empty string unchanged after trim', () => {
    expect(humanize('   ')).toBe('');
  });

  it('leaves names without underscores alone', () => {
    expect(humanize('plainName')).toBe('plainName');
  });
});

describe('variableTypeDecoration', () => {
  it('returns the unknown glyph for missing / non-string types', () => {
    expect(variableTypeDecoration(undefined)).toEqual({ glyph: 'Aa', kind: 'unknown' });
    expect(variableTypeDecoration('')).toEqual({ glyph: 'Aa', kind: 'unknown' });
  });

  it('classifies every list-like form as array', () => {
    expect(variableTypeDecoration('list').kind).toBe('array');
    expect(variableTypeDecoration('list[string]').kind).toBe('array');
    expect(variableTypeDecoration('list[boolean]').kind).toBe('array');
    expect(variableTypeDecoration('Array').kind).toBe('array');
  });

  it('classifies primitive types', () => {
    expect(variableTypeDecoration('String').kind).toBe('string');
    expect(variableTypeDecoration('Number').kind).toBe('number');
    expect(variableTypeDecoration('Integer').kind).toBe('number');
    expect(variableTypeDecoration('Float').kind).toBe('number');
    expect(variableTypeDecoration('Boolean').kind).toBe('boolean');
  });

  it('classifies temporal types — timestamp wins over date when both substrings match', () => {
    expect(variableTypeDecoration('DateTime').kind).toBe('timestamp');
    expect(variableTypeDecoration('Timestamp').kind).toBe('timestamp');
    // Bare `Date` falls through to the date bucket.
    expect(variableTypeDecoration('Date').kind).toBe('date');
  });

  it('classifies currency / id / object types', () => {
    expect(variableTypeDecoration('Currency').kind).toBe('currency');
    expect(variableTypeDecoration('Money').kind).toBe('currency');
    expect(variableTypeDecoration('Id').kind).toBe('id');
    expect(variableTypeDecoration('Object').kind).toBe('object');
  });

  it('falls back to generic for an unknown but well-formed string type', () => {
    expect(variableTypeDecoration('SomethingElse').kind).toBe('generic');
  });
});

describe('actionTargetDecoration', () => {
  it('returns generic for missing / empty targets', () => {
    expect(actionTargetDecoration(undefined)).toEqual({ glyph: '▶', kind: 'generic' });
    expect(actionTargetDecoration('')).toEqual({ glyph: '▶', kind: 'generic' });
  });

  it('classifies @utils.* targets', () => {
    expect(actionTargetDecoration('@utils.setVariables').kind).toBe('setvar');
    expect(actionTargetDecoration('@utils.invokeSubagent').kind).toBe('subagent-util');
    expect(actionTargetDecoration('@utils.escalate').kind).toBe('escalate');
    expect(actionTargetDecoration('@utils.end_session').kind).toBe('end-session');
    expect(actionTargetDecoration('@utils.transition').kind).toBe('transition');
    expect(actionTargetDecoration('@utils.transitionFoo').kind).toBe('transition');
    expect(actionTargetDecoration('@utils.somethingElse').kind).toBe('util');
  });

  it('classifies @subagent.* and @topic.* as subagent', () => {
    expect(actionTargetDecoration('@subagent.Billing').kind).toBe('subagent');
    expect(actionTargetDecoration('@topic.Refunds').kind).toBe('subagent');
  });

  it('classifies @connected_subagent.* as connected-subagent', () => {
    expect(actionTargetDecoration('@connected_subagent.Escalation_Agent').kind).toBe(
      'connected-subagent'
    );
    expect(actionTargetDecoration('@CONNECTED_SUBAGENT.Foo').kind).toBe('connected-subagent');
  });

  it('classifies @actions.* as ref', () => {
    expect(actionTargetDecoration('@actions.lookup').kind).toBe('ref');
  });

  it('classifies URL schemes — apex variants share a kind', () => {
    expect(actionTargetDecoration('flow://Foo').kind).toBe('flow');
    expect(actionTargetDecoration('apex://X').kind).toBe('apex');
    expect(actionTargetDecoration('apex-class://X').kind).toBe('apex');
    expect(actionTargetDecoration('apex-rest://X').kind).toBe('apex');
    expect(actionTargetDecoration('prompt://X').kind).toBe('prompt');
    expect(actionTargetDecoration('generatePromptResponse://X').kind).toBe('prompt');
    expect(actionTargetDecoration('knowledge://X').kind).toBe('knowledge');
    expect(actionTargetDecoration('mcpTool://X').kind).toBe('mcp');
    expect(actionTargetDecoration('mulesoft://X').kind).toBe('mulesoft');
    expect(actionTargetDecoration('agent://X').kind).toBe('subagent');
    expect(actionTargetDecoration('subagent://X').kind).toBe('subagent');
    expect(actionTargetDecoration('topic://X').kind).toBe('subagent');
    expect(actionTargetDecoration('externalService://X').kind).toBe('external');
    expect(actionTargetDecoration('externalConnector://X').kind).toBe('external');
    expect(actionTargetDecoration('retriever://X').kind).toBe('retriever');
    expect(actionTargetDecoration('standardInvocableAction://X').kind).toBe('standard-invocable');
    expect(actionTargetDecoration('slack://X').kind).toBe('standard-invocable');
    expect(actionTargetDecoration('placeholder://X').kind).toBe('placeholder');
    expect(actionTargetDecoration('quickAction://X').kind).toBe('quickaction');
    expect(actionTargetDecoration('runExpressionSet://X').kind).toBe('runexpressionset');
    expect(actionTargetDecoration('heroku://X').kind).toBe('heroku');
  });

  it('falls back to generic for unknown target schemes', () => {
    expect(actionTargetDecoration('weird-scheme://thing').kind).toBe('generic');
    expect(actionTargetDecoration('@unknown.foo').kind).toBe('generic');
  });

  it('is case-insensitive on the target string', () => {
    expect(actionTargetDecoration('APEX://Foo').kind).toBe('apex');
    expect(actionTargetDecoration('@Utils.SetVariables').kind).toBe('setvar');
  });
});

describe('typeKind', () => {
  it('mirrors variableTypeDecoration().kind', () => {
    expect(typeKind('String')).toBe('string');
    expect(typeKind('list[boolean]')).toBe('array');
    expect(typeKind(undefined)).toBe('unknown');
  });
});
