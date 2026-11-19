/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { KeyValueTableParser } from '../KeyValueTableParser';
import { KeyValueTableVisualizer } from '../KeyValueTableVisualizer';
import type { KeyValueTableData } from '../types/KeyValueTableData';

type Transform = (xml: string, filePath: string) => KeyValueTableData;
const transform: Transform = (xml, filePath) =>
  (new KeyValueTableParser() as unknown as { transform: Transform }).transform(xml, filePath);

const NS = 'xmlns="http://soap.sforce.com/2006/04/metadata"';
const wrap = (root: string, body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<${root} ${NS}>${body}</${root}>`;

interface TypeCase {
  root: string;
  suffix: string;
  label: string;
  body: string;
  /** Titles of the list tables the body must produce, in order. */
  lists: string[];
}

const VALUE = '<fullName>NA</fullName><default>true</default><label>North America</label>';
const TRANSLATION = '<masterLabel>NA</masterLabel><translation>Nord</translation>';

/** One representative file per supported type; the 26 the plugin claims. */
const CASES: TypeCase[] = [
  {
    root: 'CustomLabels',
    suffix: 'labels',
    label: 'Custom Labels',
    body: '<labels><fullName>Hi</fullName><value>Hello</value><language>en_US</language></labels>',
    lists: ['Labels'],
  },
  {
    root: 'CustomMetadata',
    suffix: 'md',
    label: 'Custom Metadata',
    body: '<label>Rate</label><values><field>Rate__c</field><value>7.5</value></values>',
    lists: ['Values'],
  },
  {
    root: 'ListView',
    suffix: 'listView',
    label: 'List View',
    body: '<columns>NAME</columns><filters><field>A</field><operation>equals</operation><value>1</value></filters><sharedTo><role>Boss</role></sharedTo>',
    lists: ['Filters', 'Shared To'],
  },
  {
    root: 'GlobalValueSetTranslation',
    suffix: 'globalValueSetTranslation',
    label: 'Global Value Set Translation',
    body: `<valueTranslation>${TRANSLATION}</valueTranslation>`,
    lists: ['Value Translation'],
  },
  {
    root: 'CustomTab',
    suffix: 'tab',
    label: 'Custom Tab',
    body: '<motif>Custom1: Apple</motif><actionOverrides><actionName>View</actionName><type>Default</type></actionOverrides>',
    lists: ['Action Overrides'],
  },
  {
    root: 'FieldSet',
    suffix: 'fieldSet',
    label: 'Field Set',
    body: '<label>FS</label><displayedFields><field>Name</field><isRequired>true</isRequired></displayedFields><availableFields><field>Phone</field></availableFields>',
    lists: ['Displayed Fields', 'Available Fields'],
  },
  {
    root: 'Profile',
    suffix: 'profile',
    label: 'Profile',
    body: '<custom>false</custom><objectPermissions><object>Account</object><allowRead>true</allowRead></objectPermissions><userPermissions><name>ApiEnabled</name><enabled>true</enabled></userPermissions>',
    lists: ['Object Permissions', 'User Permissions'],
  },
  {
    root: 'WorkflowAlert',
    suffix: 'workflowAlert',
    label: 'Workflow Alert',
    body: '<description>Notify</description><recipients><type>owner</type></recipients>',
    lists: ['Recipients'],
  },
  {
    root: 'CustomPermission',
    suffix: 'customPermission',
    label: 'Custom Permission',
    body: '<label>Cp</label><requiredPermission><customPermission>Other</customPermission><dependency>true</dependency></requiredPermission>',
    lists: ['Required Permission'],
  },
  {
    root: 'GlobalValueSet',
    suffix: 'globalValueSet',
    label: 'Global Value Set',
    body: `<masterLabel>Region</masterLabel><customValue>${VALUE}</customValue>`,
    lists: ['Custom Value'],
  },
  {
    root: 'StandardValueSetTranslation',
    suffix: 'standardValueSetTranslation',
    label: 'Standard Value Set Translation',
    body: `<valueTranslation>${TRANSLATION}</valueTranslation>`,
    lists: ['Value Translation'],
  },
  {
    root: 'ReportFolder',
    suffix: 'reportFolder',
    label: 'Report Folder',
    body: '<name>R</name><sharedTo><group>G</group></sharedTo>',
    lists: ['Shared To'],
  },
  {
    root: 'StandardValueSet',
    suffix: 'standardValueSet',
    label: 'Standard Value Set',
    body: `<sorted>false</sorted><standardValue>${VALUE}</standardValue>`,
    lists: ['Standard Value'],
  },
  {
    root: 'DocumentFolder',
    suffix: 'documentFolder',
    label: 'Document Folder',
    body: '<name>D</name><sharedTo><role>R</role></sharedTo>',
    lists: ['Shared To'],
  },
  {
    root: 'EmailFolder',
    suffix: 'emailFolder',
    label: 'Email Folder',
    body: '<name>E</name><sharedTo><role>R</role></sharedTo>',
    lists: ['Shared To'],
  },
  {
    root: 'BusinessProcess',
    suffix: 'businessProcess',
    label: 'Business Process',
    body: '<description>BP</description><values><fullName>Open</fullName><default>true</default></values>',
    lists: ['Values'],
  },
  {
    root: 'FieldSrcTrgtRelationship',
    suffix: 'fieldSrcTrgtRelationship',
    label: 'Field Src Trgt Relationship',
    body: '<masterLabel>M</masterLabel><sourceField>A</sourceField><targetField>B</targetField>',
    lists: [],
  },
  {
    root: 'WebLink',
    suffix: 'webLink',
    label: 'Web Link',
    body: '<url>https://x.com?a=1&amp;b=2</url><linkType>url</linkType>',
    lists: [],
  },
  {
    root: 'WorkflowFieldUpdate',
    suffix: 'workflowFieldUpdate',
    label: 'Workflow Field Update',
    body: '<field>Name</field><operation>Literal</operation>',
    lists: [],
  },
  {
    root: 'RemoteSiteSetting',
    suffix: 'remoteSite',
    label: 'Remote Site Setting',
    body: '<url>https://x.com</url><isActive>true</isActive>',
    lists: [],
  },
  {
    root: 'CompactLayout',
    suffix: 'compactLayout',
    label: 'Compact Layout',
    body: '<label>C</label><fields>Name</fields>',
    lists: [],
  },
  {
    root: 'FeatureParameterInteger',
    suffix: 'featureParameterInteger',
    label: 'Feature Parameter Integer',
    body: '<value>10</value><masterLabel>FP</masterLabel>',
    lists: [],
  },
  {
    root: 'Role',
    suffix: 'role',
    label: 'Role',
    body: '<name>Boss</name><caseAccessLevel>Edit</caseAccessLevel>',
    lists: [],
  },
  {
    root: 'Group',
    suffix: 'group',
    label: 'Group',
    body: '<name>G</name><doesIncludeBosses>true</doesIncludeBosses>',
    lists: [],
  },
  {
    root: 'FeatureParameterBoolean',
    suffix: 'featureParameterBoolean',
    label: 'Feature Parameter Boolean',
    body: '<value>true</value><masterLabel>FB</masterLabel>',
    lists: [],
  },
  {
    root: 'SharingReason',
    suffix: 'sharingReason',
    label: 'Sharing Reason',
    body: '<label>Because</label>',
    lists: [],
  },
];

describe('KeyValueTableParser supported types', () => {
  it('covers exactly the 26 suffixes the visualizer claims', () => {
    expect(CASES).toHaveLength(26);
    const claimed = new KeyValueTableVisualizer()
      .getMetadataPluginInfo()
      .filePatterns.map((p) => p.replace(/^\./, '').replace(/-meta\.xml$/, ''))
      .sort();
    expect(CASES.map((c) => c.suffix).sort()).toEqual(claimed);
  });

  it.each(CASES.map((c) => [c.root, c] as const))('parses %s', (_root, c) => {
    const data = transform(wrap(c.root, c.body), `/p/Thing.${c.suffix}-meta.xml`);
    expect(data.metadataType).toBe(c.root);
    expect(data.metadataTypeLabel).toBe(c.label);
    expect(data.apiName).toBe('Thing');
    expect(data.lists.map((l) => l.title)).toEqual(c.lists);
    for (const list of data.lists) {
      expect(list.rows.length).toBeGreaterThan(0);
      expect(list.rows.every((r) => r.length === list.columns.length)).toBe(true);
    }
  });
});

describe('KeyValueTableParser text fidelity', () => {
  it('keeps numeric-looking values as written', () => {
    const data = transform(
      wrap(
        'CustomMetadata',
        '<values><field>Code__c</field><value>007</value></values><values><field>Rate__c</field><value>1.50</value></values>'
      ),
      '/p/N.md-meta.xml'
    );
    expect(data.lists[0].rows).toEqual([
      ['Code__c', '007'],
      ['Rate__c', '1.50'],
    ]);
  });

  it('keeps an ID with leading zeros and an integer feature parameter intact', () => {
    const data = transform(
      wrap(
        'FeatureParameterInteger',
        '<createdById>005</createdById><value>0010</value><masterLabel>X</masterLabel>'
      ),
      '/p/X.featureParameterInteger-meta.xml'
    );
    expect(data.entries).toContainEqual({ key: 'value', value: '0010' });
    expect(data.entries).toContainEqual({ key: 'createdById', value: '005' });
  });

  it('decodes entities in values', () => {
    const data = transform(
      wrap('WebLink', '<url>https://x.com?a=1&amp;b=2</url>'),
      '/p/W.webLink-meta.xml'
    );
    expect(data.entries).toContainEqual({ key: 'url', value: 'https://x.com?a=1&b=2' });
  });

  it('derives status from isActive', () => {
    const on = transform(
      wrap('RemoteSiteSetting', '<isActive>true</isActive>'),
      '/p/R.remoteSite-meta.xml'
    );
    const off = transform(
      wrap('RemoteSiteSetting', '<isActive>false</isActive>'),
      '/p/R.remoteSite-meta.xml'
    );
    expect(on.status).toEqual({ label: 'Active', active: true });
    expect(off.status).toEqual({ label: 'Inactive', active: false });
  });
});
