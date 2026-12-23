/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { escapeHtml } from '../escapeHtml';
import { toSafeHttpHref } from '../safeUrl';

describe('escapeHtml', () => {
  it('escapes markup and quote characters', () => {
    expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe(
      '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;'
    );
  });

  it('leaves plain text unchanged', () => {
    expect(escapeHtml('/force-app/main/default/flows/My_Flow.flow-meta.xml')).toBe(
      '/force-app/main/default/flows/My_Flow.flow-meta.xml'
    );
  });
});

describe('toSafeHttpHref', () => {
  it.each(['https://example.com/a?b=1', 'http://example.com', 'HTTPS://Example.com/x'])(
    'accepts %s',
    (raw) => {
      expect(toSafeHttpHref(raw)).not.toBeNull();
    }
  );

  it.each([
    'javascript:alert(1)',
    'data:text/html,<script>1</script>',
    'https://trusted.example@evil.example/',
    'https://user:pw@example.com',
    'https://exa mple.com',
    'https://example.com/\nx',
    'https://example.com/\tx',
    'https://',
    'not a url',
    '',
  ])('rejects %j', (raw) => {
    expect(toSafeHttpHref(raw)).toBeNull();
  });
});
