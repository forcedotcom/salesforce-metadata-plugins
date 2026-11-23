/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { KeyValueTableParser, decodeEntities } from '../KeyValueTableParser';
import type { KeyValueTableData } from '../types/KeyValueTableData';

type Transform = (xml: string, filePath: string) => KeyValueTableData;
const transform: Transform = (xml, filePath) =>
  (new KeyValueTableParser() as unknown as { transform: Transform }).transform(xml, filePath);

const folder = (root: string) => `<?xml version="1.0" encoding="UTF-8"?>
<${root} xmlns="http://soap.sforce.com/2006/04/metadata">
    <accessType>Public</accessType>
    <name>Book Documents</name>
    <sharedTo>
        <group>Book_Team</group>
        <role>Book_Manager</role>
        <role>Book_Reader</role>
    </sharedTo>
</${root}>`;

describe('KeyValueTableParser folders', () => {
  it.each([
    ['DocumentFolder', 'Book_Documents.documentFolder-meta.xml'],
    ['ReportFolder', 'Book_Reports.reportFolder-meta.xml'],
    ['EmailFolder', 'Book_Emails.emailFolder-meta.xml'],
  ])('%s lists sharedTo as Field / Value rows, one per child', (root, file) => {
    const data = transform(folder(root), `/p/${file}`);
    expect(data.lists).toEqual([
      {
        title: 'Shared To',
        columns: ['Field', 'Value'],
        rows: [
          ['Group', 'Book_Team'],
          ['Role', 'Book_Manager'],
          ['Role', 'Book_Reader'],
        ],
      },
    ]);
    expect(data.entries.map((e) => e.key)).toEqual(['accessType', 'name']);
  });
});

