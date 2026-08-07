/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// The hook uses `useMemo` purely as a caching wrapper around a pure derivation.
// Stubbing `useMemo` to run its factory eagerly lets us exercise the derivation
// as an ordinary function — no react-dom / react renderer needed just to reach
// pure logic. Kept scoped to this file so no other test's react usage changes.
jest.mock('react', () => ({
  useMemo: <T>(fn: () => T): T => fn(),
}));

import {
  useObjectRows,
  objectRowMatches,
  objectRowMatchesLower,
  objectGrantWords,
  fieldGrantWords,
} from '../ui/components/PermissionSetPanel/objectRows';
import type { PermissionSetView } from '../ui/components/PermissionSetPanel/permissionset-types';

function makeView(partial: Partial<PermissionSetView> = {}): PermissionSetView {
  return {
    objectPermissions: [],
    fieldPermissions: [],
    apexClassAccesses: [],
    pageAccesses: [],
    tabSettings: [],
    recordTypeVisibilities: [],
    userPermissions: [],
    customPermissions: [],
    applicationVisibilities: [],
    customMetadataTypeAccesses: [],
    customSettingAccesses: [],
    externalDataSourceAccesses: [],
    externalCredentialPrincipalAccesses: [],
    flowAccesses: [],
    agentAccesses: [],
    servicePresenceStatusAccesses: [],
    genComputingSummaryDefAccesses: [],
    emailRoutingAddressAccesses: [],
    ...partial,
  };
}

const OBJECT = {
  object: 'Account',
  create: true,
  read: true,
  edit: false,
  del: false,
  viewAll: false,
  viewAllFields: false,
  modifyAll: false,
} as const;

describe('useObjectRows', () => {
  it('returns empty arrays when there is no data', () => {
    // Guards the panel's first-render path — a missing view should surface
    // as empty sections rather than crashing when destructuring.
    const result = useObjectRows(undefined);
    expect(result.objectRows).toEqual([]);
  });

  it('folds fields, record types, and the object tab onto their object row', () => {
    const view = makeView({
      objectPermissions: [{ ...OBJECT }],
      fieldPermissions: [
        { field: 'Account.Industry', readable: true, editable: false },
        { field: 'Account.Rating', readable: true, editable: true },
      ],
      recordTypeVisibilities: [
        { name: 'Account.Partner', enabled: true },
        { name: 'Account.Customer', enabled: false },
      ],
      tabSettings: [{ tab: 'standard-Account', visibility: 'DefaultOn' }],
    });
    const { objectRows } = useObjectRows(view);
    expect(objectRows).toHaveLength(1);
    const [row] = objectRows;
    expect(row.object).toBe('Account');
    expect(row.synthetic).toBe(false);
    expect(row.fields.map((f) => f.field)).toEqual(['Industry', 'Rating']);
    expect(row.recordTypes.map((r) => r.name)).toEqual(['Partner', 'Customer']);
    expect(row.recordTypes[0].visibilityLower).toBe('visible');
    expect(row.recordTypes[1].visibilityLower).toBe('hidden');
    expect(row.tabVisibility).toBe('DefaultOn');
  });

  it('strips the "standard-" prefix so a standard-tab matches its object', () => {
    const view = makeView({
      objectPermissions: [{ ...OBJECT, object: 'Opportunity' }],
      tabSettings: [{ tab: 'standard-Opportunity', visibility: 'DefaultOn' }],
    });
    const { objectRows } = useObjectRows(view);
    expect(objectRows[0].tabVisibility).toBe('DefaultOn');
  });

  it('leaves custom-object tabs as-is (no "standard-" prefix to strip)', () => {
    const view = makeView({
      objectPermissions: [{ ...OBJECT, object: 'Space_Station__c' }],
      tabSettings: [{ tab: 'Space_Station__c', visibility: 'DefaultOn' }],
    });
    const { objectRows } = useObjectRows(view);
    expect(objectRows[0].tabVisibility).toBe('DefaultOn');
  });

  it('mints a synthetic row for objects that only appear via fields or record types', () => {
    // Field-level and record-type grants are inherently object-scoped, so a
    // permission set that grants them without an objectPermissions row still
    // conceptually covers that object — the synthetic row surfaces it in the
    // audit rather than dropping the grants under an orphan bucket.
    const view = makeView({
      objectPermissions: [],
      fieldPermissions: [{ field: 'Contact.Email', readable: true, editable: false }],
      recordTypeVisibilities: [{ name: 'Contact.Consumer', enabled: true }],
    });
    const { objectRows } = useObjectRows(view);
    expect(objectRows).toHaveLength(1);
    const [row] = objectRows;
    expect(row.object).toBe('Contact');
    expect(row.synthetic).toBe(true);
    // Synthetic rows have all CRUD flags off — the row represents "no object
    // permission, but nested grants exist" and the UI renders CRUD dashed.
    expect(row.create).toBe(false);
    expect(row.read).toBe(false);
    expect(row.edit).toBe(false);
    expect(row.del).toBe(false);
    expect(row.fields.map((f) => f.field)).toEqual(['Email']);
    expect(row.recordTypes.map((r) => r.name)).toEqual(['Consumer']);
  });

  it('mints a synthetic row for a tab with no matching object (VF-page / web tab)', () => {
    // Tab settings can point at VF pages / web tabs that have no backing
    // SObject. Rather than a parallel "Other Tabs" bucket, these mint a
    // synthetic Object Settings row so the tab still sits under a single
    // "Object" column with dashed CRUD/View All and its visibility folded
    // into the row's Tab Settings subgroup.
    const view = makeView({
      objectPermissions: [{ ...OBJECT }],
      tabSettings: [{ tab: 'MyVFPageTab', visibility: 'DefaultOn' }],
    });
    const { objectRows } = useObjectRows(view);
    expect(objectRows).toHaveLength(2);
    expect(objectRows[0].object).toBe('Account');
    expect(objectRows[0].tabVisibility).toBeUndefined();
    const synthetic = objectRows[1];
    expect(synthetic.object).toBe('MyVFPageTab');
    expect(synthetic.synthetic).toBe(true);
    expect(synthetic.tabVisibility).toBe('DefaultOn');
    expect(synthetic.create).toBe(false);
    expect(synthetic.read).toBe(false);
    expect(synthetic.edit).toBe(false);
    expect(synthetic.del).toBe(false);
    expect(synthetic.viewAll).toBe(false);
    expect(synthetic.modifyAll).toBe(false);
    expect(synthetic.viewAllFields).toBe(false);
  });

  it('precomputes lowercased helpers and a single searchHaystack per row', () => {
    // The panel's search filter does one `indexOf` per row per keystroke —
    // this guards the perf property (H1) rather than a UI behavior.
    const view = makeView({
      objectPermissions: [{ ...OBJECT }],
      fieldPermissions: [{ field: 'Account.Industry', readable: true, editable: false }],
      recordTypeVisibilities: [{ name: 'Account.Partner', enabled: true }],
      tabSettings: [{ tab: 'standard-Account', visibility: 'DefaultOn' }],
    });
    const [row] = useObjectRows(view).objectRows;
    expect(row.objectLower).toBe('account');
    expect(row.grantWordsLower).toContain('create');
    expect(row.grantWordsLower).toContain('read');
    // Every lowercase part is present in the concatenated haystack.
    expect(row.searchHaystack).toContain('account');
    expect(row.searchHaystack).toContain('industry');
    expect(row.searchHaystack).toContain('account.industry');
    expect(row.searchHaystack).toContain('partner');
    expect(row.searchHaystack).toContain('visible');
    expect(row.searchHaystack).toContain('defaulton');
  });

  it('skips the placeholder object when it appears via an undotted field', () => {
    // splitFieldName returns { object: '—' } for undotted values as a legacy
    // fallback. `useObjectRows` must not mint a synthetic row for the em-dash
    // sentinel — that would render a phantom "—" object in the UI.
    const view = makeView({
      // Force the sentinel path — real parser filters this out, but the
      // adapter/hook must be defensive against upstream changes.
      fieldPermissions: [{ field: 'Industry', readable: true, editable: false }],
    });
    const { objectRows } = useObjectRows(view);
    expect(objectRows.every((r) => r.object !== '—')).toBe(true);
  });
});

