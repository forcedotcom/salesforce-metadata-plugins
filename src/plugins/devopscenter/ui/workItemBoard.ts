/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * View model for the work item board. Kept out of the components so the
 * display rules can be tested without a DOM.
 *
 * The board mirrors DevOps Center's own Kanban, `runtime_alm_devops/workItemsBoard`
 * in core: one column per status in a fixed order, cards newest first, and no
 * column for the terminal and non-workflow statuses.
 */

import type { DevOpsCenterViewData, DevOpsCenterWorkItem, WorkItemStatus } from '../types/index.js';

export interface BoardColumnDefinition {
  status: WorkItemStatus;
  label: string;
}

/** Core's `COLUMN_STATUSES`, with the `WorkItemStatusLabels` English values. */
export const BOARD_COLUMNS: readonly BoardColumnDefinition[] = [
  { status: 'NEW', label: 'New' },
  { status: 'PLANNED', label: 'Planned' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'IN_REVIEW', label: 'In Review' },
  { status: 'READY_TO_PROMOTE', label: 'Ready to Promote' },
  { status: 'PROMOTED', label: 'Promoted' },
  { status: 'CLOSED', label: 'Closed' },
];

/**
 * Core shows Planned only in orgs with DevOps governance access. The payload
 * doesn't say whether the org has it, so the board shows the column only when
 * a work item is Planned.
 */
export const GOVERNANCE_COLUMN_STATUS: WorkItemStatus = 'PLANNED';

/** Labels for the statuses core's board has no column for. */
const OFF_BOARD_LABEL_BY_STATUS: Partial<Record<WorkItemStatus, string>> = {
  MERGE_CONFLICT: 'Merge Conflict',
  NEVERED: 'Never',
  COMBINED: 'Combined',
  MIGRATION_PENDING: 'Migration Pending',
};

// Maps, so host-sent values such as "constructor" can't hit Object.prototype.
const COLUMN_BY_STATUS = new Map<string, BoardColumnDefinition>(
  BOARD_COLUMNS.map((column) => [column.status, column])
);
const OFF_BOARD_LABELS = new Map<string, string>(Object.entries(OFF_BOARD_LABEL_BY_STATUS));

export const NO_SUBJECT_LABEL = 'No subject';

export interface WorkItemCard {
  id: string;
  name: string;
  /** The subject, or {@link NO_SUBJECT_LABEL} when it is empty. */
  subject: string;
  hasSubject: boolean;
}

export interface BoardColumn extends BoardColumnDefinition {
  cards: WorkItemCard[];
}

export interface OffBoardStatus {
  /** A readable label, or the raw value for a status this plugin doesn't know. */
  label: string;
  count: number;
}

export interface WorkItemBoard {
  columns: BoardColumn[];
  /** Cards on the board. */
  shownCount: number;
  /** Work items at the source: the host's total, or every work item it sent. */
  totalCount: number;
  /** Work items sent with a status that has no column, in first-seen order. */
  offBoard: OffBoardStatus[];
}

const NAME_COLLATOR = new Intl.Collator('en', { numeric: true });

function modifiedTime(item: DevOpsCenterWorkItem): number | null {
  const ms = item.lastModified === null ? Number.NaN : Date.parse(item.lastModified);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Core sorts each column by `LastModifiedDate`, newest first. The sf CLI sends
 * no timestamps, so items without one go last, newest autonumber first.
 * Autonumbers compare numerically, so WI-1000000 sorts above WI-999999.
 */
export function compareNewestFirst(a: DevOpsCenterWorkItem, b: DevOpsCenterWorkItem): number {
  const timeA = modifiedTime(a);
  const timeB = modifiedTime(b);
  if (timeA !== timeB) {
    if (timeA === null) return 1;
    if (timeB === null) return -1;
    return timeB - timeA;
  }
  return NAME_COLLATOR.compare(b.name, a.name) || NAME_COLLATOR.compare(a.id, b.id);
}

export function toCard(item: DevOpsCenterWorkItem): WorkItemCard {
  const hasSubject = item.subject.length > 0;
  return {
    id: item.id,
    name: item.name,
    subject: hasSubject ? item.subject : NO_SUBJECT_LABEL,
    hasSubject,
  };
}

export function buildWorkItemBoard(data: DevOpsCenterViewData): WorkItemBoard {
  const cardsByStatus = new Map<string, WorkItemCard[]>();
  const offBoard = new Map<string, OffBoardStatus>();
  let shownCount = 0;

  for (const item of [...data.workItems].sort(compareNewestFirst)) {
    if (!COLUMN_BY_STATUS.has(item.status)) {
      const entry = offBoard.get(item.status);
      if (entry) {
        entry.count += 1;
      } else {
        const label = OFF_BOARD_LABELS.get(item.status) ?? item.status;
        offBoard.set(item.status, { label, count: 1 });
      }
      continue;
    }
    shownCount += 1;
    const cards = cardsByStatus.get(item.status);
    if (cards) {
      cards.push(toCard(item));
    } else {
      cardsByStatus.set(item.status, [toCard(item)]);
    }
  }

  const columns = BOARD_COLUMNS.filter(
    (column) => column.status !== GOVERNANCE_COLUMN_STATUS || cardsByStatus.has(column.status)
  ).map((column) => ({ ...column, cards: cardsByStatus.get(column.status) ?? [] }));

  return {
    columns,
    shownCount,
    // A total below what was sent is a validator warning; count what arrived.
    totalCount: Math.max(data.totalWorkItemCount ?? 0, data.workItems.length),
    offBoard: [...offBoard.values()],
  };
}

/** "1 work item", "8 work items". */
export function countLabel(count: number): string {
  return count === 1 ? '1 work item' : `${count} work items`;
}

/** Core's `workItemCountShowingSome` and `workItemCountShowingAll`. */
export function boardCountLabel(board: WorkItemBoard): string {
  if (board.shownCount < board.totalCount) {
    return `${board.shownCount} of ${board.totalCount} Work Items`;
  }
  const items = board.shownCount === 1 ? '1 Work Item' : `${board.shownCount} Work Items`;
  return `${items} • Showing All`;
}

/** What the live region reads, without the bullet a screen reader would speak. */
export function boardAnnouncement(board: WorkItemBoard): string {
  return board.shownCount < board.totalCount
    ? `${board.shownCount} of ${board.totalCount} work items.`
    : `${countLabel(board.shownCount)}.`;
}

/** "2 work items aren't on the board: Merge Conflict (1), Combined (1)." */
export function offBoardNote(offBoard: readonly OffBoardStatus[]): string | null {
  if (offBoard.length === 0) {
    return null;
  }
  const count = offBoard.reduce((sum, entry) => sum + entry.count, 0);
  const verb = count === 1 ? 'isn’t' : 'aren’t';
  const statuses = offBoard.map((entry) => `${entry.label} (${entry.count})`).join(', ');
  return `${countLabel(count)} ${verb} on the board: ${statuses}.`;
}

/** Localized date and time, or `null` when the host sent an unparseable timestamp. */
export function formatTimestamp(value: string): string | null {
  const ms = Date.parse(value);
  return Number.isNaN(ms)
    ? null
    : new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
