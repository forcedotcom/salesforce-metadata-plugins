/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  OpenCardsContext,
  useOpenCard,
  type OpenCardsContextValue,
} from '../reasoning/openCardsContext';

describe('useOpenCard', () => {
  it('throws when called outside an OpenCardsContext.Provider', () => {
    const Probe = (): null => {
      useOpenCard('any');
      return null;
    };
    expect(() => renderToString(React.createElement(Probe))).toThrow(
      'useOpenCard must be used within OpenCardsContext.Provider'
    );
  });

  it('returns the provider isOpen result for the given id and a toggle function bound to it', () => {
    const toggled: string[] = [];
    const ctx: OpenCardsContextValue = {
      isOpen: (id) => id === 'open-card',
      toggle: (id) => {
        toggled.push(id);
      },
    };
    let captured: [boolean, () => void] | null = null;
    const Capture: React.FC<{ id: string }> = ({ id }) => {
      captured = useOpenCard(id);
      return null;
    };
    renderToString(
      React.createElement(
        OpenCardsContext.Provider,
        { value: ctx },
        React.createElement(Capture, { id: 'open-card' })
      )
    );
    expect(captured).not.toBeNull();
    const [isOpen, toggle] = captured!;
    expect(isOpen).toBe(true);
    toggle();
    expect(toggled).toEqual(['open-card']);
  });

  it('reports false for ids the provider does not have open', () => {
    const ctx: OpenCardsContextValue = { isOpen: () => false, toggle: () => undefined };
    let captured: [boolean, () => void] | null = null;
    const Capture: React.FC = () => {
      captured = useOpenCard('closed-card');
      return null;
    };
    renderToString(
      React.createElement(OpenCardsContext.Provider, { value: ctx }, React.createElement(Capture))
    );
    expect(captured).not.toBeNull();
    expect(captured![0]).toBe(false);
  });
});
