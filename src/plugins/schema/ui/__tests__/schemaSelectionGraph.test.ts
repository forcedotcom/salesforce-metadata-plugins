/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { schemaSelectableNodes, objectNodeId, fieldNodeId } from '../../schemaSelectionGraph.js';
import { SchemaERDData } from '../../types/SchemaERDData.js';

const DATA = {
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
  metadata: { objectCount: 1, relationshipCount: 0, objectsRoot: 'objects', parsedAt: '' },
} as unknown as SchemaERDData;

describe('schemaSelectableNodes (SelectionGraph / C1)', () => {
  const nodes = schemaSelectableNodes(DATA);

  it('emits an object node + the synthetic Name row + each field', () => {
    // object, Name (synthetic), Industry, Owner__c
    expect(nodes.map((n) => n.apiName)).toEqual(['Account', 'Name', 'Industry', 'Owner__c']);
    expect(nodes[0].type).toBe('object');
    expect(nodes.slice(1).every((n) => n.type === 'field')).toBe(true);
  });

  it('attributes objects and fields to the SFDX object-meta file', () => {
    const expected = 'objects/Account/Account.object-meta.xml';
    expect(nodes[0].filePath).toBe(expected);
    // inline fields (Schema has no decomposed fields) inherit the object's file
    expect(nodes.every((n) => n.filePath === expected)).toBe(true);
  });

  it('links fields to their parent object by id', () => {
    const objId = objectNodeId('Account');
    expect(nodes[0].id).toBe(objId);
    expect(nodes.slice(1).every((n) => n.parentId === objId)).toBe(true);
  });

  it('carries field attributes (dataType, relationship info)', () => {
    const owner = nodes.find((n) => n.apiName === 'Owner__c');
    expect(owner?.attributes).toMatchObject({
      dataType: 'Lookup',
      isRelationship: true,
      referenceTo: 'User',
      relationshipType: 'Lookup',
    });
  });

  it('ACCEPTANCE: emitted ids === the ids ObjectCard/FieldRow render (host==render)', () => {
    // The crux of B3 for Schema: the parser-emitted node id and the UI-rendered
    // data-mv-id are identical (both via objectNodeId/fieldNodeId), so the generic
    // engine resolves selection by pure lookup — no ::-split, no per-type resolver.
    expect(nodes[0].id).toBe(objectNodeId('Account'));
    expect(nodes.find((n) => n.apiName === 'Industry')?.id).toBe(
      fieldNodeId('Account', 'Industry')
    );
    expect(nodes.find((n) => n.apiName === 'Name')?.id).toBe(fieldNodeId('Account', 'Name'));
  });
});
