/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The 264 group container's canvas pieces: the filled box that wraps member
 * nodes (drawn BEFORE the edges so connectors can cross it), plus the header
 * chip drawn AFTER the edges (so the incoming connector is occluded by the
 * bar and appears to "enter" the group rather than poke through it). Both
 * gain a blue focus ring when the container is selected.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { ChevronDown } from '../ChromeIcons';
import { GROUP_HEADER_H } from '../layout';
import type { PlacedGroup } from '../layout';
import { t } from '../../../i18n';

/**
 * Blue focus ring painted around a selected group container ("Selected =
 * Property Panel opened" from the spec). A 1px surface-colored gap separates
 * the ring from the box, matching the mock.
 */
export const GROUP_RING_SHADOW = `0 0 0 1px ${T.canvasBg}, 0 0 0 3px ${T.focusBorder}`;

export function GroupBox({ group, selected }: { group: PlacedGroup; selected?: boolean }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: group.x,
        top: group.y,
        width: group.w,
        height: group.h,
        borderRadius: T.radiusLg,
        border: `1px solid ${selected ? T.focusBorder : T.borderDefault}`,
        backgroundColor: 'rgba(120,120,140,0.06)',
        boxShadow: selected ? GROUP_RING_SHADOW : T.shadowSm,
      }}
    />
  );
}

/**
 * The group's header bar + collapse toggle. Rendered AFTER the edges so its
 * opaque backing fully covers the connector behind it — the line reads as
 * entering the header, never poking out above it. Filled bar spans the
 * container's top edge (Flow Builder / spec parity): chevron-down + name in
 * white on the accent fill, with the member count on the right. Clicking the
 * chevron collapses; clicking the bar body selects the container.
 */
export function GroupHeader({
  group,
  onCollapse,
  onSelect,
}: {
  group: PlacedGroup;
  onCollapse: () => void;
  onSelect: () => void;
}) {
  return (
    <div
      data-no-pan
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      title={group.label}
      style={{
        position: 'absolute',
        top: group.y,
        left: group.x,
        width: group.w,
        height: GROUP_HEADER_H,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '0 12px',
        borderTopLeftRadius: T.radiusLg,
        borderTopRightRadius: T.radiusLg,
        backgroundColor: T.flowAction,
        fontSize: 12,
        fontWeight: 700,
        color: T.textInverse,
        fontFamily: T.fontFamily,
        cursor: 'pointer',
      }}
    >
      <button
        type="button"
        data-no-pan
        onClick={(e) => {
          e.stopPropagation();
          onCollapse();
        }}
        title={t('group.collapse')}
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
        <ChevronDown size={14} />
      </button>
      <span
        style={{
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {group.label}
      </span>
      <span style={{ flexShrink: 0, opacity: 0.85, fontWeight: 600 }}>{group.count}</span>
    </div>
  );
}
