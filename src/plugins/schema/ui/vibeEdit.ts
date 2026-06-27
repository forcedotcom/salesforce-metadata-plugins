/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Vibe-edit smart-discovery descriptors for the Schema (Data Model) plugin.
 *
 * Phase 3: instead of hand-stamping the `data-mv-*` contract and supplying a
 * `spec.map`, Schema declares one descriptor per selectable element type. The
 * generic `useVibeEdit()` hook (core-sdk) auto-tags the DOM by these selectors
 * and builds context from each descriptor's `buildContext`. Schema's cards/rows
 * already render the semantic hints these selectors key on (`data-object-id`,
 * `data-field-id`), so no manual tagging remains.
 *
 * Schema is the "code escape-hatch" consumer: its file-path derivation is genuine
 * control flow, not a declarative projection. A decomposed field points at its
 * own `.field-meta.xml` (`field.sourceFilePath`); an inline field falls back to
 * the parent object's `.object-meta.xml`. That fallback is why Schema supplies a
 * `buildContext` per type rather than relying on the hook's DOM-derived default.
 */
import {
  type SelectableElementDescriptor,
  type SpatialContext,
} from '@salesforce/metadata-core-sdk';
import { ObjectNode, SchemaField, SchemaERDData } from '../types/SchemaERDData';

/**
 * Context for a whole object. Kept lean — a compact field summary (api name +
 * type) rather than the full parsed field objects, so the agent gets signal
 * without a wall of JSON.
 *
 * Only includes `fileName` (portable across all hosts). `filePath` is intentionally
 * excluded since not all host environments (e.g., web-based IDEs) have access to
 * the file system.
 */
function objectContext(obj: ObjectNode): SpatialContext {
  const fileName = `${obj.apiName}.object-meta.xml`;
  return {
    elementType: 'object',
    apiName: obj.apiName,
    attributes: {
      label: obj.label,
      objectType: obj.type,
      fieldCount: obj.fields.length,
      fields: obj.fields.map((f) => `${f.apiName} (${f.dataType})`),
    },
    fileName,
  };
}

/**
 * Context for a single field. Carries the field's own attributes and names its
 * parent object.
 *
 * Only includes `fileName` (portable across all hosts). `filePath` is intentionally
 * excluded since not all host environments (e.g., web-based IDEs) have access to
 * the file system. For decomposed fields, `fileName` is extracted from the path
 * (e.g., "fieldName.field-meta.xml"); for inline fields, it defaults to the
 * parent object's file name (e.g., "Account.object-meta.xml").
 */
function fieldContext(obj: ObjectNode, field: SchemaField): SpatialContext {
  // Decomposed field: field.sourceFilePath is the file name (e.g., "fieldName.field-meta.xml")
  // Inline field: fall back to object's object-meta.xml
  const fileName = field.sourceFilePath?.split('/').pop() ?? `${obj.apiName}.object-meta.xml`;

  return {
    elementType: 'field',
    apiName: field.apiName,
    parent: obj.apiName,
    attributes: {
      label: field.label,
      dataType: field.dataType,
      isRelationship: field.isRelationship,
      ...(field.referenceTo ? { referenceTo: field.referenceTo } : {}),
      ...(field.relationshipType ? { relationshipType: field.relationshipType } : {}),
      ...(field.required != null ? { required: field.required } : {}),
      ...(field.isExternalId != null ? { isExternalId: field.isExternalId } : {}),
    },
    fileName,
  };
}

/**
 * Build the smart-discovery descriptors for Schema's two selectable element
 * types. `getId` reads the semantic hint each card/row renders (`data-object-id`
 * = apiName; `data-field-id` = "Object::Field"); `buildContext` resolves that id
 * back to the parsed object/field and projects the rich context (incl. the
 * decomposed-field source-file fallback that the generic default can't produce).
 *
 * Returned to `useVibeEdit({ spec: { descriptors } })`. The data is captured in
 * the closure so the descriptors carry plugin context without the hook needing
 * to know Schema's data shape.
 *
 * @param data the parsed schema ERD data (objects + objectsRoot)
 */
export function schemaSelectionDescriptors(data: SchemaERDData): SelectableElementDescriptor[] {
  const byApiName = new Map(data.objects.map((o) => [o.apiName, o]));

  return [
    {
      type: 'object',
      selector: '[data-object-id]',
      getId: (el) => el.getAttribute('data-object-id') ?? '',
      getLabel: (el) => el.getAttribute('data-object-id') ?? '',
      buildContext: (el) => {
        const obj = byApiName.get(el.getAttribute('data-object-id') ?? '');
        return obj ? objectContext(obj) : undefined;
      },
    },
    {
      type: 'field',
      selector: '[data-field-id]',
      getId: (el) => el.getAttribute('data-field-id') ?? '',
      getLabel: (el) => (el.getAttribute('data-field-id') ?? '').split('::')[1] ?? '',
      getVariant: () => 'primary',
      buildContext: (el) => {
        const [objectApiName, fieldApiName] = (el.getAttribute('data-field-id') ?? '').split('::');
        const obj = objectApiName ? byApiName.get(objectApiName) : undefined;
        const field = obj?.fields.find((f) => f.apiName === fieldApiName);
        return obj && field ? fieldContext(obj, field) : undefined;
      },
    },
  ];
}
