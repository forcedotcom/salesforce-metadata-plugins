/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { RenderCase } from './types.js';

export const agentCase = {
  id: 'agent',
  rootClass: 'agent-app',
  success: '.agent-app .react-flow__node',
  fixture: 'Support_Bot.agent',
} as const satisfies RenderCase;
