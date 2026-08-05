/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  IPlatformContext,
  ILogger,
  VersionInfo,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';

import { PermissionSetParser } from '../PermissionSetParser';

function createMockLogger(): jest.Mocked<ILogger> {
  const child = {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    success: jest.fn(),
    log: jest.fn(),
    setLevel: jest.fn(),
    getLevel: jest.fn(),
    createChild: jest.fn(),
  } as unknown as jest.Mocked<ILogger>;

  return {
    ...child,
    createChild: jest.fn().mockReturnValue(child),
  } as unknown as jest.Mocked<ILogger>;
}

function createMockContext(readResult: {
  success: boolean;
  data?: string;
  error?: { message: string };
}): IPlatformContext {
  return {
    logger: createMockLogger(),
    fileSystem: {
      readFile: jest.fn().mockResolvedValue(readResult),
      basename: (p: string) => p.split('/').pop() ?? p,
    },
  } as unknown as IPlatformContext;
}

const VERSION: VersionInfo = {} as VersionInfo;

const SAMPLE_PS = `<?xml version="1.0" encoding="UTF-8"?>
<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata">
  <label>Sales Manager</label>
  <description>Grants for the sales manager role</description>
  <license>Salesforce</license>
  <hasActivationRequired>false</hasActivationRequired>
  <objectPermissions>
    <object>Account</object>
    <allowRead>true</allowRead>
    <allowCreate>true</allowCreate>
    <allowEdit>true</allowEdit>
    <allowDelete>false</allowDelete>
    <viewAllRecords>false</viewAllRecords>
    <viewAllFields>true</viewAllFields>
    <modifyAllRecords>false</modifyAllRecords>
  </objectPermissions>
  <fieldPermissions>
    <field>Account.Industry</field>
    <readable>true</readable>
    <editable>false</editable>
  </fieldPermissions>
  <userPermissions>
    <name>ViewSetup</name>
    <enabled>true</enabled>
  </userPermissions>
  <classAccesses>
    <apexClass>AccountService</apexClass>
    <enabled>true</enabled>
  </classAccesses>
  <pageAccesses>
    <apexPage>AccountView</apexPage>
    <enabled>true</enabled>
  </pageAccesses>
  <customPermissions>
    <name>ApproveDeals</name>
    <enabled>true</enabled>
  </customPermissions>
  <flowAccesses>
    <flow>Onboarding</flow>
    <enabled>true</enabled>
  </flowAccesses>
  <tabSettings>
    <tab>Account</tab>
    <visibility>DefaultOn</visibility>
  </tabSettings>
  <applicationVisibilities>
    <application>Sales</application>
    <visible>true</visible>
    <default>true</default>
  </applicationVisibilities>
  <recordTypeVisibilities>
    <recordType>Account.Partner</recordType>
    <visible>true</visible>
    <default>false</default>
  </recordTypeVisibilities>
</PermissionSet>`;

/** A permission set with two object permissions to verify array handling + sorting. */
const MULTI_OBJECT_PS = `<?xml version="1.0" encoding="UTF-8"?>
<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata">
  <label>Multi</label>
  <objectPermissions>
    <object>Contact</object>
    <allowRead>true</allowRead>
  </objectPermissions>
  <objectPermissions>
    <object>Account</object>
    <allowRead>true</allowRead>
  </objectPermissions>
</PermissionSet>`;

