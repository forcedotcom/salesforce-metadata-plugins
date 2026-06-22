/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { RailEdge } from './RailEdge';

export { RailEdge };

export const graphEdgeTypes = {
  rail: RailEdge,
} as const;
