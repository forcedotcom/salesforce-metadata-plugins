import { findCatalogGaps } from '@salesforce/metadata-core-sdk/i18n';
import { schemaCatalogs, SCHEMA_KEYS } from '../index';

describe('schema catalogs', () => {
  it('has no missing or extra keys in any locale', () => {
    for (const [locale, gap] of Object.entries(findCatalogGaps(schemaCatalogs))) {
      expect({ locale, ...gap }).toEqual({ locale, missing: [], extra: [] });
    }
  });

  it('declares every English key in SCHEMA_KEYS', () => {
    expect(Object.keys(schemaCatalogs.en).sort()).toEqual([...SCHEMA_KEYS].sort());
  });
});
