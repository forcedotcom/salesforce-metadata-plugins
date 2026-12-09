/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { TranslationItem } from '@salesforce/metadata-core-sdk';
import type { SchemaERDData } from './types/SchemaERDData';

/**
 * Which Schema labels are translatable, and how a translation lands in
 * {@link SchemaERDData}. The plugin owns this knowledge; the host never sees the
 * data shape, only the opaque {@link TranslationItem}s.
 *
 * Only display `label`s are touched. `apiName` is the identity that edges,
 * selection and edit prompts key on, so it is never read from a translation.
 */

/** Stable key for an object label. */
export const objectLabelKey = (objectApiName: string): string => `object:${objectApiName}`;

/** Stable key for a field label. */
export const fieldLabelKey = (objectApiName: string, fieldApiName: string): string =>
  `field:${objectApiName}.${fieldApiName}`;

/** List every object and field label in the diagram. */
export function collectSchemaTranslationItems(data: SchemaERDData): TranslationItem[] {
  const items: TranslationItem[] = [];
  for (const obj of data.objects ?? []) {
    if (!obj?.apiName) {
      continue;
    }
    items.push({
      key: objectLabelKey(obj.apiName),
      type: 'object',
      apiName: obj.apiName,
      label: obj.label,
    });
    for (const field of obj.fields ?? []) {
      if (!field?.apiName) {
        continue;
      }
      items.push({
        key: fieldLabelKey(obj.apiName, field.apiName),
        type: 'field',
        apiName: field.apiName,
        parent: obj.apiName,
        label: field.label,
      });
    }
  }
  return items;
}

/**
 * Return `data` with translated labels applied. Never mutates the input and
 * returns the same reference when nothing changed. A missing or blank translation
 * keeps the master label.
 */
export function applySchemaTranslations(
  data: SchemaERDData,
  translations: Record<string, string>
): SchemaERDData {
  let changed = false;
  const objects = data.objects.map((obj) => {
    const objLabel = translations[objectLabelKey(obj.apiName)];
    const nextObjLabel = objLabel && objLabel !== obj.label ? objLabel : obj.label;
    let fieldsChanged = false;
    const fields = (obj.fields ?? []).map((field) => {
      const fieldLabel = translations[fieldLabelKey(obj.apiName, field.apiName)];
      if (fieldLabel && fieldLabel !== field.label) {
        fieldsChanged = true;
        return { ...field, label: fieldLabel };
      }
      return field;
    });
    if (nextObjLabel === obj.label && !fieldsChanged) {
      return obj;
    }
    changed = true;
    return { ...obj, label: nextObjLabel, fields: fieldsChanged ? fields : obj.fields };
  });
  return changed ? { ...data, objects } : data;
}
