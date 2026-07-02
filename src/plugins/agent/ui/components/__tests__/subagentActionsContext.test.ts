/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  SubagentActionsContext,
  useSubagentActions,
  type SubagentActionsMaps,
} from '../subagentActionsContext';

describe('useSubagentActions', () => {
  it('throws when called outside a SubagentActionsContext.Provider', () => {
    const Probe = (): null => {
      useSubagentActions();
      return null;
    };
    // SSR-render the probe so the hook actually runs.
    expect(() => renderToString(React.createElement(Probe))).toThrow(
      'useSubagentActions must be used within SubagentActionsContext.Provider'
    );
  });

  it('returns the provider value to descendants', () => {
    const value: SubagentActionsMaps = {
      actionNames: new Set(['a', 'b']),
      labelByName: new Map([['a', 'A label']]),
      actionTargets: { a: 'apex://A' },
    };
    const Capture = (): React.ReactElement => {
      const v = useSubagentActions();
      return React.createElement(
        'span',
        null,
        `${v.actionNames.has('a')}|${v.labelByName.get('a')}|${v.actionTargets.a}`
      );
    };
    const html = renderToString(
      React.createElement(SubagentActionsContext.Provider, { value }, React.createElement(Capture))
    );
    expect(html).toContain('true|A label|apex://A');
  });
});
