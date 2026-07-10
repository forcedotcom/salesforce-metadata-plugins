/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Exhaustiveness check for discriminated union switches. When all cases are
 * handled, the TypeScript compiler narrows the remaining value to `never`.
 * If a new discriminant is added but not handled, the compiler flags the gap.
 *
 * Usage:
 * ```ts
 * switch (block.kind) {
 *   case 'if': return handleIf(block);
 *   case 'set': return handleSet(block);
 *   // ... all other cases
 *   default: return assertNever(block);
 * }
 * ```
 */
export function assertNever(value: never): never {
  throw new Error(`Unhandled discriminant: ${JSON.stringify(value)}`);
}
