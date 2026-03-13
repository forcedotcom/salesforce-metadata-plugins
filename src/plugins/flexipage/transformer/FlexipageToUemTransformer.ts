/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { ITransformer } from '../../../shared/uem/transformer/ITransformer.js';
import { UEMFragment, TransformMetadata } from '../../../shared/uem/types/UemMetadata.js';

/**
 * Transformer for converting Flexipage XML content to UEM format
 *
 * TODO: This is a placeholder implementation. The actual transformation logic
 * will be implemented by another team. This currently returns a dummy UEM structure.
 */
export class FlexipageToUemTransformer implements ITransformer<string> {
  /**
   * Transform Flexipage XML content to UEM fragment
   *
   * @param xmlContent - The Flexipage XML content as a string
   * @param filePath - The file path of the source file (for context)
   * @returns Promise resolving to the UEM fragment and transformation metadata
   */
  async transform(
    xmlContent: string,
    filePath: string
  ): Promise<{
    fragment: UEMFragment;
    metadata: TransformMetadata;
  }> {
    // TODO: Replace this placeholder with actual transformation logic
    const placeholderData = {
      definition: 'flexipage/recordHomeTemplateDesktop',
      attributes: {},
      type: 'block',
      id: 'flexipage__recordHomeTemplateDesktop',
      children: [
        {
          name: 'header',
          type: 'region',
          id: 'flexipage__recordHomeTemplateDesktop_0_header',
          children: [
            {
              definition: 'record_flexipage/dynamicHighlights',
              attributes: {},
              type: 'block',
              id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights',
              children: [
                {
                  name: 'primaryField',
                  type: 'region',
                  id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_0_primaryField',
                  children: [
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.JobTitle__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_0_primaryField_0_flexipage__field',
                    },
                  ],
                },
                {
                  name: 'secondaryFields',
                  type: 'region',
                  id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_1_secondaryFields',
                  children: [
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.Location__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_1_secondaryFields_0_flexipage__field',
                    },
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.Department__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_1_secondaryFields_1_flexipage__field',
                    },
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.PostingDate__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_1_secondaryFields_2_flexipage__field',
                    },
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.ApplicationDeadline__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_1_secondaryFields_3_flexipage__field',
                    },
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.SalaryRange__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_1_secondaryFields_4_flexipage__field',
                    },
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.EmploymentType__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_0_header_0_record_flexipage__dynamicHighlights_1_secondaryFields_5_flexipage__field',
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'main',
          type: 'region',
          id: 'flexipage__recordHomeTemplateDesktop_1_main',
          children: [
            {
              definition: 'flexipage/fieldSection',
              attributes: {
                label: 'Job Details',
              },
              type: 'block',
              id: 'flexipage__recordHomeTemplateDesktop_1_main_0_flexipage__fieldSection',
              children: [
                {
                  definition: 'flexipage/column',
                  attributes: {},
                  type: 'block',
                  id: 'flexipage__recordHomeTemplateDesktop_1_main_0_flexipage__fieldSection_0_flexipage__column',
                  children: [
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.JobDescription__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_1_main_0_flexipage__fieldSection_0_flexipage__column_0_flexipage__field',
                    },
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.RequiredSkills__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_1_main_0_flexipage__fieldSection_0_flexipage__column_1_flexipage__field',
                    },
                  ],
                },
                {
                  definition: 'flexipage/column',
                  attributes: {},
                  type: 'block',
                  id: 'flexipage__recordHomeTemplateDesktop_1_main_0_flexipage__fieldSection_1_flexipage__column',
                  children: [
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.PreferredSkills__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_1_main_0_flexipage__fieldSection_1_flexipage__column_0_flexipage__field',
                    },
                    {
                      definition: 'flexipage/field',
                      attributes: {
                        fieldItem: 'Record.Benefits__c',
                      },
                      type: 'field',
                      id: 'flexipage__recordHomeTemplateDesktop_1_main_0_flexipage__fieldSection_1_flexipage__column_1_flexipage__field',
                    },
                  ],
                },
              ],
            },
            {
              definition: 'flexipage/richText',
              attributes: {
                richTextValue:
                  '<h1>Job Title: Software Engineer</h1><p>We are seeking a skilled Software Engineer to join our team. The ideal candidate will have experience in developing scalable applications and a strong understanding of software development principles.</p>',
                decorate: true,
              },
              type: 'block',
              id: 'flexipage__recordHomeTemplateDesktop_1_main_1_flexipage__richText',
            },
          ],
        },
        {
          name: 'sidebar',
          type: 'region',
          id: 'flexipage__recordHomeTemplateDesktop_2_sidebar',
          children: [
            {
              definition: 'lst/dynamicRelatedList',
              attributes: {
                relatedListDisplayType: 'ADVGRID',
                sortFieldAlias: '__DEFAULT__',
                relatedListApiName: 'JobOffers__r',
                parentFieldApiName: 'JobApplications__c.Id',
                relatedListLabel: 'Job Offers',
                showActionBar: 'true',
                relatedListFieldAliases: [
                  'NAME',
                  'id__c',
                  'offerLetter__c',
                  'acceptanceDeadline__c',
                ],
                maxRecordsToDisplay: '10',
                sortFieldOrder: 'Default',
                actionNames: ['New'],
              },
              type: 'block',
              id: 'flexipage__recordHomeTemplateDesktop_2_sidebar_0_lst__dynamicRelatedList',
            },
            {
              definition: 'lst/dynamicRelatedList',
              attributes: {
                relatedListDisplayType: 'ADVGRID',
                sortFieldAlias: '__DEFAULT__',
                relatedListApiName: 'Interviews__r',
                parentFieldApiName: 'JobApplications__c.Id',
                relatedListLabel: 'Related Interviews',
                showActionBar: 'true',
                relatedListFieldAliases: ['NAME', 'scheduledTime__c', 'status__c'],
                maxRecordsToDisplay: '10',
                sortFieldOrder: 'Default',
                actionNames: ['New'],
              },
              type: 'block',
              id: 'flexipage__recordHomeTemplateDesktop_2_sidebar_1_lst__dynamicRelatedList',
            },
          ],
        },
      ],
    };

    const fragment = JSON.parse(JSON.stringify(placeholderData));

    const metadata: TransformMetadata = {
      sourceType: 'FlexiPage',
      transformedAt: new Date().toISOString(),
      blockCount: 2, // Root + 1 child block
      warnings: [
        {
          type: 'custom',
          message:
            'This is a placeholder transformation. Real UEM structure will be provided later.',
          severity: 'info',
        },
      ],
    };

    return { fragment, metadata };
  }
}
