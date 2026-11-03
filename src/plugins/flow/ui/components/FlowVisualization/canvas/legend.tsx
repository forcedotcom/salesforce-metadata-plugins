/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Legend rows are icon-led: each swatch is the real element tile (category
 * color + the actual SLDS glyph) exactly as it renders on canvas. Color alone
 * can't carry the legend — three categories sit in the blue/violet range and
 * are near-indistinguishable as bare swatches — so the glyph is what the
 * reader matches on, with color reinforcing the category. Each category row
 * uses a representative element's icon (e.g. Decision's signpost stands for
 * Logic).
 *
 * Emits the shared `LegendItem` shape from core-sdk so the whole plugin
 * family renders legends through the same `<LegendPanel>` component (matches
 * Agent plugin).
 */

import React from 'react';
import type { LegendItem } from '@salesforce/metadata-core-sdk/components';
import { SCHEMA_TOKENS as T } from '../theme';
import { ShapedTile } from '../ShapedTile';
import type { FlowModelView, FlowNodeKind } from '../../../../types/FlowData';
import { t } from '../../../i18n';
import { tp } from '../../../i18n/parserLabels';

function LegendTile({ kind }: { kind: FlowNodeKind }) {
  return <ShapedTile kind={kind} size={26} glyph={14} />;
}

/**
 * Connector / Fault Path rows can't be represented by an element tile — they
 * describe an edge style, not a node. A short SVG line stroke stands in.
 */
function LineSwatch({ color, dashed }: { color: string; dashed?: boolean }) {
  return (
    <svg width="30" height="10" style={{ display: 'block' }}>
      <line
        x1="1"
        y1="5"
        x2="29"
        y2="5"
        stroke={color}
        strokeWidth="2.5"
        strokeDasharray={dashed ? '5 4' : undefined}
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Canonical kind order for the legend, grouped the way Flow Builder groups
 * its palette (terminals, interaction, logic, data, action, subflow). Only
 * kinds present in the current flow get a row — see `buildLegend`.
 */
export const LEGEND_KIND_ORDER: FlowNodeKind[] = [
  'start',
  'screen',
  'setScreenProperty',
  'decision',
  'loop',
  'assignment',
  'addPromptInstructions',
  'collectionProcessor',
  'collectionSort',
  'wait',
  'transform',
  'customError',
  'recordLookup',
  'recordCreate',
  'recordUpdate',
  'recordDelete',
  'recordRollback',
  'action',
  'apexAction',
  'apexPluginCall',
  'emailAction',
  'externalCallout',
  'routeWork',
  'addScreenPop',
  'addSkillRequirement',
  'checkAvailability',
  'stage',
  'interactiveStep',
  'subflow',
  'end',
];

/**
 * Legend-only overrides for a kind's row label. Used for two cases:
 * - Kinds whose nodes may not carry a `typeLabel` (start/end).
 * - Kinds that share one `typeLabel` in the parser (both collection processors
 *   report "Collection") but need distinct legend rows so the reader can tell
 *   Filter from Sort at a glance.
 */
export const KIND_LABEL: Partial<Record<FlowNodeKind, string>> = {
  start: 'Start',
  end: 'End',
  collectionProcessor: 'Collection Filter',
  collectionSort: 'Collection Sort',
  apexAction: 'Apex Action',
  emailAction: 'Email Action',
  routeWork: 'Route Work',
  addScreenPop: 'Add Screen',
  addPromptInstructions: 'Add Prompt Instructions',
};

/**
 * Build the legend from the elements actually present in this flow: one row
 * per distinct kind (icon-led, labeled with that kind's own type label),
 * ordered by category. Connector / Fault Path rows appear only when such
 * edges exist, so the legend never advertises something the diagram doesn't
 * contain.
 */
export function buildLegend(model: FlowModelView): LegendItem[] {
  const present = new Set<FlowNodeKind>(model.nodes.map((n) => n.kind));
  const labelFor = (kind: FlowNodeKind): string =>
    KIND_LABEL[kind] ?? model.nodes.find((n) => n.kind === kind)?.typeLabel ?? kind;

  const items: LegendItem[] = LEGEND_KIND_ORDER.filter((k) => present.has(k)).map((kind) => ({
    key: kind,
    icon: <LegendTile kind={kind} />,
    label: tp(labelFor(kind)),
  }));

  if (model.edges.some((e) => !e.isFault)) {
    items.push({
      key: 'connector',
      icon: <LineSwatch color={T.edgeNeutral} />,
      label: t('edge.connector'),
    });
  }
  if (model.edges.some((e) => e.isFault)) {
    items.push({
      key: 'fault',
      icon: <LineSwatch color={T.statusNegative} dashed />,
      label: t('edge.faultPath'),
    });
  }
  return items;
}