describe('objectGrantWords', () => {
  it('emits a token per enabled CRUD/view/modify flag', () => {
    expect(
      objectGrantWords({
        object: 'Account',
        create: true,
        read: true,
        edit: true,
        del: true,
        viewAll: true,
        viewAllFields: true,
        modifyAll: true,
      })
    ).toBe('create read edit update delete view all view all fields modify all');
  });

  it('emits nothing when every flag is off (fully-dashed row)', () => {
    expect(
      objectGrantWords({
        object: 'Account',
        create: false,
        read: false,
        edit: false,
        del: false,
        viewAll: false,
        viewAllFields: false,
        modifyAll: false,
      })
    ).toBe('');
  });

  it('emits both "edit" and "update" for an editable grant so either query hits', () => {
    // Users searching "update" expect edit rows to hit — the extra alias is
    // deliberate. Guard against a well-meaning refactor dropping the alias.
    const words = objectGrantWords({
      object: 'Account',
      create: false,
      read: false,
      edit: true,
      del: false,
      viewAll: false,
      viewAllFields: false,
      modifyAll: false,
    });
    expect(words).toContain('edit');
    expect(words).toContain('update');
  });
});

describe('fieldGrantWords', () => {
  it('emits "read" for readable and "edit update" for editable', () => {
    expect(fieldGrantWords({ field: 'X', readable: true, editable: true })).toBe(
      'read edit update'
    );
    expect(fieldGrantWords({ field: 'X', readable: true, editable: false })).toBe('read');
    expect(fieldGrantWords({ field: 'X', readable: false, editable: false })).toBe('');
  });
});

describe('objectRowMatchesLower', () => {
  const view = makeView({
    objectPermissions: [{ ...OBJECT }],
    fieldPermissions: [{ field: 'Account.Industry', readable: true, editable: false }],
  });
  const [row] = useObjectRows(view).objectRows;

  it('returns true for an empty needle (search-off state)', () => {
    expect(objectRowMatchesLower(row, '')).toBe(true);
  });

  it('matches the object name', () => {
    expect(objectRowMatchesLower(row, 'account')).toBe(true);
  });

  it('matches a nested field name', () => {
    expect(objectRowMatchesLower(row, 'industry')).toBe(true);
  });

  it('matches a grant word (read/create/etc.)', () => {
    expect(objectRowMatchesLower(row, 'create')).toBe(true);
  });

  it('returns false when nothing in the haystack matches', () => {
    expect(objectRowMatchesLower(row, 'nomatch')).toBe(false);
  });
});

describe('objectRowMatches', () => {
  const view = makeView({
    objectPermissions: [{ ...OBJECT }],
  });
  const [row] = useObjectRows(view).objectRows;

  it('lowercases and trims the needle so callers can pass raw input', () => {
    // Legacy shim: exists for callers that haven't precomputed a lowercased
    // needle. Panel hot path uses `objectRowMatchesLower` directly.
    expect(objectRowMatches(row, '  Account  ')).toBe(true);
    expect(objectRowMatches(row, 'ACCOUNT')).toBe(true);
    expect(objectRowMatches(row, 'nope')).toBe(false);
  });
});
