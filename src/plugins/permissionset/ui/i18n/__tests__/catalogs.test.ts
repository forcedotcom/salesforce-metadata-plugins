import { findCatalogGaps } from '@salesforce/metadata-core-sdk/i18n';
import { permissionSetCatalogs, PERMISSION_SET_KEYS } from '../index';

describe('permissionset catalogs', () => {
  it('has no missing or extra keys in any locale', () => {
    for (const [locale, gap] of Object.entries(findCatalogGaps(permissionSetCatalogs))) {
      expect({ locale, ...gap }).toEqual({ locale, missing: [], extra: [] });
    }
  });

  it('declares every English key in PERMISSION_SET_KEYS', () => {
    expect(Object.keys(permissionSetCatalogs.en).sort()).toEqual([...PERMISSION_SET_KEYS].sort());
  });
});
