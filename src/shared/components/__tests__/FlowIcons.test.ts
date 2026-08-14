/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FLOW_ICON_KINDS, FlowIcon, type FlowIconKind } from '../FlowIcons';
import type { FlowNodeKind } from '../../../plugins/flow/types/FlowData';

describe('shared FlowIcon registry', () => {
  it('covers every Flow node kind, including the synthetic group kind', () => {
    const flowKinds: FlowNodeKind[] = [
      'start',
      'end',
      'screen',
      'action',
      'apexAction',
      'apexPluginCall',
      'emailAction',
      'externalCallout',
      'routeWork',
      'addScreenPop',
      'addSkillRequirement',
      'checkAvailability',
      'setScreenProperty',
      'assignment',
      'addPromptInstructions',
      'decision',
      'loop',
      'recordCreate',
      'recordLookup',
      'recordUpdate',
      'recordDelete',
      'recordRollback',
      'subflow',
      'wait',
      'collectionProcessor',
      'collectionSort',
      'transform',
      'customError',
      'stage',
      'interactiveStep',
      'managedContentStep',
      'group',
    ];
    expect(FLOW_ICON_KINDS).toEqual(flowKinds satisfies FlowIconKind[]);
  });

  it.each(FLOW_ICON_KINDS)('renders %s as a decorative SVG by default', (kind) => {
    const html = renderToStaticMarkup(React.createElement(FlowIcon, { kind, size: 28 }));
    expect(html).toContain('<svg');
    expect(html).toContain('aria-hidden="true"');
  });
});