describe('KeyValueTableParser api name', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<RemoteProxy xmlns="http://soap.sforce.com/2006/04/metadata">
    <isActive>true</isActive>
</RemoteProxy>`;

  it('keeps the dots in a custom metadata record name', () => {
    expect(transform(xml, '/p/customMetadata/Tax_Rate.US_CA.md-meta.xml').apiName).toBe(
      'Tax_Rate.US_CA'
    );
  });

  it('strips only the -meta.xml suffix for a plain name', () => {
    expect(transform(xml, '/p/remoteSiteSettings/Billing_API.remoteSite-meta.xml').apiName).toBe(
      'Billing_API'
    );
  });
});

describe('KeyValueTableParser unsupported files', () => {
  it('infers the layout of a root element it has never seen', () => {
    const data = transform(
      '<CustomThing xmlns="http://soap.sforce.com/2006/04/metadata"><fullName>T</fullName></CustomThing>',
      '/p/T.customThing-meta.xml'
    );
    expect(data.metadataType).toBe('CustomThing');
    expect(data.metadataTypeLabel).toBe('Custom Thing');
    expect(data.apiName).toBe('T');
  });

  it('rejects a root element that has no child elements to show', () => {
    expect(() => transform('<CustomThing>text</CustomThing>', '/p/T.customThing-meta.xml')).toThrow(
      /Invalid metadata/
    );
  });
});

describe('KeyValueTableParser nested structures', () => {
  const NS = 'xmlns="http://soap.sforce.com/2006/04/metadata"';
  const xml = `<CustomTab ${NS}>
    <fullName>T</fullName>
    <flat><a>1</a></flat>
    <actions><name>Go</name><steps><name>S1</name><steps><name>S2</name></steps></steps></actions>
</CustomTab>`;

  it('puts elements nested deeper than one level into a tree, not entries or tables', () => {
    const data = transform(xml, '/p/T.customTab-meta.xml');
    expect(data.entries.map((e) => e.key)).toEqual(['fullName']);
    expect(data.lists).toEqual([{ title: 'Flat', columns: ['A'], rows: [['1']] }]);
    expect(data.trees).toHaveLength(1);
    const [action] = data.trees![0].nodes;
    expect(action.summary).toBe('Go');
    expect(action.children?.find((c) => c.key === 'steps')?.children?.[1].children).toBeDefined();
  });

  it('caps depth on recursive data so it cannot run away', () => {
    let nested = '<leaf>x</leaf>';
    for (let i = 0; i < 40; i++) {
      nested = `<step>${nested}</step>`;
    }
    const data = transform(
      `<CustomTab><block>${nested}</block></CustomTab>`,
      '/p/T.customTab-meta.xml'
    );
    expect(data.trees![0].truncated).toBe(true);
  });

  it('omits trees for files with no deep fields', () => {
    expect(
      transform(folder('DocumentFolder'), '/p/F.documentFolder-meta.xml').trees
    ).toBeUndefined();
  });
});

describe('KeyValueTableParser file reading', () => {
  function parserWith(files: Record<string, string>): KeyValueTableParser {
    const parser = new KeyValueTableParser();
    const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
    const telemetry = {
      sendEvent: jest.fn(),
      withSpan: async (_n: string, fn: (s: unknown) => unknown) => fn({ setAttribute: jest.fn() }),
    };
    parser.setPlatformContext({
      logger: { createChild: () => logger },
      telemetry: { createChild: () => telemetry },
      fileSystem: {
        readFile: async (p: string) =>
          p in files
            ? { success: true, data: files[p] }
            : { success: false, error: { message: 'ENOENT' } },
      },
    } as never);
    return parser;
  }

  it('parses a readable file and errors on a missing one', async () => {
    const xml =
      '<RemoteSiteSetting xmlns="http://soap.sforce.com/2006/04/metadata"><url>https://x.com</url></RemoteSiteSetting>';
    const files = { '/p/R.remoteSite-meta.xml': xml };
    const data = await parserWith(files).parse('/p/R.remoteSite-meta.xml', {} as never);
    expect(data.metadataTypeLabel).toBe('Remote Site Setting');
    await expect(
      parserWith({}).parse('/p/Gone.remoteSite-meta.xml', {} as never)
    ).rejects.toBeDefined();
  });
});

describe('KeyValueTableParser telemetry', () => {
  const NS = 'xmlns="http://soap.sforce.com/2006/04/metadata"';

  function run(files: Record<string, string>, path: string) {
    const parser = new KeyValueTableParser();
    const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
    const telemetry = {
      sendEvent: jest.fn(),
      withSpan: async (_n: string, fn: (s: unknown) => unknown) => fn({ setAttribute: jest.fn() }),
    };
    parser.setPlatformContext({
      logger: { createChild: () => logger },
      telemetry: { createChild: () => telemetry },
      fileSystem: {
        readFile: async (p: string) =>
          p in files
            ? { success: true, data: files[p] }
            : { success: false, error: { message: 'ENOENT' } },
      },
    } as never);
    return { result: parser.parse(path, {} as never), telemetry, logger };
  }

  it('sends a known metadataType as-is', async () => {
    const p = '/p/R.remoteSite-meta.xml';
    const xml = `<RemoteSiteSetting ${NS}><url>https://x.com</url></RemoteSiteSetting>`;
    const { result, telemetry } = run({ [p]: xml }, p);
    await result;
    expect(telemetry.sendEvent).toHaveBeenCalledWith(
      'keyvaluetable.parse_complete',
      { pluginId: 'keyvaluetable', metadataType: 'RemoteSiteSetting' },
      { entryCount: 1, listRowCount: 0 }
    );
  });

  it('replaces an unrecognised root element with unknown in events and logs', async () => {
    const p = '/p/R.remoteSite-meta.xml';
    const xml = `<Acme_Secret_Project ${NS}><url>https://x.com</url></Acme_Secret_Project>`;
    const { result, telemetry, logger } = run({ [p]: xml }, p);
    const data = await result;
    expect(data.metadataType).toBe('Acme_Secret_Project');
    expect(JSON.stringify(telemetry.sendEvent.mock.calls)).not.toContain('Acme_Secret_Project');
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain('Acme_Secret_Project');
    expect(telemetry.sendEvent.mock.calls[0][1]).toMatchObject({ metadataType: 'unknown' });
  });

  it('sends parse_incomplete for a file with no entries or rows', async () => {
    const p = '/p/W.webLink-meta.xml';
    const { result, telemetry, logger } = run({ [p]: `<WebLink ${NS}/>` }, p);
    await result;
    expect(telemetry.sendEvent).toHaveBeenCalledWith(
      'keyvaluetable.parse_incomplete',
      { pluginId: 'keyvaluetable', metadataType: 'WebLink', reason: 'no_entries' },
      { entryCount: 0, listRowCount: 0 }
    );
    expect(logger.warn).toHaveBeenCalled();
  });

  it('does not send parse_incomplete for a populated file', async () => {
    const p = '/p/R.remoteSite-meta.xml';
    const xml = `<RemoteSiteSetting ${NS}><url>https://x.com</url></RemoteSiteSetting>`;
    const { result, telemetry } = run({ [p]: xml }, p);
    await result;
    const names = telemetry.sendEvent.mock.calls.map((c: unknown[]) => c[0]);
    expect(names).not.toContain('keyvaluetable.parse_incomplete');
  });

  it.each([
    ['read_failed', {}, '/p/Gone.remoteSite-meta.xml'],
    ['parse_failed', { '/p/Bad.remoteSite-meta.xml': '<a>text</a>' }, '/p/Bad.remoteSite-meta.xml'],
  ])('sends a fixed %s reason on parse_error', async (reason, files, path) => {
    const { result, telemetry } = run(files, path);
    await expect(result).rejects.toBeDefined();
    expect(telemetry.sendEvent).toHaveBeenCalledWith(
      'keyvaluetable.parse_error',
      { pluginId: 'keyvaluetable', reason },
      {}
    );
    expect(JSON.stringify(telemetry.sendEvent.mock.calls)).not.toContain('ENOENT');
  });
});

