/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  splitFieldName,
  friendlyPermissionName,
  flsTicks,
} from '../ui/components/PermissionSetPanel/helpers';

describe('splitFieldName', () => {
  it('splits Object.Field into its two parts', () => {
    expect(splitFieldName('Account.Industry')).toEqual({ object: 'Account', field: 'Industry' });
  });

  it('splits on the FIRST dot only, so package-namespaced fields stay intact', () => {
    // Namespaced custom fields (ns__Custom__c) don't contain dots themselves,
    // but a custom object with a dotted qualifier keeps everything after the
    // first dot as the field portion.
    expect(splitFieldName('Account.Extra.Nested__c')).toEqual({
      object: 'Account',
      field: 'Extra.Nested__c',
    });
  });

  it('falls back to a placeholder object when the value is undotted', () => {
    // Reflects the "malformed input" fallback — the parser now skips these,
    // but the helper still needs a defined shape for legacy callers.
    expect(splitFieldName('Industry')).toEqual({ object: '—', field: 'Industry' });
  });
});

describe('friendlyPermissionName', () => {
  it('prefers the curated map for common permissions', () => {
    expect(friendlyPermissionName('ApiEnabled')).toBe('API Enabled');
    expect(friendlyPermissionName('ViewAllData')).toBe('View All Data');
    expect(friendlyPermissionName('ManageProfilesPermissionsets')).toBe(
      'Manage Profiles and Permission Sets'
    );
  });

  it('de-camelCases unmapped names', () => {
    expect(friendlyPermissionName('ViewAllActivities')).toBe('View All Activities');
    expect(friendlyPermissionName('EditPublicReports')).toBe('Edit Public Reports');
  });

  it("strips a leading 'Permissions' prefix (SObject-field form)", () => {
    expect(friendlyPermissionName('PermissionsViewSetup')).toBe('View Setup');
  });

  it('leaves single-word names alone', () => {
    expect(friendlyPermissionName('Foo')).toBe('Foo');
  });

  it('falls back to the raw name for an empty result', () => {
    // `Permissions` alone would strip to '' — the guard returns the original
    // so nothing renders as a blank row.
    expect(friendlyPermissionName('Permissions')).toBe('Permissions');
  });
});

describe('flsTicks', () => {
  it('places Read/Edit in slots 1 and 2 and blanks the rest', () => {
    expect(flsTicks(true, false)).toEqual([null, true, false, null, null, null, null]);
    expect(flsTicks(false, true)).toEqual([null, false, true, null, null, null, null]);
  });
});
