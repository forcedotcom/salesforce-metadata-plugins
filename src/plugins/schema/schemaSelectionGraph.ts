/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Schema SelectionGraph (C1) — the plugin's ENTIRE vibe-edit contribution.
 *
 * One forward projection of the parsed ERD into the normalized `SelectableNode`
 * contract, plus the two id helpers the ObjectCard/FieldRow components use to
 * stamp `data-mv-id`. Because the ids are derived from stable identity (object
 * apiName; `object::field` for fields) via the shared `structuralId`, the id the
 * parser emits and the id the UI renders are identical BY CONSTRUCTION — so the
 * generic core-sdk engine resolves a selected element by pure `Map.get(id)`,
 * with NO per-element buildContext, NO `::`-split inverse resolver, NO descriptor.
 *
 * Contrast with the Option-2 `schemaBuildContext` (~113 lines: objectContext +
 * fieldContext projection + the `::`-split runtime inverse + the synthetic-Name
 * special case). Here it's a single emit walk; the inverse is gone.
 */
import { structuralId, sfdxPath, type SelectableNode } from '@salesforce/metadata-core-sdk';
import { ObjectNode, SchemaField, SchemaERDData } from './types/SchemaERDData.js';

/** Deterministic id for an object node — keyed on its (globally-unique) apiName. */
export function objectNodeId(objectApiName: string): string {
  return structuralId('', 'object', objectApiName);
}

/** Deterministic id for a field node — keyed on object apiName + field apiName. */
export function fieldNodeId(objectApiName: string, fieldApiName: string): string {
  return structuralId(objectNodeId(objectApiName), 'field', fieldApiName);
}

/** The synthetic standard "Name" field ObjectCard renders (not in obj.fields). */
const NAME_FIELD_API = 'Name';

/** Project one object + its fields (incl. the synthetic Name row) into nodes. */
function objectToNodes(obj: ObjectNode, objectsRoot: string): SelectableNode[] {
  const objId = objectNodeId(obj.apiName);
  const objectFile = sfdxPath({ type: 'object', apiName: obj.apiName, objectsRoot });
  // Schema has no decomposed fields — inline fields inherit the object's file
  const fieldFile = objectFile;

  const fieldNode = (apiName: string, extra: Record<string, unknown>): SelectableNode => ({
    id: fieldNodeId(obj.apiName, apiName),
    type: 'field',
    apiName,
    parentId: objId,
    attributes: extra,
    filePath: fieldFile,
  });

  return [
    {
      id: objId,
      type: 'object',
      apiName: obj.apiName,
      attributes: { label: obj.label, objectType: obj.type },
      filePath: objectFile,
    },
    // The synthetic Name row ObjectCard always renders.
    fieldNode(NAME_FIELD_API, { isNameField: true }),
    ...obj.fields.map((f: SchemaField) =>
      fieldNode(f.apiName, {
        label: f.label,
        dataType: f.dataType,
        isRelationship: f.isRelationship,
        ...(f.referenceTo ? { referenceTo: f.referenceTo } : {}),
        ...(f.relationshipType ? { relationshipType: f.relationshipType } : {}),
      })
    ),
  ];
}

/**
 * Emit the full Schema SelectionGraph. Used by SchemaParser.getSelectableNodes()
 * (host-side) and — because the ids are identity-derived — matched exactly by the
 * ids ObjectCard/FieldRow render.
 */
export function schemaSelectableNodes(data: SchemaERDData): SelectableNode[] {
  const objectsRoot = data.metadata.objectsRoot;
  if (!objectsRoot) {
    throw new Error('schemaSelectableNodes: data.metadata.objectsRoot is required');
  }
  return data.objects.flatMap((obj: ObjectNode) => objectToNodes(obj, objectsRoot));
}
