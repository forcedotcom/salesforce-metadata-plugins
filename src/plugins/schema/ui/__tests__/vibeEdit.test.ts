/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { schemaBuildContext } from '../vibeEdit';
import { SchemaERDData } from '../../types/SchemaERDData';

/** Minimal HTMLElement fake exposing only getAttribute, keyed by a data bag. */
function el(attrs: Record<string, string>): HTMLElement {
  return {
    getAttribute: (name: string) => attrs[name] ?? null,
  } as unknown as HTMLElement;
}

const DATA: SchemaERDData = {
  objects: [
    {
      apiName: 'Account',
      label: 'Account',
      type: 'standard',
      nameFieldType: 'Text',
      fields: [
        { apiName: 'Industry', label: 'Industry', dataType: 'Picklist', isRelationship: false },
        {
          apiName: 'Owner__c',
          label: 'Owner',
          dataType: 'Lookup',
          isRelationship: true,
          referenceTo: 'User',
          relationshipType: 'Lookup',
        },
      ],
    },
  ],
  relationships: [],
} as unknown as SchemaERDData;

describe('schemaBuildContext', () => {
  const builders = schemaBuildContext(DATA);

  it('exposes object and field builders keyed by type', () => {
    expect(Object.keys(builders).sort()).toEqual(['field', 'object']);
  });

  describe('object', () => {
    it('builds object context with the computed .object-meta.xml file name', () => {
      const ctx = builders.object(el({ 'data-object-id': 'Account' }), DATA);
      expect(ctx).toMatchObject({
        elementType: 'object',
        apiName: 'Account',
        fileName: 'Account.object-meta.xml',
      });
      expect(ctx?.attributes?.fieldCount).toBe(2);
    });

    it('returns undefined for an unknown object id', () => {
      expect(builders.object(el({ 'data-object-id': 'Missing__c' }), DATA)).toBeUndefined();
    });
  });

  describe('field', () => {
    it('builds field context, names the parent, and attributes it to the object file', () => {
      const ctx = builders.field(el({ 'data-field-id': 'Account::Owner__c' }), DATA);
      expect(ctx).toMatchObject({
        elementType: 'field',
        apiName: 'Owner__c',
        parent: 'Account',
        fileName: 'Account.object-meta.xml',
      });
      expect(ctx?.attributes).toMatchObject({
        dataType: 'Lookup',
        isRelationship: true,
        referenceTo: 'User',
        relationshipType: 'Lookup',
      });
    });

    it('resolves the synthetic Name row (not in obj.fields) to proper field context', () => {
      // ObjectCard renders a Name row with data-field-id="Account::Name", but
      // Name is a UI literal absent from obj.fields. It must still resolve to a
      // proper field context with the object file, not the engine's degraded
      // default (apiName="Account::Name", no fileName).
      const ctx = builders.field(el({ 'data-field-id': 'Account::Name' }), DATA);
      expect(ctx).toMatchObject({
        elementType: 'field',
        apiName: 'Name',
        parent: 'Account',
        fileName: 'Account.object-meta.xml',
      });
    });

    it('returns undefined when the field is not found on the parent', () => {
      expect(builders.field(el({ 'data-field-id': 'Account::Nope' }), DATA)).toBeUndefined();
    });

    it('returns undefined for a malformed field id', () => {
      expect(builders.field(el({ 'data-field-id': '' }), DATA)).toBeUndefined();
    });
  });
});
