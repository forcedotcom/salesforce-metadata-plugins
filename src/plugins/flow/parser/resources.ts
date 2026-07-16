/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Toolbox resource collection.
 *
 * Assembles the sidebar's "Resources" tree the way Flow Builder presents it:
 *  - `<variables>` are sub-categorized by data type (Apex / collection / record
 *    / primitive) rather than shown as one flat list.
 *  - constants / formulas / choices / textTemplates / stages map directly.
 *  - SYNTHESIZED resources with no standalone XML but visible in the Toolbox:
 *    each decision rule ("Decision Outcomes") and every element that stores
 *    its output automatically ("Outputs from X", "Y from Create Y").
 */

import type {
  FlowChoice,
  FlowConstant,
  FlowFormula,
  FlowNamedResource,
  FlowResource,
  FlowResourceCategory,
} from '../types/FlowData.js';
import { XmlValue, arr, bool, str, unwrapRule } from './xmlPrimitives.js';

/**
 * Emit one `recordOutput` resource per Create/Update-style element that keeps
 * automatic outputs enabled. Called from `collectResources` for the specific
 * tags (currently just `recordCreates`) that produce a single record variable.
 */
function autoStoresRecord(tag: string, flow: Record<string, unknown>, out: FlowResource[]): void {
  for (const raw of arr(flow[tag] as XmlValue)) {
    const el = raw as Record<string, unknown>;
    const name = str(el.name);
    if (!name) {
      continue;
    }
    if (str(el.storeOutputAutomatically) === 'false') {
      continue;
    }
    const label = str(el.label) ?? name;
    const object = str(el.object) ?? 'Record';
    out.push({
      name: `${object} from ${label}`,
      category: 'recordOutput',
      dataType: object,
      detail: `from ${label}`,
    });
  }
}

/** Build the Toolbox resource list — see file-level docstring. */
export function collectResources(
  flow: Record<string, unknown>,
  formulas: FlowFormula[],
  constants: FlowConstant[],
  choices: FlowChoice[],
  textTemplates: FlowNamedResource[],
  stages: FlowNamedResource[]
): FlowResource[] {
  const out: FlowResource[] = [];

  for (const raw of arr(flow.variables as XmlValue)) {
    const v = raw as Record<string, unknown>;
    const name = str(v.name);
    if (!name) {
      continue;
    }
    const dataType = str(v.dataType) ?? 'String';
    const isCollection = bool(v.isCollection);
    const objectType = str(v.objectType); // set when the variable is an SObject
    const ioHint =
      bool(v.isInput) && bool(v.isOutput)
        ? 'In/Out'
        : bool(v.isInput)
          ? 'Input'
          : bool(v.isOutput)
            ? 'Output'
            : undefined;

    let category: FlowResourceCategory;
    let typeLabel = dataType;
    if (dataType === 'Apex') {
      category = 'apexVariable';
      typeLabel = str(v.apexClass) ?? 'Apex';
    } else if (objectType || dataType === 'SObject') {
      category = 'recordVariable';
      typeLabel = objectType ?? 'SObject';
    } else if (isCollection) {
      category = 'collectionVariable';
    } else {
      category = 'variable';
    }
    out.push({
      name,
      category,
      dataType: `${typeLabel}${isCollection ? '[]' : ''}`,
      detail: ioHint,
    });
  }

  for (const c of constants) {
    out.push({ name: c.name, category: 'constant', dataType: c.dataType, detail: c.value });
  }
  for (const f of formulas) {
    out.push({ name: f.name, category: 'formula', dataType: f.dataType, detail: f.expression });
  }
  for (const c of choices) {
    out.push({
      name: c.name,
      category: 'choice',
      dataType: c.dataType,
      detail: c.kind === 'dynamic' ? 'Dynamic' : undefined,
    });
  }
  for (const t of textTemplates) {
    out.push({ name: t.name, category: 'textTemplate', detail: t.detail });
  }
  for (const s of stages) {
    out.push({ name: s.name, category: 'stage', detail: s.detail });
  }

  // Synthesized: automatic outputs from action/subflow + record elements.
  const autoStores = (
    tag: string,
    makeName: (label: string, name: string) => string,
    category: FlowResourceCategory,
    objKey?: string
  ) => {
    for (const raw of arr(flow[tag] as XmlValue)) {
      const el = raw as Record<string, unknown>;
      const name = str(el.name);
      if (!name) {
        continue;
      }
      // Record lookups default to auto-store unless explicitly false; others
      // require storeOutputAutomatically=true.
      const auto =
        bool(el.storeOutputAutomatically) ||
        (tag === 'recordLookups' && str(el.storeOutputAutomatically) !== 'false');
      if (!auto) {
        continue;
      }
      const label = str(el.label) ?? name;
      out.push({
        name: makeName(label, name),
        category,
        dataType: objKey ? str(el[objKey]) : undefined,
        detail: `from ${label}`,
      });
    }
  };
  autoStores('actionCalls', (label) => `Outputs from ${label}`, 'actionOutput');
  autoStores('subflows', (label) => `Outputs from ${label}`, 'actionOutput');
  autoStores('recordLookups', (label) => label, 'recordOutput', 'object');
  // Create/Update record elements expose a "{Object} from {Label}" record var.
  autoStoresRecord('recordCreates', flow, out);

  // Synthesized: each decision rule is a referenceable "Decision Outcome".
  for (const raw of arr(flow.decisions as XmlValue)) {
    const d = raw as Record<string, unknown>;
    for (const ruleRaw of arr(d.rules as XmlValue)) {
      const rule = unwrapRule(ruleRaw);
      const name = str(rule.label) ?? str(rule.name);
      if (name) {
        out.push({
          name,
          category: 'decisionOutcome',
          detail: `from ${str(d.label) ?? str(d.name)}`,
        });
      }
    }
  }

  return out;
}
