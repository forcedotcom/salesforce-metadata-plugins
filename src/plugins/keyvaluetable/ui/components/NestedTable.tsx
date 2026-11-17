/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useMemo, useState } from 'react';
import type { KeyValueTreeNode } from '../../types/KeyValueTableData';
import { VSCODE_TOKENS as V } from './tokens';
import { MoreRows, usePagedCount } from './MoreRows';
import { ValueCellView, classifyValue, humanize, tdStyle, thStyle } from './panel-kit';

/** A child that holds more elements (a nested collection), as opposed to a plain field. */
const isGroup = (n: KeyValueTreeNode) => (n.children?.length ?? 0) > 0 || n.truncated === true;

/** Nested children grouped by element name, in first-seen order. */
function groupsOf(item: KeyValueTreeNode): Array<[string, KeyValueTreeNode[]]> {
  const groups = new Map<string, KeyValueTreeNode[]>();
  for (const child of item.children ?? []) {
    if (isGroup(child)) {
      const list = groups.get(child.key);
      if (list) {
        list.push(child);
      } else {
        groups.set(child.key, [child]);
      }
    }
  }
  return [...groups.entries()];
}

function fieldsOf(item: KeyValueTreeNode): KeyValueTreeNode[] {
  return (item.children ?? []).filter((c) => !isGroup(c) && c.value !== undefined);
}

/**
 * Identity of each row that survives a data refresh: its summary and field values, with a
 * counter so identical rows stay distinct. Open state keys off this, not the row number.
 */
function rowKeys(items: KeyValueTreeNode[]): string[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const sig = [item.summary ?? '', ...fieldsOf(item).map((f) => `${f.key}=${f.value}`)].join('|');
    const n = seen.get(sig) ?? 0;
    seen.set(sig, n + 1);
    return `${sig}#${n}`;
  });
}

/**
 * One collection as a table: every item is a row whose own fields stay visible in
 * columns. Items that hold further collections get a toggle; opening it shows those
 * collections as nested tables directly under the row, so nothing above or beside it
 * is hidden. Nested rows mount only once opened, which keeps large or recursive data cheap.
 */
export function NestedTable({ name, items }: { name: string; items: KeyValueTreeNode[] }) {
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const columns: string[] = [];
  for (const item of items) {
    for (const f of fieldsOf(item)) {
      if (!columns.includes(f.key)) columns.push(f.key);
    }
  }
  const colCount = Math.max(columns.length, 1) + 1;
  const keys = useMemo(() => rowKeys(items), [items]);
  const { shown, more } = usePagedCount(items.length);

  return (
    <table
      aria-label={humanize(name)}
      style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'auto' }}
    >
      <thead>
        <tr>
          <th scope="col" style={{ ...thStyle, width: 28 }} aria-label="Expand" />
          {columns.length === 0 ? (
            <th scope="col" style={thStyle}>
              {humanize(name)}
            </th>
          ) : (
            columns.map((c) => (
              <th scope="col" key={c} style={thStyle}>
                {humanize(c)}
              </th>
            ))
          )}
        </tr>
      </thead>
      <tbody>
        {items.slice(0, shown).map((item, i) => {
          const groups = groupsOf(item);
          const rowKey = keys[i];
          const hasDetail = groups.length > 0 || item.truncated === true;
          const open = !!openRows[rowKey];
          const fields = new Map(fieldsOf(item).map((f) => [f.key, f.value ?? '']));
          return (
            <React.Fragment key={rowKey}>
              <tr style={{ borderBottom: `1px solid ${V.separator}` }}>
                <td style={{ ...tdStyle, padding: '9px 4px 9px 12px' }}>
                  {hasDetail && (
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-label={`${open ? 'Hide' : 'Show'} ${
                        groups.length ? groups.map(([k]) => humanize(k)).join(', ') : 'details'
                      } of ${humanize(name)} ${i + 1}`}
                      onClick={() => setOpenRows((r) => ({ ...r, [rowKey]: !r[rowKey] }))}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: V.textMuted,
                        padding: 0,
                      }}
                    >
                      {open ? '▾' : '▸'}
                    </button>
                  )}
                </td>
                {columns.length === 0 ? (
                  <td style={tdStyle}>
                    {item.summary ?? `${humanize(name)} ${i + 1}`}
                    {groups.length > 0 && (
                      <span style={{ color: V.textMuted, marginLeft: V.spacingSm }}>
                        {groups.map(([k, v]) => `${v.length} ${humanize(k)}`).join(' · ')}
                      </span>
                    )}
                  </td>
                ) : (
                  columns.map((c, j) => {
                    const value = fields.get(c);
                    return (
                      <td key={c} style={j === 0 ? { ...tdStyle, color: V.textPrimary } : tdStyle}>
                        {value === undefined || value === '' ? (
                          <span style={{ color: V.textMuted }}>—</span>
                        ) : (
                          <ValueCellView cell={classifyValue(value, c)} />
                        )}
                      </td>
                    );
                  })
                )}
              </tr>
              {open && (
                <tr style={{ borderBottom: `1px solid ${V.separator}` }}>
                  <td />
                  <td
                    colSpan={colCount - 1 || 1}
                    style={{
                      padding: `0 0 ${V.spacingMd}px`,
                      backgroundColor: V.bgSurface,
                    }}
                  >
                    {item.truncated && (
                      <div style={{ padding: V.spacingMd, color: V.textMuted }}>
                        … depth limit reached
                      </div>
                    )}
                    {groups.map(([key, children]) => (
                      <div
                        key={key}
                        style={{
                          marginLeft: V.spacingMd,
                          borderLeft: `2px solid ${V.borderDefault}`,
                        }}
                      >
                        <div
                          style={{
                            padding: `${V.spacingSm}px ${V.spacingMd}px`,
                            fontSize: V.fontSizeSm,
                            fontWeight: 700,
                            color: V.textSecondary,
                          }}
                        >
                          {humanize(key)} ({children.length})
                        </div>
                        <NestedTable name={key} items={children} />
                      </div>
                    ))}
                  </td>
                </tr>
              )}
            </React.Fragment>
          );
        })}
        <MoreRows shown={shown} total={items.length} colSpan={colCount} onMore={more} />
      </tbody>
    </table>
  );
}
