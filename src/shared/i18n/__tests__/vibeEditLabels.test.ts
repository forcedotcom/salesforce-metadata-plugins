/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { findCatalogGaps } from '../index';
import { VIBE_EDIT_LABEL_KEYS, vibeEditLabelCatalogs, vibeEditLabelT } from '../vibeEditLabels';

const setDocLang = (lang: string): void => {
  (globalThis as { document?: unknown }).document = { documentElement: { lang } };
};

describe('vibe-edit toggle labels', () => {
  afterEach(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  it('has no missing or extra keys in any locale', () => {
    for (const [locale, gap] of Object.entries(findCatalogGaps(vibeEditLabelCatalogs))) {
      expect({ locale, ...gap }).toEqual({ locale, missing: [], extra: [] });
    }
  });

  it('declares every English key in VIBE_EDIT_LABEL_KEYS', () => {
    expect(Object.keys(vibeEditLabelCatalogs.en).sort()).toEqual([...VIBE_EDIT_LABEL_KEYS].sort());
  });

  it('translates using the document language and falls back to English', () => {
    setDocLang('fr');
    expect(vibeEditLabelT('vibeEdit.selectToEdit')).toBe('Sélectionner pour modifier');
    setDocLang('pt-BR');
    expect(vibeEditLabelT('vibeEdit.selectToEdit')).toBe('Select to Edit');
  });
});
