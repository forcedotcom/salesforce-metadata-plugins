/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { uemBuildContext } from '../vibeEdit';
import type { TreeNode } from '../../../utils/uemTreeUtils';

/** Minimal HTMLElement fake exposing only getAttribute. */
function el(attrs: Record<string, string>): HTMLElement {
  return {
    getAttribute: (name: string) => attrs[name] ?? null,
  } as unknown as HTMLElement;
}

const ROOT: TreeNode = {
  id: 'root',
  type: 'block',
  definition: 'FlexiPage',
  children: [
    { id: 'root-0', type: 'region', name: 'header', children: [] },
    { id: 'root-1', type: 'field', definition: 'AccountName', children: [] },
  ],
};

describe('uemBuildContext', () => {
  const builders = uemBuildContext([ROOT], 'MyPage.flexipage-meta.xml');

  it('exposes a single `node` builder', () => {
    expect(Object.keys(builders)).toEqual(['node']);
  });

  it('resolves a node id to context and attributes it to the flexipage file', () => {
    const ctx = builders.node(el({ 'data-node-id': 'root-1' }), undefined);
    expect(ctx).toMatchObject({
      elementType: 'field',
      apiName: 'AccountName',
      fileName: 'MyPage.flexipage-meta.xml',
    });
  });

  it('falls back to name, then type, for the label', () => {
    const byName = builders.node(el({ 'data-node-id': 'root-0' }), undefined);
    expect(byName?.apiName).toBe('header');
  });

  it('resolves the root node itself', () => {
    const ctx = builders.node(el({ 'data-node-id': 'root' }), undefined);
    expect(ctx?.apiName).toBe('FlexiPage');
  });

  it('returns undefined for an unknown node id', () => {
    expect(builders.node(el({ 'data-node-id': 'ghost' }), undefined)).toBeUndefined();
  });

  it('returns undefined when data-node-id is absent', () => {
    expect(builders.node(el({}), undefined)).toBeUndefined();
  });
});
