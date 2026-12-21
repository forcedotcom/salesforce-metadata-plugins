/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { createTranslator, type Catalogs } from './index';

/**
 * The two "Select to Edit" toggle labels every plugin passes to `useVibeEdit`.
 *
 * core-sdk owns the vibe-edit behavior and has its own copy of these strings for
 * its defaults. Plugins pass these explicitly (so the toggle reads the same across
 * visualizations), which means the plugin bundle has to carry a translation of its
 * own. Keep the wording in step with the SDK catalogs.
 */
export const VIBE_EDIT_LABEL_KEYS = [
  'vibeEdit.selectToEdit',
  'vibeEdit.selectingEllipsis',
] as const;
export type VibeEditLabelKey = (typeof VIBE_EDIT_LABEL_KEYS)[number];

export const vibeEditLabelCatalogs: Catalogs = {
  en: {
    'vibeEdit.selectToEdit': 'Select to Edit',
    'vibeEdit.selectingEllipsis': 'Selecting…',
  },
  fr: {
    'vibeEdit.selectToEdit': 'Sélectionner pour modifier',
    'vibeEdit.selectingEllipsis': 'Sélection…',
  },
  de: {
    'vibeEdit.selectToEdit': 'Zum Bearbeiten auswählen',
    'vibeEdit.selectingEllipsis': 'Auswahl läuft…',
  },
  es: {
    'vibeEdit.selectToEdit': 'Seleccionar para editar',
    'vibeEdit.selectingEllipsis': 'Seleccionando…',
  },
  ja: {
    'vibeEdit.selectToEdit': '選択して編集',
    'vibeEdit.selectingEllipsis': '選択中…',
  },
};

/** Translate a vibe-edit toggle label for the host-supplied language. */
export const vibeEditLabelT = createTranslator(vibeEditLabelCatalogs) as (
  key: VibeEditLabelKey
) => string;
