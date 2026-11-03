import { cardTooltip, CARD_TOOLTIP_KEYS } from '../../components/InfoBadge';
import { t } from '../index';

const setLocale = (lang: string) => {
  (globalThis as { document?: unknown }).document = { documentElement: { lang } };
};

describe('agent chrome strings', () => {
  beforeEach(() => setLocale('en'));
  afterAll(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  it('translates card tooltips and leaves unknown card labels undefined', () => {
    const labels = Object.keys(CARD_TOOLTIP_KEYS);
    setLocale('en');
    const english = labels.map((l) => cardTooltip(l));
    setLocale('fr');
    labels.forEach((label, i) => {
      expect(cardTooltip(label)).toBeTruthy();
      expect(cardTooltip(label)).not.toBe(english[i]);
    });
    expect(cardTooltip('NOT A CARD')).toBeUndefined();
    expect(cardTooltip('constructor')).toBeUndefined();
  });

  it('interpolates names into aria strings without altering authored names', () => {
    setLocale('fr');
    expect(t('aria.jumpTo', { name: 'Ma_Rubrique' })).toBe('Accéder à Ma_Rubrique');
    expect(t('aria.subagentDetails', { name: 'Order Help' })).toContain('Order Help');
  });

  it('keeps German kind nouns capitalized in the inline form', () => {
    setLocale('de');
    expect(t('kind.topicInline')).toBe('Thema');
  });
});
