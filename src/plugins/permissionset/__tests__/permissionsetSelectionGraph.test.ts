/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  permissionsetSelectableNodes,
  permissionSetNodeId,
  permissionSetTitleNodeId,
  permissionSetDescriptionNodeId,
  objectPermissionNodeId,
  fieldPermissionNodeId,
  recordTypeVisibilityNodeId,
  tabSettingNodeId,
  namedAccessNodeId,
} from '../permissionsetSelectionGraph';
import type { PermissionSetData } from '../types/PermissionSetData';

const FILE = '/force-app/main/default/permissionsets/Sales_Manager.permissionset-meta.xml';

/**
 * Build a PermissionSetData fixture with sensible empties so each test overrides
 * only the slices it exercises. `metadata` counts are irrelevant to the
 * projection (it works off the grant arrays), so they stay zeroed.
 */
function makeData(partial: Partial<PermissionSetData> = {}): PermissionSetData {
  return {
    apiName: 'Sales_Manager',
    filePath: FILE,
    label: 'Sales Manager',
    description: 'A role',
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
      parsedAt: '',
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

const OBJ = {
  object: 'Account',
  allowRead: true,
  allowCreate: true,
  allowEdit: false,
  allowDelete: false,
  viewAllRecords: false,
  viewAllFields: false,
  modifyAllRecords: false,
} as const;

describe('permissionsetSelectableNodes (SelectionGraph / C1)', () => {
  describe('root node', () => {
    it('emits the permissionset root plus its title + description header nodes for an otherwise-empty set', () => {
      const nodes = permissionsetSelectableNodes(makeData());
      // root + title heading + description (the fixture has both a label and a
      // description); no object/named-access grants ⇒ nothing else.
      expect(nodes).toHaveLength(3);
      expect(nodes[0]).toMatchObject({
        id: permissionSetNodeId('Sales_Manager'),
        type: 'permissionset',
        apiName: 'Sales_Manager',
        filePath: FILE,
      });
      expect(nodes[0].parentId).toBeUndefined();
      expect(nodes[0].attributes).toMatchObject({
        label: 'Sales Manager',
        description: 'A role',
        license: 'Salesforce',
        hasActivationRequired: false,
      });
    });

    it('emits the title heading + description as selectable children of the root', () => {
      const nodes = permissionsetSelectableNodes(makeData());
      const rootId = permissionSetNodeId('Sales_Manager');

      const title = nodes.find((n) => n.type === 'heading')!;
      expect(title.id).toBe(permissionSetTitleNodeId('Sales_Manager'));
      expect(title.parentId).toBe(rootId);
      expect(title.apiName).toBe('Sales Manager');
      expect(title.attributes).toMatchObject({ role: 'title', label: 'Sales Manager' });

      const desc = nodes.find((n) => n.type === 'description')!;
      expect(desc.id).toBe(permissionSetDescriptionNodeId('Sales_Manager'));
      expect(desc.parentId).toBe(rootId);
      expect(desc.attributes).toMatchObject({ description: 'A role' });
    });

    it('always emits a title heading but omits the description node when there is no description', () => {
      const nodes = permissionsetSelectableNodes(makeData({ label: '', description: '' }));
      expect(nodes).toHaveLength(2); // root + title
      const title = nodes.find((n) => n.type === 'heading')!;
      expect(title.id).toBe(permissionSetTitleNodeId('Sales_Manager'));
      // With no label the heading falls back to the api name (matching the h1,
      // which renders the file name; the id is keyed on the api name either way).
      expect(title.apiName).toBe('Sales_Manager');
      expect(nodes.some((n) => n.type === 'description')).toBe(false);
    });
  });

  describe('object hierarchy', () => {
    const data = makeData({
      objectPermissions: [{ ...OBJ }],
      fieldPermissions: [
        { field: 'Account.Industry', readable: true, editable: false },
        { field: 'Account.Rating', readable: true, editable: true },
      ],
      recordTypeVisibilities: [
        { recordType: 'Account.Partner', visible: true, default: false },
        { recordType: 'Account.Customer', visible: false, default: false },
      ],
      tabSettings: [{ tab: 'standard-Account', visibility: 'DefaultOn' }],
    });
    const nodes = permissionsetSelectableNodes(data);
    const rootId = permissionSetNodeId('Sales_Manager');
    const objId = objectPermissionNodeId('Sales_Manager', 'Account');

    it('emits the object node parented to root, then its children (parents before children)', () => {
      const types = nodes.map((n) => n.type);
      expect(types).toEqual([
        'permissionset',
        'heading', // title (label)
        'description',
        'objectPermission',
        'fieldPermission',
        'fieldPermission',
        'tabSetting',
        'recordTypeVisibility',
        'recordTypeVisibility',
      ]);
      // parent appears before all its children
      const objIdx = nodes.findIndex((n) => n.id === objId);
      expect(nodes.slice(objIdx + 1).every((n) => n.parentId === objId)).toBe(true);
    });

    it('parents the objectPermission on root and links every child to the object', () => {
      const obj = nodes.find((n) => n.id === objId)!;
      expect(obj.parentId).toBe(rootId);
      expect(obj.apiName).toBe('Account');
      // 2 fields + 1 tab + 2 record types = 5 children, all pointing at the object
      const children = nodes.filter((n) => n.parentId === objId);
      expect(children).toHaveLength(5);
    });

    it('emits fieldPermission children keyed on the UNQUALIFIED field name', () => {
      const fields = nodes.filter((n) => n.type === 'fieldPermission');
      expect(fields.map((n) => n.apiName)).toEqual(['Industry', 'Rating']);
      expect(fields[0].id).toBe(fieldPermissionNodeId('Sales_Manager', 'Account', 'Industry'));
      expect(fields[0].attributes).toMatchObject({ readable: true, editable: false });
    });

    it('emits recordTypeVisibility children keyed on the UNQUALIFIED record-type name', () => {
      const rts = nodes.filter((n) => n.type === 'recordTypeVisibility');
      expect(rts.map((n) => n.apiName)).toEqual(['Partner', 'Customer']);
      expect(rts[0].id).toBe(recordTypeVisibilityNodeId('Sales_Manager', 'Account', 'Partner'));
      expect(rts[0].attributes).toMatchObject({ visible: true });
    });

    it('emits a tabSetting child keyed on the RAW <tab> value, parented to the object', () => {
      const tab = nodes.find((n) => n.type === 'tabSetting')!;
      expect(tab.apiName).toBe('standard-Account');
      expect(tab.id).toBe(tabSettingNodeId('Sales_Manager', 'Account', 'standard-Account'));
      expect(tab.parentId).toBe(objId);
      expect(tab.attributes).toMatchObject({ visibility: 'DefaultOn' });
    });

    it('stamps the permission-set filePath on every node (never sfdxPath)', () => {
      expect(nodes.every((n) => n.filePath === FILE)).toBe(true);
    });
  });

  describe('synthetic objects', () => {
    it('mints a synthetic objectPermission parent for an object referenced only by a field', () => {
      const nodes = permissionsetSelectableNodes(
        makeData({
          fieldPermissions: [{ field: 'Contact.Email', readable: true, editable: false }],
        })
      );
      const objId = objectPermissionNodeId('Sales_Manager', 'Contact');
      const obj = nodes.find((n) => n.id === objId);
      expect(obj).toBeDefined();
      expect(obj!.type).toBe('objectPermission');
      expect(obj!.attributes).toMatchObject({ synthetic: true, read: false, create: false });
      // the field child points at the synthetic parent — no dangling parentId
      const field = nodes.find((n) => n.type === 'fieldPermission')!;
      expect(field.apiName).toBe('Email');
      expect(field.parentId).toBe(objId);
    });

    it('mints a synthetic parent for a tab / record type with no explicit ObjectPermission', () => {
      const nodes = permissionsetSelectableNodes(
        makeData({
          tabSettings: [{ tab: 'MyVFPageTab', visibility: 'DefaultOn' }],
          recordTypeVisibilities: [{ recordType: 'Lead.Web', visible: true, default: false }],
        })
      );
      // MyVFPageTab (no "standard-"/object match) mints its own synthetic object.
      const tabObjId = objectPermissionNodeId('Sales_Manager', 'MyVFPageTab');
      const tab = nodes.find((n) => n.type === 'tabSetting')!;
      expect(tab.parentId).toBe(tabObjId);
      expect(nodes.find((n) => n.id === tabObjId)?.attributes).toMatchObject({ synthetic: true });
      // Lead record type mints a synthetic Lead object.
      const leadObjId = objectPermissionNodeId('Sales_Manager', 'Lead');
      const rt = nodes.find((n) => n.type === 'recordTypeVisibility')!;
      expect(rt.apiName).toBe('Web');
      expect(rt.parentId).toBe(leadObjId);
    });
  });

  describe('flat named-access sections', () => {
    it('emits enabled grants as flat children of root, typed by section key', () => {
      const nodes = permissionsetSelectableNodes(
        makeData({
          apexClassAccesses: [
            { name: 'AccountService', enabled: true },
            { name: 'Disabled', enabled: false },
          ],
          userPermissions: [{ name: 'ViewSetup', enabled: true }],
          applicationVisibilities: [{ application: 'MyApp', visible: true, default: false }],
        })
      );
      const rootId = permissionSetNodeId('Sales_Manager');
      const apex = nodes.find((n) => n.type === 'apexClassAccesses')!;
      expect(apex.apiName).toBe('AccountService');
      expect(apex.parentId).toBe(rootId);
      expect(apex.id).toBe(
        namedAccessNodeId('Sales_Manager', 'apexClassAccesses', 'AccountService')
      );
      // disabled grants are NOT emitted (the panel renders enabled-only)
      expect(nodes.some((n) => n.apiName === 'Disabled')).toBe(false);
      // applicationVisibilities maps its `application` to the view's `.name`
      expect(nodes.some((n) => n.type === 'applicationVisibilities' && n.apiName === 'MyApp')).toBe(
        true
      );
      expect(nodes.some((n) => n.type === 'userPermissions' && n.apiName === 'ViewSetup')).toBe(
        true
      );
    });

    it('gives the SAME name in two sections DISTINCT ids', () => {
      const nodes = permissionsetSelectableNodes(
        makeData({
          apexClassAccesses: [{ name: 'Shared', enabled: true }],
          customPermissions: [{ name: 'Shared', enabled: true }],
        })
      );
      const apex = nodes.find((n) => n.type === 'apexClassAccesses' && n.apiName === 'Shared')!;
      const custom = nodes.find((n) => n.type === 'customPermissions' && n.apiName === 'Shared')!;
      expect(apex.id).not.toBe(custom.id);
      expect(apex.id).toBe(namedAccessNodeId('Sales_Manager', 'apexClassAccesses', 'Shared'));
      expect(custom.id).toBe(namedAccessNodeId('Sales_Manager', 'customPermissions', 'Shared'));
    });
  });

  describe('id determinism (C4 acceptance — emitted id === helper the UI stamps)', () => {
    const data = makeData({
      objectPermissions: [{ ...OBJ }],
      fieldPermissions: [{ field: 'Account.Industry', readable: true, editable: false }],
      recordTypeVisibilities: [{ recordType: 'Account.Partner', visible: true, default: false }],
      tabSettings: [{ tab: 'standard-Account', visibility: 'DefaultOn' }],
      apexClassAccesses: [{ name: 'AccountService', enabled: true }],
    });
    const nodes = permissionsetSelectableNodes(data);

    it('every node id equals the helper the corresponding component computes', () => {
      expect(nodes.find((n) => n.type === 'permissionset')!.id).toBe(
        permissionSetNodeId('Sales_Manager')
      );
      expect(nodes.find((n) => n.type === 'objectPermission')!.id).toBe(
        objectPermissionNodeId('Sales_Manager', 'Account')
      );
      expect(nodes.find((n) => n.type === 'fieldPermission')!.id).toBe(
        fieldPermissionNodeId('Sales_Manager', 'Account', 'Industry')
      );
      expect(nodes.find((n) => n.type === 'recordTypeVisibility')!.id).toBe(
        recordTypeVisibilityNodeId('Sales_Manager', 'Account', 'Partner')
      );
      expect(nodes.find((n) => n.type === 'tabSetting')!.id).toBe(
        tabSettingNodeId('Sales_Manager', 'Account', 'standard-Account')
      );
      expect(nodes.find((n) => n.type === 'apexClassAccesses')!.id).toBe(
        namedAccessNodeId('Sales_Manager', 'apexClassAccesses', 'AccountService')
      );
    });

    it('every emitted id is unique across the whole node set (no first-wins drops)', () => {
      const ids = nodes.map((n) => n.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe('edge cases', () => {
    it('no grants → root + header nodes only (title always, description when present)', () => {
      expect(permissionsetSelectableNodes(makeData()).map((n) => n.type)).toEqual([
        'permissionset',
        'heading',
        'description',
      ]);
    });

    it('no grants and no label/description → root + title only', () => {
      expect(
        permissionsetSelectableNodes(makeData({ label: '', description: '' })).map((n) => n.type)
      ).toEqual(['permissionset', 'heading']);
    });
  });
});
