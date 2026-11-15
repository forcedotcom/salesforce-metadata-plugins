import { ELEMENT_TYPES } from '../../../parser/elementTypes';
import { CONNECTOR_LABELS, DETAIL_TITLES } from '../../../parser/flowLabels';
import { tp } from '../parserLabels';

// The translator reads the locale from `document.documentElement.lang`.
const setLocale = (lang: string) => {
  (globalThis as { document?: unknown }).document = { documentElement: { lang } };
};

describe('tp (parser label lookup)', () => {
  beforeEach(() => setLocale('en'));
  afterAll(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  const parserLiterals = [
    ...ELEMENT_TYPES.map((e) => e.typeLabel),
    ...Object.values(CONNECTOR_LABELS),
    ...Object.values(DETAIL_TITLES),
    'End',
    'Add Prompt Instructions',
  ];

  it('returns English unchanged in the default locale', () => {
    for (const s of parserLiterals) expect(tp(s)).toBe(s);
  });

  it('maps every parser-emitted literal to a catalog entry (none stay English by omission)', () => {
    setLocale('ja');
    // Japanese shares no wording with English, so an unmapped literal is unambiguous.
    for (const s of parserLiterals) expect({ s, out: tp(s) }).not.toEqual({ s, out: s });
  });

  it('leaves authored content unchanged', () => {
    setLocale('fr');
    expect(tp('My Custom Decision')).toBe('My Custom Decision');
    expect(tp(undefined)).toBeUndefined();
  });
});
