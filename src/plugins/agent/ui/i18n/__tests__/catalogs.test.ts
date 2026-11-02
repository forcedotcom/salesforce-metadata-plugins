import { findCatalogGaps } from '@salesforce/metadata-core-sdk/i18n';
import { agentCatalogs, AGENT_KEYS } from '../index';

describe('agent catalogs', () => {
  it('has no missing or extra keys in any locale', () => {
    for (const [locale, gap] of Object.entries(findCatalogGaps(agentCatalogs))) {
      expect({ locale, ...gap }).toEqual({ locale, missing: [], extra: [] });
    }
  });

  it('declares every English key in AGENT_KEYS', () => {
    expect(Object.keys(agentCatalogs.en).sort()).toEqual([...AGENT_KEYS].sort());
  });
});
