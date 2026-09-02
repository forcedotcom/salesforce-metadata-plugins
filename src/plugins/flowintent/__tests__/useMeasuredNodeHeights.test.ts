/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { nodeMeasurementSignature } from '../ui/useMeasuredNodeHeights';
import type { IntentFlowNode } from '../types';

describe('nodeMeasurementSignature', () => {
  const node: IntentFlowNode = {
    id: 'send-email',
    label: 'Send Generic Welcome Email',
    type: 'process',
    intent: 'Send a general welcome email without a contact name.',
  };

  it('is stable for equivalent node content', () => {
    expect(nodeMeasurementSignature([node])).toBe(nodeMeasurementSignature([{ ...node }]));
  });

  it.each([
    ['label', { ...node, label: 'Send Personalized Welcome Email' }],
    ['intent', { ...node, intent: 'Changed intent' }],
    ['type', { ...node, type: 'decision' as const }],
  ])('changes when a reused node id receives different %s content', (_field, changed) => {
    expect(nodeMeasurementSignature([changed])).not.toBe(nodeMeasurementSignature([node]));
  });

  it('distinguishes same-length text that can wrap at different glyph widths', () => {
    const narrow = { ...node, label: 'iiiiiiiiiiii' };
    const wide = { ...node, label: 'WWWWWWWWWWWW' };
    expect(narrow.label).toHaveLength(wide.label.length);
    expect(nodeMeasurementSignature([narrow])).not.toBe(nodeMeasurementSignature([wide]));
  });
});
