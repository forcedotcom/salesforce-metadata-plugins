/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Resources panel — the categorized "Manager" list of flow resources
 * (variables, constants, formulas, choices, stages, decision outcomes,
 * templates, etc.). Groups are shown in canonical Flow Builder order with
 * an icon and count per category; each row shows the resource name with its
 * type folded into the tooltip.
 */

import React, { useState } from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import {
  ChevronDown,
  ChevronRight,
  Database,
  FileText,
  Flag,
  GitBranch,
  Hash,
  ListChecks,
  Sigma,
  Terminal,
  TypeIcon,
  Zap,
} from '../ChromeIcons';
import type {
  FlowModelView,
  FlowResourceCategoryView,
  FlowResourceView,
} from '../../../../types/FlowData';
import { EmptyHint, Section } from './primitives';
import { t } from '../../../i18n';
import { tp } from '../../../i18n/parserLabels';

// Toolbox category display order + titles (mirrors Flow Builder's Manager tab).
const RESOURCE_CATEGORY_ORDER: Array<{ key: FlowResourceCategoryView; title: string }> = [
  { key: 'actionOutput', title: 'Actions' },
  { key: 'apexVariable', title: 'Apex-Defined Variables' },
  { key: 'collectionVariable', title: 'Collection Variables' },
  { key: 'constant', title: 'Constants' },
  { key: 'decisionOutcome', title: 'Decision Outcomes' },
  { key: 'formula', title: 'Formulas' },
  { key: 'recordOutput', title: 'Record Outputs' },
  { key: 'recordVariable', title: 'Record (Single) Variables' },
  { key: 'choice', title: 'Choices' },
  { key: 'textTemplate', title: 'Text Templates' },
  { key: 'stage', title: 'Stages' },
  { key: 'variable', title: 'Variables' },
];

/** Per-category glyph, echoing Flow Builder's Toolbox icons. */
function ResourceIcon({ category }: { category: FlowResourceCategoryView }) {
  const p = { size: 15, color: T.textMuted, strokeWidth: 2 } as const;
  switch (category) {
    case 'actionOutput':
      return <Zap {...p} />;
    case 'apexVariable':
      return <Terminal {...p} />;
    case 'recordVariable':
    case 'recordOutput':
      return <Database {...p} />;
    case 'decisionOutcome':
      return <GitBranch {...p} />;
    case 'formula':
      return <Sigma {...p} />;
    case 'constant':
      return <Hash {...p} />;
    case 'choice':
      return <ListChecks {...p} />;
    case 'textTemplate':
      return <FileText {...p} />;
    case 'stage':
      return <Flag {...p} />;
    case 'collectionVariable':
    case 'variable':
    default:
      return <TypeIcon {...p} />;
  }
}

export function ResourcesSection({ model }: { model: FlowModelView }) {
  const resources = model.resources ?? [];

  const byCat = new Map<FlowResourceCategoryView, typeof resources>();
  for (const r of resources) {
    const list = byCat.get(r.category) ?? [];
    list.push(r);
    byCat.set(r.category, list);
  }

  if (resources.length === 0) {
    return (
      <Section title={t('section.resources')} open onToggle={() => {}}>
        <EmptyHint text="No resources." />
      </Section>
    );
  }

  return (
    <div style={{ borderBottom: `1px solid ${T.separator}` }}>
      <div
        style={{
          padding: '12px 16px 4px 16px',
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: 0.6,
          textTransform: 'uppercase',
          color: T.textMuted,
        }}
      >
        Resources
      </div>
      {RESOURCE_CATEGORY_ORDER.map(({ key, title }) => {
        const items = byCat.get(key);
        if (!items || items.length === 0) return null;
        return <ResourceCategory key={key} category={key} title={tp(title)} items={items} />;
      })}
    </div>
  );
}

/**
 * One collapsible category group — header row (chevron + title + count) with a
 * list of icon+name rows underneath. Matches the Flow Builder Toolbox: the row
 * shows only the resource name; its type/details live in the click target.
 */
function ResourceCategory({
  category,
  title,
  items,
}: {
  category: FlowResourceCategoryView;
  title: string;
  items: FlowResourceView[];
}) {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 16px',
          background: 'none',
          border: 'none',
          color: T.textPrimary,
          cursor: 'pointer',
          fontSize: 12.5,
          fontWeight: 600,
          fontFamily: T.fontFamily,
          textAlign: 'left',
        }}
      >
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <span>{title}</span>
        <span style={{ color: T.textMuted, fontWeight: 500 }}>({items.length})</span>
      </button>
      {open
        ? items.map((r, i) => <ResourceRow key={`${category}-${r.name}-${i}`} resource={r} />)
        : null}
    </div>
  );
}

/**
 * One resource row, Flow-Builder style: a category icon + the resource name,
 * nothing else. The datatype / IO / source is folded into the hover tooltip
 * (the equivalent of Flow Builder's `>` detail affordance) so the list stays a
 * clean, scannable single column instead of a wall of chips and sublines.
 */
function ResourceRow({ resource }: { resource: FlowResourceView }) {
  const tip = [resource.dataType, resource.detail].filter(Boolean).join(' · ') || resource.name;
  return (
    <div
      title={tip}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        padding: '5px 16px 5px 34px',
        cursor: 'default',
      }}
    >
      <span style={{ flexShrink: 0, display: 'flex' }}>
        <ResourceIcon category={resource.category} />
      </span>
      <span
        style={{
          fontSize: 12.5,
          color: T.textPrimary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          minWidth: 0,
        }}
      >
        {resource.name}
      </span>
    </div>
  );
}