describe('KeyValueTableParser structure edge cases', () => {
  const NS = 'xmlns="http://soap.sforce.com/2006/04/metadata"';
  const w = (root: string, body: string) => `<${root} ${NS}>${body}</${root}>`;

  it('keeps the text of an element that also has attributes', () => {
    const data = transform(
      w('WebLink', '<url xml:lang="en">https://x</url>'),
      '/p/W.webLink-meta.xml'
    );
    expect(data.entries).toEqual([{ key: 'url', value: 'https://x' }]);
  });

  it('keeps attribute-bearing text inside a tree', () => {
    const data = transform(
      w('CustomTab', '<a><b xml:lang="en">hi</b><c><d>1</d></c></a>'),
      '/p/T.tab-meta.xml'
    );
    expect(data.trees![0].nodes[0].children?.[0]).toEqual({ key: 'b', value: 'hi' });
  });

  it('turns an un-specced repeated element into a table', () => {
    const data = transform(
      w(
        'Profile',
        '<categoryGroupVisibilities><dataCategoryGroup>A</dataCategoryGroup><visibility>ALL</visibility></categoryGroupVisibilities>' +
          '<categoryGroupVisibilities><dataCategoryGroup>B</dataCategoryGroup><visibility>NONE</visibility></categoryGroupVisibilities>'
      ),
      '/p/P.profile-meta.xml'
    );
    expect(data.entries).toEqual([]);
    expect(data.lists).toEqual([
      {
        title: 'Category Group Visibilities',
        columns: ['Data Category Group', 'Visibility'],
        rows: [
          ['A', 'ALL'],
          ['B', 'NONE'],
        ],
      },
    ]);
  });

  it('collects rows from every sharedTo block', () => {
    const data = transform(
      w('ListView', '<sharedTo><role>A</role></sharedTo><sharedTo><role>B</role></sharedTo>'),
      '/p/L.listView-meta.xml'
    );
    expect(data.lists[0]).toEqual({
      title: 'Shared To',
      columns: ['Role'],
      rows: [['A'], ['B']],
    });
  });

  it('drops a section whose only item is empty', () => {
    const data = transform(w('CustomMetadata', '<label>x</label><values/>'), '/p/x.md-meta.xml');
    expect(data.lists).toEqual([]);
  });

  it('keeps a single plain value as an entry, not a one-cell table', () => {
    const data = transform(w('CustomMetadata', '<values>plain</values>'), '/p/x.md-meta.xml');
    expect(data.lists).toEqual([]);
    expect(data.entries).toEqual([{ key: 'values', value: 'plain' }]);
  });

  it('keeps an element’s own fields at the depth limit and flags it truncated', () => {
    let nested = '<leaf>x</leaf>';
    for (let i = 0; i < 40; i++) {
      nested = `<step><name>n${i}</name>${nested}</step>`;
    }
    const data = transform(w('CustomTab', `<block>${nested}</block>`), '/p/T.tab-meta.xml');
    const find = (nodes: NonNullable<KeyValueTableData['trees']>[0]['nodes']): unknown[] =>
      nodes.flatMap((n) => (n.truncated ? [n] : find(n.children ?? [])));
    const [cut] = find(data.trees![0].nodes) as Array<{
      children?: Array<{ key: string }>;
    }>;
    expect(cut.children?.some((c) => c.key === 'name')).toBe(true);
    expect(cut.children?.some((c) => c.key === 'step')).toBe(false);
  });

  it('reports a self-closed supported root as empty, not unsupported', () => {
    const data = transform(
      '<WebLink xmlns="http://soap.sforce.com/2006/04/metadata"/>',
      '/p/W.webLink-meta.xml'
    );
    expect(data.metadataType).toBe('WebLink');
    expect(data.entries).toEqual([]);
  });

  it('shows nested elements of a list cell instead of a dash', () => {
    const data = transform(
      w('CustomLabels', '<labels><fullName>a</fullName><value><x>1</x></value></labels>'),
      '/p/L.labels-meta.xml'
    );
    expect(JSON.stringify(data.trees)).toContain('"x"');
  });

  it('keeps an attribute-plus-text element at the depth limit as a field', () => {
    const deep = (n: number): string =>
      n === 0
        ? '<url xml:lang="en">https://x</url>'
        : `<step><name>s${n}</name>${deep(n - 1)}</step>`;
    const data = transform(w('Profile', `<chain>${deep(12)}</chain>`), '/p/P.profile-meta.xml');
    expect(JSON.stringify(data.trees)).toContain('"truncated":true');
  });

  it('decodes numeric character references once', () => {
    expect(decodeEntities('&#39;a&#x26;b &amp;lt; &#99999999;')).toBe("'a&b &lt; &#99999999;");
  });

  it('keeps an empty sharedTo child as a row (shared with all internal users)', () => {
    const data = transform(
      w('ListView', '<sharedTo><allInternalUsers></allInternalUsers></sharedTo>'),
      '/p/L.listView-meta.xml'
    );
    expect(data.lists[0].rows).toEqual([['All Internal Users', '']]);
  });

  it('renders one repeated element the same with one occurrence as with two', () => {
    const one =
      '<profileActionOverrides><actionName>View</actionName><type>Default</type></profileActionOverrides>';
    const a = transform(w('Profile', one), '/p/P.profile-meta.xml');
    const b = transform(w('Profile', one + one), '/p/P.profile-meta.xml');
    expect(a.lists[0].columns).toEqual(b.lists[0].columns);
    expect(a.lists[0].rows).toEqual([['View', 'Default']]);
    expect(b.lists[0].rows).toHaveLength(2);
  });

  it("lists a compact layout's fields as a table", () => {
    const data = transform(
      w('CompactLayout', '<fullName>C</fullName><fields>Name</fields><fields>Price__c</fields>'),
      '/p/C.compactLayout-meta.xml'
    );
    expect(data.lists).toEqual([
      { title: 'Fields', columns: ['Fields'], rows: [['Name'], ['Price__c']] },
    ]);
  });

  it('lists a shared-to object with many different children one per row', () => {
    const data = transform(
      w(
        'ListView',
        '<sharedTo><allInternalUsers>true</allInternalUsers><group>G</group><role>R</role><roleAndSubordinates>R</roleAndSubordinates><roleAndSubordinatesInternal>R</roleAndSubordinatesInternal></sharedTo>'
      ),
      '/p/L.listView-meta.xml'
    );
    expect(data.lists[0].columns).toEqual(['Field', 'Value']);
    expect(data.lists[0].rows).toHaveLength(5);
  });

  it('shows a wide single object of plain fields as a Field / Value table', () => {
    const days = ['monday', 'tuesday', 'wednesday', 'thursday'];
    const body = days.map((d) => `<${d}Start>480</${d}Start><${d}End>1020</${d}End>`).join('');
    const data = transform(
      w('Profile', `<loginHours>${body}<fridayStart/></loginHours>`),
      '/p/P.profile-meta.xml'
    );
    expect(data.entries).toEqual([]);
    expect(data.lists).toHaveLength(1);
    expect(data.lists[0].title).toBe('Login Hours');
    expect(data.lists[0].columns).toEqual(['Field', 'Value']);
    expect(data.lists[0].rows[0]).toEqual(['Monday Start', '480']);
    expect(data.lists[0].rows).toContainEqual(['Friday Start', '']);
  });
});
