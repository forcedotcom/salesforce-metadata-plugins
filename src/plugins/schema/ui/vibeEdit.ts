/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Vibe-edit handoff for the Schema (Data Model) plugin.
 *
 * Turns the user's current ERD selection (whole objects and/or individual
 * fields) plus their natural-language prompt into an `EditRequest` and sends it
 * to the host via `SUBMIT_EDIT`. The host owns delivery to whatever coding
 * agent the platform embeds — this module is platform-agnostic and only speaks
 * the core-sdk message contract.
 */
import {
  sendToHost,
  WebviewMessageType,
  type EditRequest,
  type SpatialContext,
} from '@salesforce/metadata-core-sdk';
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

/** True when the selection has at least one object or field. */
export function isSelectionEmpty(selection: Selection): boolean {
  return selection.objectApiNames.length === 0 && selection.fields.length === 0;
}

/** Total count of selected elements (objects + fields). */
export function selectionCount(selection: Selection): number {
  return selection.objectApiNames.length + selection.fields.length;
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
 */
function objectContext(obj: ObjectNode, objectsRoot: string): SpatialContext {
  return {
    elementType: 'object',
    apiName: obj.apiName,
    attributes: {
      label: obj.label,
      objectType: obj.type,
      fieldCount: obj.fields.length,
      fields: obj.fields.map((f) => `${f.apiName} (${f.dataType})`),
    },
    filePath: objectFilePath(objectsRoot, obj.apiName),
  };
}

/**
 * Context for a single field. Carries the field's own attributes and names its
 * parent object. Points the agent at the field's own `.field-meta.xml` when the
 * source is decomposed (the common SFDX layout); otherwise falls back to the
 * object's `.object-meta.xml` where inline fields live.
 */
function fieldContext(obj: ObjectNode, field: SchemaField, objectsRoot: string): SpatialContext {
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
    filePath: field.sourceFilePath ?? objectFilePath(objectsRoot, obj.apiName),
  };
}

/**
 * Assemble an EditRequest from the current selection and the user's prompt,
 * then hand it to the host. Field selections produce field-level context;
 * object selections produce object-level context.
 *
 * @returns true if the message was dispatched to a host channel.
 */
export function submitVibeEdit(prompt: string, selection: Selection, data: SchemaERDData): boolean {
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

  // Whole-object selections. Skip objects already represented by a field
  // selection? No — they're distinct intents, so keep both if the user picked
  // both. De-dupe only exact object repeats.
  const seenObjects = new Set<string>();
  for (const apiName of selection.objectApiNames) {
    if (seenObjects.has(apiName)) continue;
    seenObjects.add(apiName);
    const obj = byApiName.get(apiName);
    if (!obj) continue;
    attachments.push(objectContext(obj, objectsRoot));
  }

  const request: EditRequest = {
    prompt: prompt.trim(),
    attachments,
  };

  return sendToHost({
    type: WebviewMessageType.SUBMIT_EDIT,
    payload: request,
  });
}
