/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { parseNamespacedRef } from '../parseNamespacedRef.js';

describe('parseNamespacedRef', () => {
  it('parses a single-segment reference', () => {
    const result = parseNamespacedRef('@variables.foo');
    expect(result).toEqual({
      namespace: 'variables',
      root: 'foo',
      path: 'foo',
    });
  });

  it('parses a multi-segment path', () => {
    const result = parseNamespacedRef('@variables.row.field');
    expect(result).toEqual({
      namespace: 'variables',
      root: 'row',
      path: 'row.field',
    });
  });

  it('parses action references', () => {
    const result = parseNamespacedRef('@actions.send_email');
    expect(result).toEqual({
      namespace: 'actions',
      root: 'send_email',
      path: 'send_email',
    });
  });

  it('parses deeply nested paths', () => {
    const result = parseNamespacedRef('@variables.order.customer.name');
    expect(result).toEqual({
      namespace: 'variables',
      root: 'order',
      path: 'order.customer.name',
    });
  });

  it('returns null for plain text without @', () => {
    expect(parseNamespacedRef('plain text')).toBeNull();
  });

  it('returns null for @ without dot', () => {
    expect(parseNamespacedRef('@nonamespace')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseNamespacedRef('')).toBeNull();
  });

  it('handles unknown namespaces', () => {
    const result = parseNamespacedRef('@custom.foo.bar');
    expect(result).toEqual({
      namespace: 'custom',
      root: 'foo',
      path: 'foo.bar',
    });
  });
});
