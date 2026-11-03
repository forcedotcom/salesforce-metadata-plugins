/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The card that renders one placed node onto the canvas. Handles all three
 * shapes:
 *
 *   - collapsed 264 group summary (its own header bar + inset summary card)
 *   - End element (circular red target)
 *   - every other element (icon + label + type in a bordered card)
 *
 * Branch-collapsible sources (Decision / Loop with re-converging outcomes) also
 * expose a chevron toggle on the card's left edge; the chevron and card body
 * are independent click targets (chevron → fold; body → inspector).
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { FlowIcon } from '@shared/components/FlowIcons';
import { ShapedTile } from '../ShapedTile';
import { ChevronDown, ChevronRight, LayoutGrid } from '../ChromeIcons';
import { GROUP_HEADER_H, GROUP_INNER_PAD, GROUP_SUMMARY_CARD_H } from '../layout';
import type { Placed } from '../layout';
import { ConnDot } from './ConnDot';
import { GROUP_RING_SHADOW } from './GroupBox';
import { StageCard } from './StageCard';
import { t } from '../../../i18n';
import { tp } from '../../../i18n/parserLabels';

export function NodeView({
  placed,
  selected,
  collapsible,
  isCollapsed,
  isGroupSummary,
  onSelect,
  onSelectStep,
  selectedStepName,
  onExpandGroup,
  onToggleCollapse,
}: {
  placed: Placed;
  selected: boolean;
  collapsible: boolean;
  isCollapsed: boolean;
  isGroupSummary?: boolean;
  onSelect: (id: string) => void;
  /** For orchestrator stage step rows — opens the step's details in the sidebar. */
  onSelectStep?: (stageId: string, stepName: string) => void;
  /** When set, highlights the matching step row inside the stage card. */
  selectedStepName?: string | null;
  /** Only for a collapsed group summary — re-expands the group. */
  onExpandGroup?: () => void;
  onToggleCollapse: (id: string) => void;
}) {
  const { node } = placed;

  // A collapsed 264 group renders as its own container (spec parity): a filled
  // header bar with a chevron-right (expand) + name + count, and an inset
  // summary card reporting element and boundary-connection counts. Clicking
  // the chevron re-expands; clicking the container body selects it (focus ring).
  if (isGroupSummary) {
    const conns = node.groupConnections;
    const connText = conns
      ? `${conns.incoming} incoming, ${conns.outgoing} outgoing connections`
      : undefined;
    return (
      <div
        data-no-pan
        onClick={() => onSelect(node.id)}
        title={node.label}
        style={{
          position: 'absolute',
          left: placed.x,
          top: placed.y,
          width: placed.w,
          minHeight: placed.h,
          boxSizing: 'border-box',
          backgroundColor: 'rgba(120,120,140,0.06)',
          border: `1px solid ${selected ? T.focusBorder : T.borderDefault}`,
          borderRadius: T.radiusLg,
          boxShadow: selected ? GROUP_RING_SHADOW : T.shadowSm,
          cursor: 'pointer',
        }}
      >
        <ConnDot top />
        <ConnDot />
        {/* Header bar — filled accent, chevron-right = expand. */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            height: GROUP_HEADER_H,
            padding: '0 12px',
            boxSizing: 'border-box',
            borderTopLeftRadius: T.radiusLg,
            borderTopRightRadius: T.radiusLg,
            backgroundColor: T.flowAction,
            color: T.textInverse,
          }}
        >
          <button
            type="button"
            data-no-pan
            onClick={(e) => {
              e.stopPropagation();
              onExpandGroup?.();
            }}
            title={t('group.expand')}
            style={{
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 18,
              height: 18,
              padding: 0,
              border: 'none',
              background: 'transparent',
              color: T.textInverse,
              cursor: 'pointer',
            }}
          >
            <ChevronRight size={14} />
          </button>
          <span
            style={{
              flex: 1,
              minWidth: 0,
              fontSize: 12,
              fontWeight: 700,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {node.label}
          </span>
          <span style={{ flexShrink: 0, opacity: 0.85, fontSize: 12, fontWeight: 600 }}>
            {placed.node.detail?.match(/^\d+/)?.[0] ?? ''}
          </span>
        </div>
        {/* Inset summary card — "N Elements" + boundary connections. */}
        <div style={{ padding: GROUP_INNER_PAD }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              height: GROUP_SUMMARY_CARD_H,
              padding: '0 12px',
              boxSizing: 'border-box',
              backgroundColor: T.bgElevated,
              border: `1px solid ${T.borderDefault}`,
              borderRadius: T.radiusMd,
            }}
          >
            <span
              style={{
                flexShrink: 0,
                width: 34,
                height: 34,
                borderRadius: T.radiusMd,
                backgroundColor: T.flowOrchestration,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: T.textInverse,
              }}
            >
              <LayoutGrid size={18} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: T.textBright,
                  lineHeight: 1.2,
                }}
              >
                {node.detail
                  ? node.detail.replace(/^(\d+) element/, (_m, n) => `${n} ${t('count.element')}`)
                  : t('count.elements')}
              </div>
              {connText ? (
                <div
                  style={{
                    fontSize: 11,
                    fontStyle: 'italic',
                    color: T.textSecondary,
                    marginTop: 2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {connText}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Flow Orchestrator stage — a container card with a colored header band and
  // one row per `<stageSteps>`. Rendered by a dedicated component to keep the
  // uniform-card path uncluttered.
  if (node.kind === 'stage' && node.steps && node.steps.length > 0) {
    return (
      <StageCard
        placed={placed}
        selected={selected}
        onSelect={onSelect}
        onStepSelect={onSelectStep}
        selectedStepName={selectedStepName}
      />
    );
  }

  if (node.kind === 'end') {
    // Render the Flow Builder End glyph directly so its red (#EA001E) matches
    // the legend's End tile and the Flow Builder palette — using the theme's
    // semantic `statusNegative` renders as the IDE's warning-orange in some
    // themes, which doesn't match Flow Builder's red end marker.
    return (
      <div
        style={{
          position: 'absolute',
          left: placed.x,
          top: placed.y,
          width: placed.w,
          height: placed.h,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '50%',
          boxShadow: `0 0 0 4px ${T.canvasBg}, ${T.shadowMd}`,
        }}
        title={t('node.end')}
      >
        <FlowIcon kind="end" size={placed.w} title={t('node.end')} />
      </div>
    );
  }

  return (
    <div
      data-no-pan
      // Vibe-edit hit-test id. Every element on this uniform-card path is a
      // first-class selectable element — including the synthetic Start bookend
      // (`kind: 'start'`), which carries real trigger/entry configuration and is
      // projected into the SelectionGraph under its stable `FLOW_START` id. The
      // terminal End bookend is the only non-selectable node here, and it takes
      // its own circular-glyph branch above (never reaches this card).
      data-mv-id={node.id}
      onClick={() => onSelect(node.id)}
      style={{
        position: 'absolute',
        left: placed.x,
        top: placed.y,
        width: placed.w,
        minHeight: placed.h,
        backgroundColor: T.bgElevated,
        border: `1px solid ${selected ? T.interactivePrimary : T.borderDefault}`,
        // When not click-selected, emit NO inline outline (undefined, not 'none'):
        // an inline `outline: none` outranks the core-sdk `[data-mv-hover]` /
        // `[data-mv-selected]` stylesheet rules, silently suppressing the vibe-edit
        // hover/marquee highlight. Omitting the property lets those rules paint.
        outline: selected ? `1px solid ${T.interactivePrimary}` : undefined,
        borderRadius: T.radiusMd,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '0 14px 0 10px',
        boxSizing: 'border-box',
        boxShadow: selected ? T.shadowXl : T.panelShadow,
        cursor: 'pointer',
      }}
      title={node.description ?? node.label}
    >
      <ConnDot top />
      <ConnDot />
      {/* Collapse toggle: a distinct boxed button INSIDE the card's left edge —
          its own bordered tile (not a bare chevron) so it reads as a separate
          click target from the card body (card click → inspector; this → fold
          the branches). stopPropagation keeps the two from triggering each
          other. */}
      {collapsible ? (
        <button
          type="button"
          data-no-pan
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(node.id);
          }}
          title={isCollapsed ? t('branches.expand') : t('branches.collapse')}
          style={{
            flexShrink: 0,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            marginLeft: -2,
            borderRadius: T.radiusSm,
            border: 'none',
            backgroundColor: 'transparent',
            color: T.textSecondary,
            cursor: 'pointer',
          }}
        >
          {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
        </button>
      ) : null}
      <ShapedTile kind={node.kind} size={42} glyph={20} />
      {/* Card face is uniform across every element: icon + label + type only
          (Flow Builder parity). Full configuration is progressive-disclosure —
          it lives in the inspector on click — so cards never vary in height or
          become a wall of text (PM feedback #1). */}
      <div style={{ minWidth: 0, flex: 1, padding: '8px 0' }}>
        <div
          style={{
            fontSize: 13.5,
            fontWeight: 700,
            color: T.textBright,
            lineHeight: 1.2,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            minWidth: 0,
          }}
        >
          {node.label}
        </div>
        <div style={{ fontSize: 11, color: T.textMuted, marginTop: 1 }}>{tp(node.typeLabel)}</div>
      </div>
    </div>
  );
}