describe('PermissionSetParser', () => {
  it('parses a permission set into PermissionSetData', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_PS }));

    const data = await parser.parse('/tmp/Sales_Manager.permissionset-meta.xml', VERSION);

    expect(data.apiName).toBe('Sales_Manager');
    expect(data.label).toBe('Sales Manager');
    expect(data.description).toBe('Grants for the sales manager role');
    expect(data.license).toBe('Salesforce');
    expect(data.hasActivationRequired).toBe(false);
    expect(data.isGroup).toBe(false);
  });

  it('maps object permission CRUD flags to booleans', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_PS }));

    const data = await parser.parse('/tmp/Sales_Manager.permissionset-meta.xml', VERSION);

    expect(data.objectPermissions).toHaveLength(1);
    const account = data.objectPermissions[0];
    expect(account.object).toBe('Account');
    expect(account.allowRead).toBe(true);
    expect(account.allowCreate).toBe(true);
    expect(account.allowEdit).toBe(true);
    expect(account.allowDelete).toBe(false);
    expect(account.viewAllRecords).toBe(false);
    expect(account.viewAllFields).toBe(true);
    expect(account.modifyAllRecords).toBe(false);
  });

  it('splits field permissions into object + fieldName', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_PS }));

    const data = await parser.parse('/tmp/Sales_Manager.permissionset-meta.xml', VERSION);

    expect(data.fieldPermissions).toHaveLength(1);
    const fp = data.fieldPermissions[0];
    expect(fp.field).toBe('Account.Industry');
    expect(fp.object).toBe('Account');
    expect(fp.fieldName).toBe('Industry');
    expect(fp.readable).toBe(true);
    expect(fp.editable).toBe(false);
  });

  it('parses all named-access categories', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_PS }));

    const data = await parser.parse('/tmp/Sales_Manager.permissionset-meta.xml', VERSION);

    expect(data.userPermissions).toEqual([{ name: 'ViewSetup', enabled: true }]);
    expect(data.apexClassAccesses).toEqual([{ name: 'AccountService', enabled: true }]);
    expect(data.apexPageAccesses).toEqual([{ name: 'AccountView', enabled: true }]);
    expect(data.customPermissions).toEqual([{ name: 'ApproveDeals', enabled: true }]);
    expect(data.flowAccesses).toEqual([{ name: 'Onboarding', enabled: true }]);
    expect(data.tabSettings).toEqual([{ tab: 'Account', visibility: 'DefaultOn' }]);
    expect(data.applicationVisibilities).toEqual([
      { application: 'Sales', visible: true, default: true },
    ]);
    expect(data.recordTypeVisibilities).toEqual([
      { recordType: 'Account.Partner', visible: true, default: false },
    ]);
  });

  it('computes headline counts in metadata', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_PS }));

    const data = await parser.parse('/tmp/Sales_Manager.permissionset-meta.xml', VERSION);

    expect(data.metadata.objectCount).toBe(1);
    expect(data.metadata.fieldCount).toBe(1);
    expect(data.metadata.userPermissionCount).toBe(1);
    expect(data.metadata.apexClassCount).toBe(1);
    expect(data.metadata.apexPageCount).toBe(1);
    expect(data.metadata.customPermissionCount).toBe(1);
    expect(data.metadata.flowCount).toBe(1);
    expect(data.metadata.tabCount).toBe(1);
    expect(data.metadata.appCount).toBe(1);
    expect(data.metadata.recordTypeCount).toBe(1);
  });

  it('handles repeated elements as arrays and sorts them', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: MULTI_OBJECT_PS }));

    const data = await parser.parse('/tmp/Multi.permissionset-meta.xml', VERSION);

    expect(data.objectPermissions.map((o) => o.object)).toEqual(['Account', 'Contact']);
  });

  it('recognizes permission set groups', async () => {
    const groupXml = `<?xml version="1.0" encoding="UTF-8"?>
<PermissionSetGroup xmlns="http://soap.sforce.com/2006/04/metadata">
  <label>Bundle</label>
</PermissionSetGroup>`;
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: groupXml }));

    const data = await parser.parse('/tmp/Bundle.permissionsetgroup-meta.xml', VERSION);

    expect(data.isGroup).toBe(true);
    expect(data.apiName).toBe('Bundle');
    expect(data.label).toBe('Bundle');
  });

  it('derives the API name from the MDAPI (.permissionset) format too', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_PS }));

    const data = await parser.parse('/tmp/sfdc_a360_data_extract.permissionset', VERSION);

    expect(data.apiName).toBe('sfdc_a360_data_extract');
  });

  it('falls back to the API name when no label is present', async () => {
    const noLabel = `<?xml version="1.0" encoding="UTF-8"?>
<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata"></PermissionSet>`;
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: noLabel }));

    const data = await parser.parse('/tmp/No_Label.permissionset-meta.xml', VERSION);

    expect(data.label).toBe('No_Label');
    expect(data.objectPermissions).toEqual([]);
  });

  it('exposes the label via extractMetadataInfo', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_PS }));

    const data = await parser.parse('/tmp/Sales_Manager.permissionset-meta.xml', VERSION);
    expect(parser.extractMetadataInfo(data)).toEqual({ label: 'Sales Manager' });
  });

  it('warns when a permission set grants nothing', async () => {
    const empty = `<?xml version="1.0" encoding="UTF-8"?>
<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata">
  <label>Empty</label>
</PermissionSet>`;
    const parser = new PermissionSetParser();
    parser.setPlatformContext(createMockContext({ success: true, data: empty }));

    const data = await parser.parse('/tmp/Empty.permissionset-meta.xml', VERSION);
    const result = parser.validate?.(data);
    expect(result?.valid).toBe(true);
    expect(result?.warnings.length).toBeGreaterThan(0);
  });

  it('throws a Configuration error when not initialized', async () => {
    const parser = new PermissionSetParser();
    await expect(parser.parse('/tmp/x.permissionset-meta.xml', VERSION)).rejects.toMatchObject({
      category: ErrorCategory.Configuration,
    });
  });

  it('throws a Dependency error when the file cannot be read', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(
      createMockContext({ success: false, error: { message: 'not found' } })
    );
    await expect(parser.parse('/tmp/x.permissionset-meta.xml', VERSION)).rejects.toMatchObject({
      category: ErrorCategory.Dependency,
    });
  });

  it('throws a Parsing error when the root element is missing', async () => {
    const parser = new PermissionSetParser();
    parser.setPlatformContext(
      createMockContext({ success: true, data: '<?xml version="1.0"?><Other></Other>' })
    );
    await expect(parser.parse('/tmp/x.permissionset-meta.xml', VERSION)).rejects.toMatchObject({
      category: ErrorCategory.Parsing,
    });
  });
});
