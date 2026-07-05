/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Vibe-edit context builders for the Schema (Data Model) plugin — zero-code path.
 *
 * Schema opts into vibe-edit with NO descriptors and NO mapper: it renders the
 * semantic hints its cards/rows already carry (`data-object-id` = object apiName;
 * `data-field-id` = "Object::Field"), and the generic `useVibeEdit({ data })`
 * hook auto-discovers those elements. The only thing Schema still supplies is the
 * per-type `buildContext` below — the irreducible escape hatch — because its
 * file-name derivation is genuine control flow, not a DOM-derivable projection:
 * an object maps to `<apiName>.object-meta.xml`, and a field is attributed to its
 * parent object's file. That computed fallback is why a `customBuildContext` map
 * remains even in the zero-code model.
 */
import { type SpatialContext } from '@salesforce/metadata-core-sdk';
import { ObjectNode, SchemaField, SchemaERDData } from '../types/SchemaERDData';

/**
 * Context for a whole object. Kept lean — a compact field summary (api name +
 * type) rather than the full parsed field objects, so the agent gets signal
 * without a wall of JSON. Only `fileName` is included (portable across hosts);
 * `filePath` is intentionally omitted since web-based IDEs may lack file paths.
 */
function objectContext(obj: ObjectNode): SpatialContext {
  return {
    elementType: 'object',
    apiName: obj.apiName,
    attributes: {
      label: obj.label,
      objectType: obj.type,
      fieldCount: obj.fields.length,
      fields: obj.fields.map((f) => `${f.apiName} (${f.dataType})`),
    },
    fileName: `${obj.apiName}.object-meta.xml`,
  };
}

/**
 * Context for a single field. Carries the field's own attributes and names its
 * parent object. The field is attributed to its parent object's metadata file
 * (`<object>.object-meta.xml`) — the computed fallback the generic DOM-derived
 * default cannot produce.
 */
function fieldContext(obj: ObjectNode, field: SchemaField): SpatialContext {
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
    fileName: `${obj.apiName}.object-meta.xml`,
  };
}

/**
 * Build the per-type `customBuildContext` map passed to `useVibeEdit`'s zero-code
 * auto path. Keyed by the semantic element type the auto-discovery infers from
 * the `data-*-id` attributes: `object` (from `data-object-id`) and `field` (from
 * `data-field-id`). Each resolver reads the element's id, looks the record up in
 * the parsed data, and projects the rich context.
 *
 * The parsed `data` is captured in the closure so the resolvers carry Schema's
 * context without the hook needing to know Schema's data shape.
 *
 * @param data the parsed schema ERD data (objects + relationships)
 */
export function schemaBuildContext(data: SchemaERDData): {
  [type: string]: (el: HTMLElement, d: unknown) => SpatialContext | null | undefined;
} {
  const byApiName = new Map(data.objects.map((o) => [o.apiName, o]));

  return {
    object: (el) => {
      const obj = byApiName.get(el.getAttribute('data-object-id') ?? '');
      return obj ? objectContext(obj) : undefined;
    },
    field: (el) => {
      const [objectApiName, fieldApiName] = (el.getAttribute('data-field-id') ?? '').split('::');
      const obj = objectApiName ? byApiName.get(objectApiName) : undefined;
      if (!obj || !fieldApiName) {
        return undefined;
      }
      const field = obj.fields.find((f) => f.apiName === fieldApiName);
      if (field) {
        return fieldContext(obj, field);
      }
      // The object's standard Name field is rendered as a selectable row
      // (ObjectCard's synthetic nameField) but is NOT part of obj.fields. Resolve
      // it to a proper field context rather than letting it fall through to the
      // engine's degraded default (which would emit apiName="Obj::Name" and no
      // fileName). Guard to the literal "Name" so a genuinely-unknown field id
      // still returns undefined.
      if (fieldApiName === 'Name') {
        return {
          elementType: 'field',
          apiName: 'Name',
          parent: obj.apiName,
          attributes: { label: 'Name', isNameField: true },
          fileName: `${obj.apiName}.object-meta.xml`,
        };
      }
      return undefined;
    },
  };
}
