import { schemaCatalogs, translateDataType } from '../index';

// The translator reads the locale from `document.documentElement.lang`.
const setLocale = (lang: string) => {
  (globalThis as { document?: unknown }).document = { documentElement: { lang } };
};

describe('translateDataType', () => {
  afterAll(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  it('leaves parser output unchanged in English', () => {
    setLocale('en');
    expect(translateDataType('Text(255)')).toBe('Text(255)');
    expect(translateDataType('Number(5, 1)')).toBe('Number(5, 1)');
    expect(translateDataType('Picklist')).toBe('Picklist');
  });

  it('renders every parser type name exactly as emitted in English (no friendly renames)', () => {
    setLocale('en');
    const names = Object.keys(schemaCatalogs.en)
      .filter((k) => k.startsWith('type.'))
      .map((k) => k.slice('type.'.length));
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      expect(translateDataType(name)).toBe(name);
      expect(translateDataType(`${name}(10)`)).toBe(`${name}(10)`);
    }
    // The ones the web e2e suite asserts on.
    expect(translateDataType('MasterDetail')).toBe('MasterDetail');
    expect(translateDataType('DateTime')).toBe('DateTime');
    expect(translateDataType('LongTextArea(10000)')).toBe('LongTextArea(10000)');
  });

  it('translates the type name and keeps the constraints as emitted', () => {
    setLocale('fr');
    expect(translateDataType('Text(255)')).toBe('Texte(255)');
    expect(translateDataType('Number(5, 1)')).toBe('Nombre(5, 1)');
    expect(translateDataType('Picklist')).toBe('Liste de sélection');
    expect(translateDataType('Lookup')).toBe('Recherche');
  });

  it('translates a Formula wrapper and its inner type', () => {
    setLocale('de');
    expect(translateDataType('Formula(Date)')).toBe('Formel(Datum)');
    expect(translateDataType('Formula(Number(18, 2))')).toBe('Formel(Zahl(18, 2))');
  });

  it('returns an unknown type unchanged rather than guessing', () => {
    setLocale('fr');
    expect(translateDataType('SomeFutureType(9)')).toBe('SomeFutureType(9)');
    expect(translateDataType('hasOwnProperty')).toBe('hasOwnProperty');
    expect(translateDataType('')).toBe('');
  });
});
