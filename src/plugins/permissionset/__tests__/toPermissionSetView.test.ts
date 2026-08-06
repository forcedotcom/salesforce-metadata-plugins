/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { PermissionSetData } from '../types/PermissionSetData';
import { toPermissionSetView } from '../ui/components/PermissionSetPanel/toPermissionSetView';

/**
 * Build a PermissionSetData fixture with sensible empties, allowing tests to
 * override just the slices they exercise. Keeps individual test bodies focused
 * on the mapping under test rather than plumbing the 18 array fields each time.
 */
function makeData(partial: Partial<PermissionSetData> = {}): PermissionSetData {
  return {
    apiName: 'Sales_Manager',
    label: 'Sales Manager',
    description: 'desc',
    license: 'Salesforce',
    hasActivationRequired: false,
    objectPermissions: [],
    fieldPermissions: [],
    userPermissions: [],
    apexClassAccesses: [],
    apexPageAccesses: [],
    customPermissions: [],
    flowAccesses: [],
    tabSettings: [],
    applicationVisibilities: [],
    recordTypeVisibilities: [],
    customMetadataTypeAccesses: [],
    customSettingAccesses: [],
    externalDataSourceAccesses: [],
    externalCredentialPrincipalAccesses: [],
    agentAccesses: [],
    servicePresenceStatusAccesses: [],
    genComputingSummaryDefAccesses: [],
    emailRoutingAddressAccesses: [],
    metadata: {
      parsedAt: '2026-08-06T00:00:00.000Z',
      objectCount: 0,
      fieldCount: 0,
      userPermissionCount: 0,
      apexClassCount: 0,
      apexPageCount: 0,
      customPermissionCount: 0,
      flowCount: 0,
      tabCount: 0,
      appCount: 0,
      recordTypeCount: 0,
      customMetadataTypeCount: 0,
      customSettingCount: 0,
      externalDataSourceCount: 0,
      externalCredentialPrincipalCount: 0,
      agentCount: 0,
      servicePresenceStatusCount: 0,
      genComputingSummaryDefCount: 0,
      emailRoutingAddressCount: 0,
    },
    ...partial,
  };
}

describe('toPermissionSetView', () => {
  it('passes overview scalars through unchanged', () => {
    const view = toPermissionSetView(
      makeData({
        label: 'Sales Manager',
        apiName: 'Sales_Manager',
        description: 'Grants for the sales manager role',
        license: 'Salesforce',
        hasActivationRequired: true,
      })
    );
    expect(view.label).toBe('Sales Manager');
    expect(view.apiName).toBe('Sales_Manager');
    expect(view.description).toBe('Grants for the sales manager role');
    expect(view.license).toBe('Salesforce');
    expect(view.hasActivationRequired).toBe(true);
  });

  it('renames CRUD fields to the panel shape (allowRead → read, etc.)', () => {
    const view = toPermissionSetView(
      makeData({
        objectPermissions: [
          {
            object: 'Account',
            allowRead: true,
            allowCreate: true,
            allowEdit: false,
            allowDelete: false,
            viewAllRecords: true,
            viewAllFields: false,
            modifyAllRecords: true,
          },
        ],
      })
    );
    expect(view.objectPermissions).toEqual([
      {
        object: 'Account',
        create: true,
        read: true,
        edit: false,
        del: false,
        viewAll: true,
        viewAllFields: false,
        modifyAll: true,
      },
    ]);
  });

  it('maps apexPageAccesses to pageAccesses (panel section key)', () => {
    // The XML element is `<pageAccesses>` but the parser field is
    // `apexPageAccesses`; the panel expects `pageAccesses`. Guard against
    // regressions in this rename by asserting both direction and content.
    const view = toPermissionSetView(
      makeData({
        apexPageAccesses: [
          { name: 'AccountView', enabled: true },
          { name: 'BrokerView', enabled: false },
        ],
      })
    );
    expect(view.pageAccesses).toEqual([
      { name: 'AccountView', enabled: true },
      { name: 'BrokerView', enabled: false },
    ]);
  });

  it('projects applicationVisibilities.application → name and .visible → enabled', () => {
    const view = toPermissionSetView(
      makeData({
        applicationVisibilities: [
          { application: 'Sales', visible: true, default: true },
          { application: 'Service', visible: false, default: false },
        ],
      })
    );
    expect(view.applicationVisibilities).toEqual([
      { name: 'Sales', enabled: true },
      { name: 'Service', enabled: false },
    ]);
  });

  it('projects recordTypeVisibilities.recordType → name and .visible → enabled', () => {
    const view = toPermissionSetView(
      makeData({
        recordTypeVisibilities: [
          { recordType: 'Account.Partner', visible: true, default: false },
          { recordType: 'Account.Customer', visible: false, default: false },
        ],
      })
    );
    expect(view.recordTypeVisibilities).toEqual([
      { name: 'Account.Partner', enabled: true },
      { name: 'Account.Customer', enabled: false },
    ]);
  });

  it('preserves field permissions verbatim (no split)', () => {
    const view = toPermissionSetView(
      makeData({
        fieldPermissions: [{ field: 'Account.Industry', readable: true, editable: false }],
      })
    );
    expect(view.fieldPermissions).toEqual([
      { field: 'Account.Industry', readable: true, editable: false },
    ]);
  });

  it('produces a fresh view object on each call (no cached identity)', () => {
    // The WeakMap cache was removed for simplicity — every call now allocates.
    // Locking that in a test means a future re-introduction of the cache is a
    // deliberate change that has to break this test, not a silent regression.
    const data = makeData();
    const a = toPermissionSetView(data);
    const b = toPermissionSetView(data);
    expect(a).not.toBe(b);
    expect(a).toEqual(b);
  });
});
