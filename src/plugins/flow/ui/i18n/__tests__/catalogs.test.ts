import { findCatalogGaps } from '@salesforce/metadata-core-sdk/i18n';
import { flowCatalogs, FLOW_KEYS } from '../index';

describe('flow catalogs', () => {
  it('has no missing or extra keys in any locale', () => {
    for (const [locale, gap] of Object.entries(findCatalogGaps(flowCatalogs))) {
      expect({ locale, ...gap }).toEqual({ locale, missing: [], extra: [] });
    }
  });

  it('declares every English key in FLOW_KEYS', () => {
    expect(Object.keys(flowCatalogs.en).sort()).toEqual([...FLOW_KEYS].sort());
  });
});
