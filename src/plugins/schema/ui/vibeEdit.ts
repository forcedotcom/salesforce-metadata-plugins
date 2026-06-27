/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Vibe-edit selection mapper for the Schema (Data Model) plugin.
 *
 * This is the small, plugin-specific residue the generic `useVibeEdit()` hook
 * (in core-sdk) cannot own (see ARCHITECTURE.md §5): it turns the raw marquee
 * selection — whole objects and/or individual fields, identified via the
 * `data-mv-*` DOM contract — into structured `SpatialContext[]`. The hook owns
 * everything else (overlay, panel, toggle, chip generation, and the
 * SUBMIT_EDIT handoff).
 *
 * Schema is the "code escape-hatch" consumer: its file-path derivation is genuine
 * control flow, not a declarative projection. A decomposed field points at its
 * own `.field-meta.xml` (`field.sourceFilePath`); an inline field falls back to
 * the parent object's `.object-meta.xml`. That fallback is why Schema cannot use
 * the deferred declarative descriptor and must supply a `map` function.
 */
import { type SelectedItem, type SpatialContext } from '@salesforce/metadata-core-sdk';
import { ObjectNode, SchemaField, SchemaERDData } from '../types/SchemaERDData';

/** A single selected field, identified by its object + field api names. */
export interface FieldSelection {
  objectApiName: string;
  fieldApiName: string;
}

/** The user's current ERD selection: whole objects and/or individual fields. */
export interface Selection {
  objectApiNames: string[];
  fields: FieldSelection[];
}

/**
 * Build the `.object-meta.xml` path for an object under the parsed objects
 * root, following the standard SFDX source layout
 * (`objects/<ApiName>/<ApiName>.object-meta.xml`). The host/agent uses this to
 * locate the file; the POC relies on semantic identity (apiName) rather than
 * precise source ranges.
 */
function objectFilePath(objectsRoot: string, apiName: string): string {
  const root = objectsRoot.replace(/\/+$/, '');
  return `${root}/${apiName}/${apiName}.object-meta.xml`;
}

/**
 * Context for a whole object. Kept lean — a compact field summary (api name +
 * type) rather than the full parsed field objects, so the agent gets signal
 * without a wall of JSON.
 *
 * Only includes `fileName` (portable across all hosts). `filePath` is intentionally
 * excluded since not all host environments (e.g., web-based IDEs) have access to
 * the file system.
 */
function objectContext(obj: ObjectNode, objectsRoot: string): SpatialContext {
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
function fieldContext(obj: ObjectNode, field: SchemaField, objectsRoot: string): SpatialContext {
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
 * Translate the raw marquee selection into the schema `Selection` model.
 * 'object' items become object selections; 'field' items (id =
 * "Object::Field", per `fieldElementId`) become field selections.
 */
function toSelection(selected: SelectedItem[]): Selection {
  const objectApiNames: string[] = [];
  const fields: FieldSelection[] = [];
  for (const item of selected) {
    if (item.type === 'object') {
      objectApiNames.push(item.id);
    } else if (item.type === 'field') {
      const [objectApiName, fieldApiName] = item.id.split('::');
      if (objectApiName && fieldApiName) {
        fields.push({ objectApiName, fieldApiName });
      }
    }
  }
  return { objectApiNames, fields };
}

/**
 * Map the marquee selection → `SpatialContext[]` for the Schema vibe-edit hook.
 *
 * Field-level selections come first (most specific), then whole-object
 * selections (de-duped on exact object repeats). Field and object intents are
 * kept distinct, so an object picked alongside one of its fields yields both
 * contexts. This is the body of the former `submitVibeEdit`, refactored into a
 * pure mapper the `useVibeEdit()` hook drives for both chips and the handoff.
 *
 * @param selected raw marquee selection (type + id), in selection order
 * @param data     the parsed schema ERD data (objects + objectsRoot)
 */
export function schemaSelectionToContext(
  selected: SelectedItem[],
  data: SchemaERDData
): SpatialContext[] {
  const selection = toSelection(selected);
  const objectsRoot = data.metadata.objectsRoot ?? '';
  const byApiName = new Map(data.objects.map((o) => [o.apiName, o]));

  const attachments: SpatialContext[] = [];

  // Field-level selections first (most specific).
  for (const sel of selection.fields) {
    const obj = byApiName.get(sel.objectApiName);
    if (!obj) continue;
    const field = obj.fields.find((f) => f.apiName === sel.fieldApiName);
    if (!field) continue;
    attachments.push(fieldContext(obj, field, objectsRoot));
  }

  // Whole-object selections. Field and object selections are distinct intents,
  // so keep both if the user picked both; de-dupe only exact object repeats.
  const seenObjects = new Set<string>();
  for (const apiName of selection.objectApiNames) {
    if (seenObjects.has(apiName)) continue;
    seenObjects.add(apiName);
    const obj = byApiName.get(apiName);
    if (!obj) continue;
    attachments.push(objectContext(obj, objectsRoot));
  }

  return attachments;
}
