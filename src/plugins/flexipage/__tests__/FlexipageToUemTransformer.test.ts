/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { FlexipageToUemTransformer } from '../transformer/FlexipageToUemTransformer';

describe('FlexipageToUemTransformer', () => {
  let transformer: FlexipageToUemTransformer;

  beforeEach(() => {
    transformer = new FlexipageToUemTransformer();
  });

  describe('Basic Transformation', () => {
    it('should transform ManageExpense.flexipage-meta.xml correctly', async () => {
      const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>runtime_sales_activities:todayTaskContainer</componentName>
                <identifier>runtime_sales_activities_todayTaskContainer</identifier>
            </componentInstance>
        </itemInstances>
        <name>top</name>
        <type>Region</type>
    </flexiPageRegions>
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>entityNames</name>
                    <valueList>
                        <valueListItems>
                            <value>Expense_Submission__c</value>
                        </valueListItems>
                        <valueListItems>
                            <value>Employee__c</value>
                        </valueListItems>
                        <valueListItems>
                            <value>Expense_Report__c</value>
                        </valueListItems>
                    </valueList>
                </componentInstanceProperties>
                <componentName>flexipage:recentItems</componentName>
                <identifier>flexipage_recentItems</identifier>
            </componentInstance>
        </itemInstances>
        <name>bottomLeft</name>
        <type>Region</type>
    </flexiPageRegions>
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>enableInlineEdit</name>
                    <value>true</value>
                </componentInstanceProperties>
                <componentInstanceProperties>
                    <name>entityName</name>
                    <value>Expense_Submission__c</value>
                </componentInstanceProperties>
                <componentInstanceProperties>
                    <name>filterName</name>
                    <value>All</value>
                </componentInstanceProperties>
                <componentInstanceProperties>
                    <name>hideActionBar</name>
                    <value>false</value>
                </componentInstanceProperties>
                <componentInstanceProperties>
                    <name>hideSearchBar</name>
                    <value>false</value>
                </componentInstanceProperties>
                <componentInstanceProperties>
                    <name>pageSize</name>
                    <value>3</value>
                </componentInstanceProperties>
                <componentName>flexipage:filterListCard</componentName>
                <identifier>flexipage_filterListCard</identifier>
            </componentInstance>
        </itemInstances>
        <name>bottomRight</name>
        <type>Region</type>
    </flexiPageRegions>
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>home:recentRecordContainer</componentName>
                <identifier>home_recentRecordContainer</identifier>
            </componentInstance>
        </itemInstances>
        <name>sidebar</name>
        <type>Region</type>
    </flexiPageRegions>
    <masterLabel>Expense Management Home Page</masterLabel>
    <template>
        <name>home:desktopTemplate</name>
    </template>
    <type>HomePage</type>
</FlexiPage>`;

      const result = await transformer.transform(
        xmlContent,
        '/test/sample/ManageExpense.flexipage-meta.xml'
      );

      // Verify metadata
      expect(result.metadata.sourceType).toBe('FlexiPage');
      expect(result.metadata.blockCount).toBe(5);
      expect(result.metadata.transformedAt).toBeDefined();

      // Verify root fragment
      expect(result.fragment.type).toBe('block');
      expect(result.fragment.definition).toBe('home/desktopTemplate');

      // Verify attributes
      expect(result.fragment.attributes).toBeDefined();
      expect(result.fragment.attributes?.type).toBe('HomePage');
      expect(result.fragment.attributes?.masterLabel).toBe('Expense Management Home Page');

      // Verify regions
      expect(result.fragment.children).toBeDefined();
      expect(result.fragment.children?.length).toBe(4);
    });

    it('should handle minimal FlexiPage with only required fields', async () => {
      const minimalXml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <template>
        <name>flexipage:defaultTemplate</name>
    </template>
    <type>AppPage</type>
</FlexiPage>`;

      const result = await transformer.transform(minimalXml, 'test.xml');

      expect(result.fragment.type).toBe('block');
      expect(result.fragment.definition).toBe('flexipage/defaultTemplate');
      expect(result.fragment.attributes?.type).toBe('AppPage');
      expect(result.metadata.blockCount).toBe(1);
    });
  });

  describe('FQN Denormalization', () => {
    it('should denormalize FQN from colon to slash', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>namespace:componentName</componentName>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>template:name</name>
    </template>
    <type>AppPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      expect(result.fragment.definition).toBe('template/name');
      const mainRegion = result.fragment.children?.[0];
      if (mainRegion?.type === 'region') {
        const component = mainRegion.children?.[0];
        if (component?.type === 'block') {
          expect(component.definition).toBe('namespace/componentName');
        }
      }
    });

    it('should denormalize region names', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <name>region:name:with:colons</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>AppPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      expect(region?.type).toBe('region');
      if (region?.type === 'region') {
        expect(region.name).toBe('region/name/with/colons');
      }
    });
  });

  describe('Page-Level Metadata', () => {
    it('should preserve page-level metadata in root attributes', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <masterLabel>Test Page</masterLabel>
    <description>Test Description</description>
    <sobjectType>Account</sobjectType>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      expect(result.fragment.attributes?.type).toBe('RecordPage');
      expect(result.fragment.attributes?.sobjectType).toBe('Account');
      expect(result.fragment.attributes?.masterLabel).toBe('Test Page');
      expect(result.fragment.attributes?.description).toBe('Test Description');
    });
  });

  describe('Components and Properties', () => {
    it('should transform components with simple properties', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>collapsed</name>
                    <value>false</value>
                </componentInstanceProperties>
                <componentInstanceProperties>
                    <name>numVisibleActions</name>
                    <value>3</value>
                </componentInstanceProperties>
                <componentName>force:highlightsPanel</componentName>
                <identifier>force_highlightsPanel</identifier>
            </componentInstance>
        </itemInstances>
        <name>header</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      expect(region?.type).toBe('region');
      if (region?.type === 'region') {
        const component = region.children?.[0];
        expect(component?.type).toBe('block');
        if (component?.type === 'block') {
          expect(component.definition).toBe('force/highlightsPanel');
          expect(component.id).toBe('force_highlightsPanel');
          expect(component.attributes?.collapsed).toBe('false');
          expect(component.attributes?.numVisibleActions).toBe('3');
        }
      }
    });

    it('should transform components with array properties', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>entityNames</name>
                    <valueList>
                        <valueListItems>
                            <value>Expense_Submission__c</value>
                        </valueListItems>
                        <valueListItems>
                            <value>Employee__c</value>
                        </valueListItems>
                        <valueListItems>
                            <value>Expense_Report__c</value>
                        </valueListItems>
                    </valueList>
                </componentInstanceProperties>
                <componentName>flexipage:recentItems</componentName>
                <identifier>flexipage_recentItems</identifier>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>AppPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      const component = region?.children?.[0];
      if (component?.type === 'block') {
        expect(Array.isArray(component.attributes?.entityNames)).toBe(true);
        expect(component.attributes?.entityNames).toEqual([
          'Expense_Submission__c',
          'Employee__c',
          'Expense_Report__c',
        ]);
      }
    });

    it('should handle components with no properties', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>force:detailPanel</componentName>
                <identifier>force_detailPanel</identifier>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      const component = region?.children?.[0];
      if (component?.type === 'block') {
        expect(component.definition).toBe('force/detailPanel');
        expect(component.attributes).toEqual({});
      }
    });
  });

  describe('Field Instances', () => {
    it('should transform fieldInstance to Field with empty definition', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <fieldInstance>
                <fieldItem>Record.Name</fieldItem>
                <identifier>RecordNameField</identifier>
            </fieldInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      const field = region?.children?.[0];
      expect(field?.type).toBe('field');
      if (field?.type === 'field') {
        expect(field.definition).toBe('');
        expect(field.id).toBe('RecordNameField');
        expect(field.attributes?.fieldItem).toBe('Record.Name');
      }
    });

    it('should preserve field instance properties', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <fieldInstance>
                <fieldInstanceProperties>
                    <name>uiBehavior</name>
                    <value>readonly</value>
                </fieldInstanceProperties>
                <fieldItem>Record.OwnerId</fieldItem>
                <identifier>RecordOwnerIdField</identifier>
            </fieldInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      const field = region?.children?.[0];
      if (field?.type === 'field') {
        expect(field.attributes?.fieldItem).toBe('Record.OwnerId');
        expect(field.attributes?.uiBehavior).toBe('readonly');
      }
    });

    it('should handle multiple field instance properties', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <fieldInstance>
                <fieldInstanceProperties>
                    <name>uiBehavior</name>
                    <value>required</value>
                </fieldInstanceProperties>
                <fieldInstanceProperties>
                    <name>customProperty</name>
                    <value>customValue</value>
                </fieldInstanceProperties>
                <fieldItem>Record.Name</fieldItem>
                <identifier>RecordNameField</identifier>
            </fieldInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      const field = region?.children?.[0];
      if (field?.type === 'field') {
        expect(field.attributes?.uiBehavior).toBe('required');
        expect(field.attributes?.customProperty).toBe('customValue');
      }
    });
  });

  describe('ComponentInstance as Field', () => {
    it('should detect componentInstance with "field" property as FieldBlockType', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>field</name>
                    <value>AccountName</value>
                </componentInstanceProperties>
                <componentName>force:recordField</componentName>
                <identifier>force_recordField</identifier>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      const field = region?.children?.[0];
      expect(field?.type).toBe('field');
      if (field?.type === 'field') {
        expect(field.definition).toBe('force/recordField');
        expect(field.attributes?.fieldItem).toBe('AccountName');
        expect(field.attributes?.field).toBeUndefined(); // Should be removed
      }
    });
  });

  describe('visibilityRule Preservation', () => {
    it('should preserve visibilityRule on componentInstance with booleanFilter', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>flexipage:richText</componentName>
                <identifier>richText1</identifier>
                <visibilityRule>
                    <booleanFilter>1 AND 2</booleanFilter>
                    <criteria>
                        <leftValue>{!Record.Amount}</leftValue>
                        <operator>GE</operator>
                        <rightValue>1000000</rightValue>
                    </criteria>
                    <criteria>
                        <leftValue>{!Record.StageName}</leftValue>
                        <operator>EQUAL</operator>
                        <rightValue>Closed Won</rightValue>
                    </criteria>
                </visibilityRule>
            </componentInstance>
        </itemInstances>
        <name>sidebar</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      const component = region?.children?.[0];
      if (component?.type === 'block') {
        expect(component.visibilityRule).toBeDefined();
        expect(component.visibilityRule?.booleanFilter).toBe('1 AND 2');
        expect(component.visibilityRule?.criteria).toHaveLength(2);
        expect(component.visibilityRule?.criteria?.[0]).toEqual({
          leftValue: '{!Record.Amount}',
          operator: 'GE',
          rightValue: '1000000',
        });
        expect(component.visibilityRule?.criteria?.[1]).toEqual({
          leftValue: '{!Record.StageName}',
          operator: 'EQUAL',
          rightValue: 'Closed Won',
        });
      }
    });

    it('should preserve visibilityRule on componentInstance without booleanFilter', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>flexipage:richText</componentName>
                <identifier>richText2</identifier>
                <visibilityRule>
                    <criteria>
                        <leftValue>{!$Client.formFactor}</leftValue>
                        <operator>EQUAL</operator>
                        <rightValue>Small</rightValue>
                    </criteria>
                </visibilityRule>
            </componentInstance>
        </itemInstances>
        <name>sidebar</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      const component = region?.children?.[0];
      if (component?.type === 'block') {
        expect(component.visibilityRule).toBeDefined();
        expect(component.visibilityRule?.booleanFilter).toBeUndefined();
        expect(component.visibilityRule?.criteria).toHaveLength(1);
        expect(component.visibilityRule?.criteria?.[0]).toEqual({
          leftValue: '{!$Client.formFactor}',
          operator: 'EQUAL',
          rightValue: 'Small',
        });
      }
    });

    it('should preserve visibilityRule on fieldInstance', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <fieldInstance>
                <fieldItem>Record.Type</fieldItem>
                <identifier>RecordTypeField</identifier>
                <visibilityRule>
                    <booleanFilter>1 AND 2</booleanFilter>
                    <criteria>
                        <leftValue>{!Record.Name}</leftValue>
                        <operator>EQUAL</operator>
                        <rightValue>Acme</rightValue>
                    </criteria>
                    <criteria>
                        <leftValue>{!$Client.formFactor}</leftValue>
                        <operator>EQUAL</operator>
                        <rightValue>Large</rightValue>
                    </criteria>
                </visibilityRule>
            </fieldInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');
      const region = result.fragment.children?.[0];
      const field = region?.children?.[0];
      if (field?.type === 'field') {
        expect(field.visibilityRule).toBeDefined();
        expect(field.visibilityRule?.booleanFilter).toBe('1 AND 2');
        expect(field.visibilityRule?.criteria).toHaveLength(2);
      }
    });
  });

  describe('Facet Embedding', () => {
    it('should embed Facet region as nested child when referenced by component property', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>force:detailPanel</componentName>
            </componentInstance>
        </itemInstances>
        <name>bodyFacet</name>
        <type>Facet</type>
    </flexiPageRegions>
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>body</name>
                    <value>bodyFacet</value>
                </componentInstanceProperties>
                <componentInstanceProperties>
                    <name>title</name>
                    <value>Details</value>
                </componentInstanceProperties>
                <componentName>flexipage:tab</componentName>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const mainRegion = result.fragment.children?.[0];
      const tabComponent = mainRegion?.children?.[0];
      expect(tabComponent?.type).toBe('block');
      if (tabComponent?.type === 'block') {
        expect(tabComponent.definition).toBe('flexipage/tab');
        expect(tabComponent.attributes?.title).toBe('Details');
        expect(tabComponent.attributes?.body).toBeUndefined(); // Should be embedded, not in attributes

        // Check nested region
        expect(tabComponent.children).toBeDefined();
        expect(tabComponent.children?.length).toBe(1);

        const nestedRegion = tabComponent.children?.[0];
        expect(nestedRegion?.type).toBe('region');
        if (nestedRegion?.type === 'region') {
          expect(nestedRegion.name).toBe('body'); // Property key becomes region name
          expect(nestedRegion.children?.length).toBe(1);

          const nestedComponent = nestedRegion.children?.[0];
          expect(nestedComponent?.type).toBe('block');
          if (nestedComponent?.type === 'block') {
            expect(nestedComponent.definition).toBe('force/detailPanel');
          }
        }
      }
    });

    it('should handle multiple Facet embeddings', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <fieldInstance>
                <fieldItem>Record.Name</fieldItem>
            </fieldInstance>
        </itemInstances>
        <name>Facet-column1</name>
        <type>Facet</type>
    </flexiPageRegions>
    <flexiPageRegions>
        <itemInstances>
            <fieldInstance>
                <fieldItem>Record.Phone</fieldItem>
            </fieldInstance>
        </itemInstances>
        <name>Facet-column2</name>
        <type>Facet</type>
    </flexiPageRegions>
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>body</name>
                    <value>Facet-column1</value>
                </componentInstanceProperties>
                <componentName>flexipage:column</componentName>
            </componentInstance>
        </itemInstances>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>body</name>
                    <value>Facet-column2</value>
                </componentInstanceProperties>
                <componentName>flexipage:column</componentName>
            </componentInstance>
        </itemInstances>
        <name>Facet-columns</name>
        <type>Facet</type>
    </flexiPageRegions>
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>columns</name>
                    <value>Facet-columns</value>
                </componentInstanceProperties>
                <componentName>flexipage:fieldSection</componentName>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const mainRegion = result.fragment.children?.[0];
      const fieldSection = mainRegion?.children?.[0];

      if (fieldSection?.type === 'block') {
        // Should have nested "columns" region
        expect(fieldSection.children?.length).toBe(1);
        const columnsRegion = fieldSection.children?.[0];

        if (columnsRegion?.type === 'region') {
          expect(columnsRegion.name).toBe('columns');
          // Should have 2 column components
          expect(columnsRegion.children?.length).toBe(2);

          // Each column should have nested "body" region with a field
          const column1 = columnsRegion.children?.[0];
          if (column1?.type === 'block') {
            const bodyRegion1 = column1.children?.[0];
            expect(bodyRegion1?.type).toBe('region');
            if (bodyRegion1?.type === 'region') {
              expect(bodyRegion1.name).toBe('body');
              const field1 = bodyRegion1.children?.[0];
              expect(field1?.type).toBe('field');
            }
          }
        }
      }
    });
  });

  describe('Mixed Content', () => {
    it('should handle regions with both componentInstance and fieldInstance', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>force:detailPanel</componentName>
            </componentInstance>
        </itemInstances>
        <itemInstances>
            <fieldInstance>
                <fieldItem>Record.Name</fieldItem>
            </fieldInstance>
        </itemInstances>
        <itemInstances>
            <componentInstance>
                <componentName>force:highlightsPanel</componentName>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');

      const region = result.fragment.children?.[0];
      expect(region?.children?.length).toBe(3);
      if (region?.type === 'region') {
        expect(region.children?.[0]?.type).toBe('block');
        expect(region.children?.[1]?.type).toBe('field');
        expect(region.children?.[2]?.type).toBe('block');
      }
    });
  });

  describe('Block Counting', () => {
    it('should count root block', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <template>
        <name>test:template</name>
    </template>
    <type>AppPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');
      expect(result.metadata.blockCount).toBe(1);
    });

    it('should count component blocks', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>force:detailPanel</componentName>
            </componentInstance>
        </itemInstances>
        <itemInstances>
            <componentInstance>
                <componentName>force:highlightsPanel</componentName>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');
      expect(result.metadata.blockCount).toBe(3); // 1 root + 2 components
    });

    it('should count field blocks', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <fieldInstance>
                <fieldItem>Record.Name</fieldItem>
            </fieldInstance>
        </itemInstances>
        <itemInstances>
            <fieldInstance>
                <fieldItem>Record.Phone</fieldItem>
            </fieldInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');
      expect(result.metadata.blockCount).toBe(3); // 1 root + 2 fields
    });
  });

  describe('Error Handling', () => {
    it('should throw error for invalid XML', async () => {
      await expect(
        transformer.transform('<?xml version="1.0"?><broken><tag>', 'test.xml')
      ).rejects.toHaveProperty('message', expect.stringContaining('Invalid FlexiPage XML'));
    });

    it('should throw error for missing FlexiPage root', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<SomethingElse xmlns="http://soap.sforce.com/2006/04/metadata">
</SomethingElse>`;

      await expect(transformer.transform(xml, 'test.xml')).rejects.toHaveProperty(
        'message',
        expect.stringContaining('Invalid FlexiPage XML: missing required elements')
      );
    });
  });

  describe('Array Handling', () => {
    it('should handle single itemInstance as array', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentName>force:detailPanel</componentName>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');
      const region = result.fragment.children?.[0];
      expect(region?.children?.length).toBe(1);
    });

    it('should handle single flexiPageRegion as array', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');
      expect(result.fragment.children?.length).toBe(1);
    });

    it('should handle single valueListItem as array', async () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<FlexiPage xmlns="http://soap.sforce.com/2006/04/metadata">
    <flexiPageRegions>
        <itemInstances>
            <componentInstance>
                <componentInstanceProperties>
                    <name>entityNames</name>
                    <valueList>
                        <valueListItems>
                            <value>Opportunity</value>
                        </valueListItems>
                    </valueList>
                </componentInstanceProperties>
                <componentName>flexipage:recentItems</componentName>
            </componentInstance>
        </itemInstances>
        <name>main</name>
        <type>Region</type>
    </flexiPageRegions>
    <template>
        <name>test:template</name>
    </template>
    <type>RecordPage</type>
</FlexiPage>`;

      const result = await transformer.transform(xml, 'test.xml');
      const region = result.fragment.children?.[0];
      const component = region?.children?.[0];
      if (component?.type === 'block') {
        expect(Array.isArray(component.attributes?.entityNames)).toBe(true);
        expect(component.attributes?.entityNames).toEqual(['Opportunity']);
      }
    });
  });
});
