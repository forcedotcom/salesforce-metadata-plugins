/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

const mockSetMode = jest.fn();
let mockCleanup: (() => void) | undefined;

// Run hooks outside a renderer: useState returns the initial value and the
// shared setter, useEffect runs the effect at once and keeps its cleanup.
jest.mock('react', () => ({
  useState: (init: () => unknown) => [init(), mockSetMode],
  useEffect: (effect: () => (() => void) | void) => {
    mockCleanup = effect() ?? undefined;
  },
}));

import { resolveColorMode, useHostColorMode } from '../colorMode';

// Jest runs in the node environment (no DOM); stub what the resolver reads.
function stubDom(colorScheme: string, bodyClasses: string[] = [], osLight?: boolean): void {
  (globalThis as any).document = {
    documentElement: {},
    body: { classList: { contains: (c: string) => bodyClasses.includes(c) } },
  };
  (globalThis as any).getComputedStyle = () => ({ getPropertyValue: () => colorScheme });
  if (osLight === undefined) {
    delete (globalThis as any).window;
  } else {
    (globalThis as any).window = {
      matchMedia: (q: string) => ({ matches: osLight && q === '(prefers-color-scheme: light)' }),
    };
  }
}

afterEach(() => {
  delete (globalThis as any).document;
  delete (globalThis as any).getComputedStyle;
  delete (globalThis as any).window;
  delete (globalThis as any).MutationObserver;
  mockCleanup = undefined;
  jest.clearAllMocks();
});

describe('resolveColorMode', () => {
  it('follows computed color-scheme: dark', () => {
    stubDom('dark');
    expect(resolveColorMode()).toBe('dark');
  });

  it('follows computed color-scheme: light', () => {
    stubDom('light');
    expect(resolveColorMode()).toBe('light');
  });

  it('color-scheme wins over the VS Code body class', () => {
    stubDom('dark', ['vscode-light']);
    expect(resolveColorMode()).toBe('dark');
  });

  it('uses the VS Code light body classes when color-scheme is unset', () => {
    stubDom('normal', ['vscode-light']);
    expect(resolveColorMode()).toBe('light');
    stubDom('', ['vscode-high-contrast-light']);
    expect(resolveColorMode()).toBe('light');
  });

  it('treats "light dark" as unset', () => {
    stubDom('light dark');
    expect(resolveColorMode()).toBe('dark');
    stubDom('light dark', ['vscode-light']);
    expect(resolveColorMode()).toBe('light');
  });

  it("falls back to 'light' when the OS prefers light and no host signal is set", () => {
    stubDom('normal', [], true);
    expect(resolveColorMode()).toBe('light');
  });

  it("falls back to 'dark' when the OS does not prefer light", () => {
    stubDom('normal', [], false);
    expect(resolveColorMode()).toBe('dark');
  });

  it("falls back to 'dark' when matchMedia is missing", () => {
    stubDom('normal');
    (globalThis as any).window = {};
    expect(resolveColorMode()).toBe('dark');
  });

  it('host signals win over the OS preference', () => {
    stubDom('dark', [], true);
    expect(resolveColorMode()).toBe('dark');
    stubDom('normal', ['vscode-light'], false);
    expect(resolveColorMode()).toBe('light');
  });

  it("maps vscode-dark to 'dark' even when the OS prefers light", () => {
    stubDom('normal', ['vscode-dark'], true);
    expect(resolveColorMode()).toBe('dark');
  });

  it("maps vscode-high-contrast to 'dark' even when the OS prefers light", () => {
    stubDom('normal', ['vscode-high-contrast'], true);
    expect(resolveColorMode()).toBe('dark');
  });

  it('high-contrast-light wins over vscode-high-contrast and a dark OS', () => {
    stubDom('normal', ['vscode-high-contrast', 'vscode-high-contrast-light'], false);
    expect(resolveColorMode()).toBe('light');
  });

  it("maps vscode-light to 'light' even when the OS prefers dark", () => {
    stubDom('normal', ['vscode-light'], false);
    expect(resolveColorMode()).toBe('light');
  });

  it("defaults to 'dark' without a DOM", () => {
    expect(resolveColorMode()).toBe('dark');
  });
});

describe('useHostColorMode', () => {
  function stubObserver() {
    const state = {
      callback: undefined as (() => void) | undefined,
      observed: [] as unknown[],
      options: undefined as unknown,
      disconnect: jest.fn(),
    };
    (globalThis as any).MutationObserver = class {
      constructor(cb: () => void) {
        state.callback = cb;
      }
      observe(target: unknown, options: unknown) {
        state.observed.push(target);
        state.options = options;
      }
      disconnect = state.disconnect;
    };
    return state;
  }

  it('returns the initial mode and observes body and root class/style', () => {
    stubDom('normal');
    const observer = stubObserver();
    expect(useHostColorMode()).toBe('dark');
    expect(observer.observed).toEqual([
      (globalThis as any).document.documentElement,
      (globalThis as any).document.body,
    ]);
    expect(observer.options).toEqual({ attributes: true, attributeFilter: ['class', 'style'] });
    expect(mockSetMode).not.toHaveBeenCalled();
  });

  it('sets state only when the resolved mode changes', () => {
    stubDom('normal');
    const observer = stubObserver();
    useHostColorMode();

    observer.callback!();
    expect(mockSetMode).not.toHaveBeenCalled();

    stubDom('normal', ['vscode-light']);
    observer.callback!();
    expect(mockSetMode).toHaveBeenCalledTimes(1);
    expect(mockSetMode).toHaveBeenLastCalledWith('light');

    observer.callback!();
    expect(mockSetMode).toHaveBeenCalledTimes(1);

    stubDom('dark', ['vscode-light']);
    observer.callback!();
    expect(mockSetMode).toHaveBeenCalledTimes(2);
    expect(mockSetMode).toHaveBeenLastCalledWith('dark');
  });

  it('disconnects the observer on cleanup', () => {
    stubDom('normal');
    const observer = stubObserver();
    useHostColorMode();
    expect(observer.disconnect).not.toHaveBeenCalled();
    mockCleanup!();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
  });

  it('does nothing without MutationObserver', () => {
    stubDom('normal');
    expect(useHostColorMode()).toBe('dark');
    expect(mockCleanup).toBeUndefined();
  });
});
