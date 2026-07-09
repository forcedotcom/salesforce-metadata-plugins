/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { assertNever } from '../assertNever';

describe('assertNever', () => {
  it('throws an Error whose message includes the JSON-encoded value', () => {
    expect(() => assertNever({ kind: 'oops' } as never)).toThrow(
      'Unhandled discriminant: {"kind":"oops"}'
    );
  });

  it('throws for primitives as well', () => {
    expect(() => assertNever('x' as never)).toThrow('Unhandled discriminant: "x"');
    expect(() => assertNever(42 as never)).toThrow('Unhandled discriminant: 42');
  });
});
