/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { RenderCase } from './types.js';

export const keyValueTableCase = {
  id: 'keyvaluetable',
  rootClass: 'keyvaluetable-app',
  success: '.keyvaluetable-app tbody tr',
  fixture: 'customMetadata/Tax_Rate.US_CA.md-meta.xml',
} as const satisfies RenderCase;

/** Every metadata type the plugin handles, one committed fixture each (path relative to the package directory). `label` is the overview type label, `title` the h1 and `sections` the section headings drawn. */
export const KEY_VALUE_TABLE_FIXTURES: readonly {
  path: string;
  label: string;
  title: string;
  sections: readonly string[];
}[] = [
  {
    path: 'customMetadata/Book_Setting.Non_Fiction.md-meta.xml',
    label: 'Custom Metadata',
    title: 'Non Fiction',
    sections: ['Properties', 'Values'],
  },
  {
    path: 'customMetadata/Tax_Rate.US_CA.md-meta.xml',
    label: 'Custom Metadata',
    title: 'US California',
    sections: ['Properties', 'Values'],
  },
  {
    path: 'customPermissions/Can_Configure_Agent.customPermission-meta.xml',
    label: 'Custom Permission',
    title: 'Can Configure Agent',
    sections: ['Properties', 'Required Permission'],
  },
  {
    path: 'documents/Book_Non_Fiction_Documents.documentFolder-meta.xml',
    label: 'Document Folder',
    title: 'Book Non Fiction Documents',
    sections: ['Properties', 'Shared To'],
  },
  {
    path: 'email/Book_Non_Fiction_Emails.emailFolder-meta.xml',
    label: 'Email Folder',
    title: 'Book Non Fiction Emails',
    sections: ['Properties', 'Shared To'],
  },
  {
    path: 'featureParameters/Enable_Google_Books_Lookup.featureParameterBoolean-meta.xml',
    label: 'Feature Parameter Boolean',
    title: 'Enable Google Books Lookup',
    sections: ['Properties'],
  },
  {
    path: 'featureParameters/Max_Books_Per_Order.featureParameterInteger-meta.xml',
    label: 'Feature Parameter Integer',
    title: 'Max Books Per Order',
    sections: ['Properties'],
  },
  {
    path: 'fieldSrcTrgtRelationships/Book_ISBN_Mapping.fieldSrcTrgtRelationship-meta.xml',
    label: 'Field Src Trgt Relationship',
    title: 'Book ISBN Mapping',
    sections: ['Properties'],
  },
  {
    path: 'globalValueSetTranslations/Language_Options-fr.globalValueSetTranslation-meta.xml',
    label: 'Global Value Set Translation',
    title: 'Language_Options-fr',
    sections: ['Value Translation'],
  },
  {
    path: 'globalValueSets/Book_Languages.globalValueSet-meta.xml',
    label: 'Global Value Set',
    title: 'Book Languages',
    sections: ['Properties', 'Custom Value'],
  },
  {
    path: 'groups/Book_Non_Fiction_Team.group-meta.xml',
    label: 'Group',
    title: 'Book Non Fiction Team',
    sections: ['Properties'],
  },
  {
    path: 'labels/Book_Audio_Labels.labels-meta.xml',
    label: 'Custom Labels',
    title: 'Book_Audio_Labels',
    sections: ['Labels'],
  },
  {
    path: 'objects/Book__c/compactLayouts/Book_Compact_Layout.compactLayout-meta.xml',
    label: 'Compact Layout',
    title: 'Book Compact Layout',
    sections: ['Properties', 'Fields'],
  },
  {
    path: 'objects/Book__c/fieldSets/Book_Magazines_Set.fieldSet-meta.xml',
    label: 'Field Set',
    title: 'Book Magazines Set',
    sections: ['Properties', 'Displayed Fields'],
  },
  {
    path: 'objects/Book__c/listViews/Featured_Books.listView-meta.xml',
    label: 'List View',
    title: 'Featured Books',
    sections: ['Properties', 'Columns', 'Filters'],
  },
  {
    path: 'objects/Book__c/sharingReasons/Editorial_Review__c.sharingReason-meta.xml',
    label: 'Sharing Reason',
    title: 'Editorial Review',
    sections: ['Properties'],
  },
  {
    path: 'objects/Book__c/webLinks/Search_On_Goodreads.webLink-meta.xml',
    label: 'Web Link',
    title: 'Search on Goodreads',
    sections: ['Properties'],
  },
  {
    path: 'objects/Case/businessProcesses/CaseSupportProcess.businessProcess-meta.xml',
    label: 'Business Process',
    title: 'CaseSupportProcess',
    sections: ['Properties', 'Values'],
  },
  {
    path: 'profiles/Book_Non_Fiction_Manager.profile-meta.xml',
    label: 'Profile',
    title: 'Book_Non_Fiction_Manager',
    sections: [
      'Settings',
      'Object Permissions',
      'Field Permissions',
      'User Permissions',
      'Custom Permissions',
      'Custom Metadata Type Accesses',
      'Tab Visibilities',
      'Login Ip Ranges',
      'Login Hours',
    ],
  },
  {
    path: 'remoteSiteSettings/Billing_API.remoteSite-meta.xml',
    label: 'Remote Site Setting',
    title: 'Billing_API',
    sections: ['Properties'],
  },
  {
    path: 'remoteSiteSettings/Google_Books_API.remoteSite-meta.xml',
    label: 'Remote Site Setting',
    title: 'Google_Books_API',
    sections: ['Properties'],
  },
  {
    path: 'reports/Book_Children_Reports.reportFolder-meta.xml',
    label: 'Report Folder',
    title: 'Book Children Reports',
    sections: ['Properties', 'Shared To'],
  },
  {
    path: 'roles/Book_Inventory_Clerk.role-meta.xml',
    label: 'Role',
    title: 'Book Inventory Clerk',
    sections: ['Properties'],
  },
  {
    path: 'standardValueSetTranslations/Industry-fr.standardValueSetTranslation-meta.xml',
    label: 'Standard Value Set Translation',
    title: 'Industry-fr',
    sections: ['Value Translation'],
  },
  {
    path: 'standardValueSets/Industry.standardValueSet-meta.xml',
    label: 'Standard Value Set',
    title: 'Industry',
    sections: ['Properties', 'Standard Value'],
  },
  {
    path: 'tabs/Book__c.tab-meta.xml',
    label: 'Custom Tab',
    title: 'Books',
    sections: ['Properties', 'Action Overrides'],
  },
  {
    path: 'workflows/Book__c/workflowAlerts/Book_Low_Stock_Alert.workflowAlert-meta.xml',
    label: 'Workflow Alert',
    title: 'Book_Low_Stock_Alert',
    sections: ['Properties', 'Recipients'],
  },
  {
    path: 'workflows/Book__c/workflowFieldUpdates/Book_Field_Update.workflowFieldUpdate-meta.xml',
    label: 'Workflow Field Update',
    title: 'Book Field Update',
    sections: ['Properties'],
  },
];
