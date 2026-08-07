/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * One pure function per grant type in the permission-set XML. Each takes the
 * root element, normalizes the raw XML shape into the typed model, and returns
 * an alphabetically-sorted array.
 *
 * Implementation notes:
 * - Each parser uses a single-pass loop (push-when-valid) instead of
 *   `.map().filter()` — halves array allocations on large permission sets.
 * - Sort keys are ASCII API names, so a plain `<` comparator replaces
 *   `localeCompare` (roughly 5× faster on thousands of entries).
 */

import {
  ObjectPermission,
  FieldPermission,
  NamedAccess,
  UserPermission,
  TabSetting,
  ApplicationVisibility,
  RecordTypeVisibility,
} from '../types/PermissionSetData.js';
import { arr, str, bool } from './xmlHelpers.js';
import { RawPermissionSet } from './rawTypes.js';

/**
 * Ascii-safe comparator for API names — permission-set element identifiers are
 * always ASCII, so locale-aware collation adds no value and measurable cost.
 */
const byString =
  <T>(pick: (v: T) => string) =>
  (a: T, b: T): number => {
    const av = pick(a);
    const bv = pick(b);
    if (av === bv) {
      return 0;
    }
    return av < bv ? -1 : 1;
  };

/**
 * Dedup helper — a malformed file (two `<objectPermissions>` blocks for the
 * same object, a merge-conflict artifact, an admin who ran two retrieves) yields
 * duplicate rows keyed the same. Downstream those would collide on React keys
 * and share expand/collapse state. Last-write-wins matches what Salesforce
 * itself does when deploying a duplicate.
 */
function dedupeBy<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Map<string, T>();
  for (const item of items) {
    seen.set(key(item), item);
  }
  return Array.from(seen.values());
}

export function parseObjectPermissions(root: RawPermissionSet): ObjectPermission[] {
  const out: ObjectPermission[] = [];
  for (const op of arr(root.objectPermissions)) {
    const object = str(op.object);
    if (!object) {
      continue;
    }
    out.push({
      object,
      allowRead: bool(op.allowRead),
      allowCreate: bool(op.allowCreate),
      allowEdit: bool(op.allowEdit),
      allowDelete: bool(op.allowDelete),
      viewAllRecords: bool(op.viewAllRecords),
      viewAllFields: bool(op.viewAllFields),
      modifyAllRecords: bool(op.modifyAllRecords),
    });
  }
  return dedupeBy(out, (p) => p.object).sort(byString((p) => p.object));
}

export function parseFieldPermissions(root: RawPermissionSet): FieldPermission[] {
  const out: FieldPermission[] = [];
  for (const fp of arr(root.fieldPermissions)) {
    const field = str(fp.field);
    // Salesforce Metadata API always emits `Object.Field` — an undotted entry
    // is malformed and can't be grouped under any object by the UI, so skip
    // rather than silently misfile it.
    if (!field || field.indexOf('.') < 0) {
      continue;
    }
    out.push({
      field,
      readable: bool(fp.readable),
      editable: bool(fp.editable),
    });
  }
  return dedupeBy(out, (p) => p.field).sort(byString((p) => p.field));
}

export function parseUserPermissions(root: RawPermissionSet): UserPermission[] {
  const out: UserPermission[] = [];
  for (const up of arr(root.userPermissions)) {
    const name = str(up.name);
    if (name) {
      out.push({ name, enabled: bool(up.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseApexClasses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const ca of arr(root.classAccesses)) {
    const name = str(ca.apexClass);
    if (name) {
      out.push({ name, enabled: bool(ca.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseApexPages(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const pa of arr(root.pageAccesses)) {
    const name = str(pa.apexPage);
    if (name) {
      out.push({ name, enabled: bool(pa.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseCustomPermissions(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const cp of arr(root.customPermissions)) {
    const name = str(cp.name);
    if (name) {
      out.push({ name, enabled: bool(cp.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseFlowAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const fa of arr(root.flowAccesses)) {
    const name = str(fa.flow);
    if (name) {
      out.push({ name, enabled: bool(fa.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseTabSettings(root: RawPermissionSet): TabSetting[] {
  const out: TabSetting[] = [];
  for (const ts of arr(root.tabSettings)) {
    const tab = str(ts.tab);
    if (tab) {
      out.push({ tab, visibility: str(ts.visibility) ?? 'Unknown' });
    }
  }
  return out.sort(byString((p) => p.tab));
}

export function parseApplicationVisibilities(root: RawPermissionSet): ApplicationVisibility[] {
  const out: ApplicationVisibility[] = [];
  for (const av of arr(root.applicationVisibilities)) {
    const application = str(av.application);
    if (!application) {
      continue;
    }
    out.push({
      application,
      visible: bool(av.visible),
      default: bool(av.default),
    });
  }
  return out.sort(byString((p) => p.application));
}

export function parseCustomMetadataTypeAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const c of arr(root.customMetadataTypeAccesses)) {
    const name = str(c.name);
    if (name) {
      out.push({ name, enabled: bool(c.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseCustomSettingAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const c of arr(root.customSettingAccesses)) {
    const name = str(c.name);
    if (name) {
      out.push({ name, enabled: bool(c.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseExternalDataSourceAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const e of arr(root.externalDataSourceAccesses)) {
    const name = str(e.externalDataSource);
    if (name) {
      out.push({ name, enabled: bool(e.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseExternalCredentialPrincipalAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const e of arr(root.externalCredentialPrincipalAccesses)) {
    const name = str(e.externalCredentialPrincipal);
    if (name) {
      out.push({ name, enabled: bool(e.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseAgentAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const a of arr(root.agentAccesses)) {
    // Metadata uses `<agent>` (matches the Agent Bot API name); older sources
    // occasionally use `<agentName>` — accept either so both shapes parse.
    const name = str(a.agent) || str(a.agentName);
    if (name) {
      out.push({ name, enabled: bool(a.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseServicePresenceStatusAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const s of arr(root.servicePresenceStatusAccesses)) {
    const name = str(s.servicePresenceStatus);
    if (name) {
      out.push({ name, enabled: bool(s.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseGenComputingSummaryDefAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const g of arr(root.genComputingSummaryDefAccess)) {
    // Metadata uses `<name>`; older sources may use `<configName>` — accept
    // either so both shapes parse.
    const name = str(g.name) || str(g.configName);
    if (name) {
      out.push({ name, enabled: bool(g.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseEmailRoutingAddressAccesses(root: RawPermissionSet): NamedAccess[] {
  const out: NamedAccess[] = [];
  for (const e of arr(root.emailRoutingAddressAccesses)) {
    // Metadata uses `<emailRoutingAddressName>`; older sources may use `<name>`
    // — accept either so both shapes parse.
    const name = str(e.emailRoutingAddressName) || str(e.name);
    if (name) {
      out.push({ name, enabled: bool(e.enabled) });
    }
  }
  return out.sort(byString((p) => p.name));
}

export function parseRecordTypeVisibilities(root: RawPermissionSet): RecordTypeVisibility[] {
  const out: RecordTypeVisibility[] = [];
  for (const rt of arr(root.recordTypeVisibilities)) {
    const recordType = str(rt.recordType);
    if (!recordType) {
      continue;
    }
    out.push({
      recordType,
      visible: bool(rt.visible),
      default: bool(rt.default),
    });
  }
  return out.sort(byString((p) => p.recordType));
}
