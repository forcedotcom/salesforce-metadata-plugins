/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Contract tests for the SHARED "Object Settings" grouping — the single source
 * of truth the SelectionGraph projection (`permissionsetSelectionGraph.ts`) and
 * the panel (`ui/.../objectRows.ts`) both consume. If the rules here change,
 * both the emitted node ids and the stamped `data-mv-id`s move together, so
 * these tests pin the parity-critical behavior in one place.
 */

import {
  groupObjectSettings,
  splitFieldName,
  splitRecordTypeName,
  tabToObject,
} from '../objectGrouping';

// Minimal source shapes; the grouper is generic and only reads via accessors.
type Obj = { object: string; tag: string };
type Fld = { field: string };
type Tab = { tab: string };
type Rt = { name: string };

const group = (parts: { objects?: Obj[]; fields?: Fld[]; tabs?: Tab[]; rts?: Rt[] }) =>
  groupObjectSettings<Obj, Fld, Tab, Rt>({
    objectPermissions: parts.objects ?? [],
    objectKey: (o) => o.object,
    fieldPermissions: parts.fields ?? [],
    fieldName: (f) => f.field,
    tabSettings: parts.tabs ?? [],
    tabValue: (t) => t.tab,
    recordTypeVisibilities: parts.rts ?? [],
    recordTypeName: (r) => r.name,
  });

describe('splitFieldName', () => {
  it('splits on the first dot', () => {
    expect(splitFieldName('Account.Industry')).toEqual({ object: 'Account', field: 'Industry' });
    expect(splitFieldName('Account.Extra.Nested__c')).toEqual({
      object: 'Account',
      field: 'Extra.Nested__c',
    });
  });

  it('uses the "—" sentinel for an undotted field', () => {
    expect(splitFieldName('Industry')).toEqual({ object: '—', field: 'Industry' });
  });
});

describe('splitRecordTypeName', () => {
  it('splits on the first dot', () => {
    expect(splitRecordTypeName('Account.Business')).toEqual({
      object: 'Account',
      name: 'Business',
    });
  });

  it('keeps the WHOLE string as both object and name when undotted (no "—")', () => {
    // Distinct from splitFieldName — an undotted record type still mints a row.
    expect(splitRecordTypeName('Business')).toEqual({ object: 'Business', name: 'Business' });
  });
});

describe('tabToObject', () => {
  it('strips a leading "standard-"', () => {
    expect(tabToObject('standard-Account')).toBe('Account');
  });

  it('leaves a custom-object / VF tab untouched', () => {
    expect(tabToObject('Space_Station__c')).toBe('Space_Station__c');
    expect(tabToObject('MyVFPageTab')).toBe('MyVFPageTab');
  });
});

describe('groupObjectSettings', () => {
  it('emits real rows in objectPermission source order, carrying objectSource', () => {
    const rows = group({
      objects: [
        { object: 'Beta', tag: 'b' },
        { object: 'Alpha', tag: 'a' },
      ],
    });
    expect(rows.map((r) => r.object)).toEqual(['Beta', 'Alpha']);
    expect(rows.every((r) => !r.synthetic)).toBe(true);
    expect(rows[0].objectSource).toEqual({ object: 'Beta', tag: 'b' });
  });

  it('folds fields onto their object with the unqualified name, in source order', () => {
    const [row] = group({
      objects: [{ object: 'Account', tag: 'a' }],
      fields: [{ field: 'Account.Industry' }, { field: 'Account.Rating' }],
    });
    expect(row.fields.map((f) => f.field)).toEqual(['Industry', 'Rating']);
    expect(row.fields[0].source).toEqual({ field: 'Account.Industry' });
  });

  it('never promotes an undotted field ("—") to a row', () => {
    const rows = group({ fields: [{ field: 'OrphanNoDot' }] });
    expect(rows).toEqual([]);
  });

  it('mints a synthetic row (objectSource undefined) for a field-only object', () => {
    const rows = group({ fields: [{ field: 'Contact.Email' }] });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ object: 'Contact', synthetic: true });
    expect(rows[0].objectSource).toBeUndefined();
    expect(rows[0].fields.map((f) => f.field)).toEqual(['Email']);
  });

  it('keeps a tab under its stripped object but retains the RAW value', () => {
    const [row] = group({
      objects: [{ object: 'Account', tag: 'a' }],
      tabs: [{ tab: 'standard-Account' }],
    });
    expect(row.tab?.rawTab).toBe('standard-Account');
    expect(row.tab?.source).toEqual({ tab: 'standard-Account' });
  });

  it('mints a synthetic row for a VF/web tab that matches no object', () => {
    const rows = group({ tabs: [{ tab: 'MyVFPageTab' }] });
    expect(rows).toEqual([expect.objectContaining({ object: 'MyVFPageTab', synthetic: true })]);
  });

  it('keeps an undotted record type as its own synthetic object', () => {
    const [row] = group({ rts: [{ name: 'Business' }] });
    expect(row).toMatchObject({ object: 'Business', synthetic: true });
    expect(row.recordTypes.map((r) => r.name)).toEqual(['Business']);
  });

  it('orders synthetic rows first-seen across fields → record types → tabs', () => {
    const rows = group({
      fields: [{ field: 'F1.a' }],
      rts: [{ name: 'R1.x' }],
      tabs: [{ tab: 'T1' }],
    });
    expect(rows.map((r) => r.object)).toEqual(['F1', 'R1', 'T1']);
  });

  it('does not synthesize a row for an object already covered by an objectPermission', () => {
    const rows = group({
      objects: [{ object: 'Account', tag: 'a' }],
      fields: [{ field: 'Account.Industry' }],
      tabs: [{ tab: 'standard-Account' }],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ object: 'Account', synthetic: false });
  });
});
