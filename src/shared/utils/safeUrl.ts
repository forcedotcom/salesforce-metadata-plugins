/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Returns the normalized href when `raw` is a plain absolute http(s) URL that is safe to
 * render as a link, otherwise null (callers then render the value as text).
 *
 * Metadata values are untrusted, so this rejects anything the URL parser would silently
 * rewrite (whitespace and control characters) and URLs with embedded credentials
 * (`https://trusted.example@evil.example`), which disguise the real host.
 */
export function toSafeHttpHref(raw: string): string | null {
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f]/.test(raw)) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }
  if (url.username !== '' || url.password !== '') {
    return null;
  }
  return url.href;
}
