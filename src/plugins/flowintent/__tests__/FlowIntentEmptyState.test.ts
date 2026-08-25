/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  FLOW_INTENT_EMPTY_STATE_MESSAGE,
  FLOW_INTENT_EMPTY_STATE_TITLE,
  FlowIntentEmptyState,
} from '../ui/components/FlowIntentEmptyState';

describe('FlowIntentEmptyState', () => {
  it('renders the plugin-owned accessible empty-state message', () => {
    const html = renderToStaticMarkup(React.createElement(FlowIntentEmptyState));

    expect(html).toMatch(/^<main\b/);
    expect(html).toContain('aria-labelledby="flow-intent-empty-state-title"');
    expect(html).toContain('<h1 id="flow-intent-empty-state-title" class="visually-hidden">');
    expect(html).toContain(FLOW_INTENT_EMPTY_STATE_TITLE);
    expect(html).toContain(FLOW_INTENT_EMPTY_STATE_MESSAGE);
    expect(html).toContain('flow-intent-empty-state');
    expect(html).not.toContain('role="status"');
  });
});
