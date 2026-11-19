/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  NO_SUBJECT_LABEL,
  boardAnnouncement,
  boardCountLabel,
  buildWorkItemBoard,
  formatTimestamp,
  offBoardNote,
  type WorkItemBoard,
} from '../ui/workItemBoard';
import { loadSample, makeViewData, makeWorkItem } from './testUtils';

function columnLabels(board: WorkItemBoard): string[] {
  return board.columns.map((column) => column.label);
}

function cardNames(board: WorkItemBoard, status: string): string[] {
  return board.columns.find((column) => column.status === status)?.cards.map((c) => c.name) ?? [];
}

function boardOf(...items: Parameters<typeof makeWorkItem>[0][]): WorkItemBoard {
  return buildWorkItemBoard(
    makeViewData({
      workItems: items.map((item, index) => makeWorkItem({ id: `wi-${index}`, ...item })),
    })
  );
}

describe('buildWorkItemBoard', () => {
  describe('columns', () => {
    it('follows core’s order and leaves out Planned when nothing is planned', () => {
      expect(columnLabels(buildWorkItemBoard(loadSample()))).toEqual([
        'New',
        'In Progress',
        'In Review',
        'Ready to Promote',
        'Promoted',
        'Closed',
      ]);
    });

    it('shows Planned after New when a work item is planned', () => {
      const board = boardOf({ status: 'PLANNED' });

      expect(columnLabels(board).slice(0, 3)).toEqual(['New', 'Planned', 'In Progress']);
      expect(cardNames(board, 'PLANNED')).toEqual(['WI-000001']);
    });

    it('keeps empty columns', () => {
      const board = boardOf({ status: 'IN_REVIEW' });

      expect(board.columns).toHaveLength(6);
      expect(board.columns.filter((column) => column.cards.length > 0)).toHaveLength(1);
    });

    it('puts each sample work item in its status column', () => {
      const board = buildWorkItemBoard(loadSample());

      expect(cardNames(board, 'NEW')).toEqual(['WI-000108']);
      expect(cardNames(board, 'IN_PROGRESS')).toEqual(['WI-000107']);
      expect(cardNames(board, 'IN_REVIEW')).toEqual(['WI-000106']);
      expect(cardNames(board, 'READY_TO_PROMOTE')).toEqual(['WI-000104']);
      expect(cardNames(board, 'PROMOTED')).toEqual(['WI-000103', 'WI-000102']);
      expect(cardNames(board, 'CLOSED')).toEqual(['WI-000101']);
    });
  });

  describe('order', () => {
    it('puts the most recently modified first, then items without a timestamp', () => {
      const board = boardOf(
        { name: 'WI-000001', lastModified: '2026-10-01T00:00:00.000Z' },
        { name: 'WI-000002', lastModified: null },
        { name: 'WI-000003', lastModified: '2026-10-03T00:00:00.000Z' },
        { name: 'WI-000004', lastModified: 'not a date' }
      );

      expect(cardNames(board, 'IN_PROGRESS')).toEqual([
        'WI-000003',
        'WI-000001',
        'WI-000004',
        'WI-000002',
      ]);
    });

    it('compares autonumbers numerically, then by id', () => {
      const board = boardOf(
        { id: 'b', name: 'WI-999999', lastModified: null },
        { id: 'c', name: 'WI-1000000', lastModified: null },
        { id: 'a', name: 'WI-999999', lastModified: null }
      );

      expect(board.columns[1].cards.map((card) => card.id)).toEqual(['c', 'a', 'b']);
    });
  });

  describe('cards', () => {
    it('keeps the name and subject', () => {
      const [card] = boardOf({
        name: 'WI-000042',
        subject: 'Fix login',
        assigneeName: 'Riley Chen',
      }).columns[1].cards;

      expect(card).toEqual({
        id: 'wi-0',
        name: 'WI-000042',
        subject: 'Fix login',
        hasSubject: true,
      });
    });

    it('uses a placeholder for an empty subject', () => {
      const [card] = boardOf({ subject: '' }).columns[1].cards;

      expect(card).toMatchObject({ subject: NO_SUBJECT_LABEL, hasSubject: false });
    });
  });

  describe('statuses without a column', () => {
    it('counts them off the board, with readable labels', () => {
      const board = buildWorkItemBoard(loadSample());

      expect(board.shownCount).toBe(7);
      expect(board.offBoard).toEqual([{ label: 'Merge Conflict', count: 1 }]);
    });

    it('groups repeats and shows unknown statuses raw, including prototype names', () => {
      const board = boardOf(
        { status: 'COMBINED', lastModified: '2026-10-03T00:00:00.000Z' },
        { status: 'constructor', lastModified: '2026-10-02T00:00:00.000Z' },
        { status: 'COMBINED', lastModified: '2026-10-01T00:00:00.000Z' },
        { status: 'NEVERED', lastModified: null }
      );

      expect(board.shownCount).toBe(0);
      expect(board.offBoard).toEqual([
        { label: 'Combined', count: 2 },
        { label: 'constructor', count: 1 },
        { label: 'Never', count: 1 },
      ]);
    });
  });

  describe('total', () => {
    it('uses the host’s total when it sent only some work items', () => {
      const board = buildWorkItemBoard(makeViewData({ totalWorkItemCount: 627 }));

      expect(board).toMatchObject({ shownCount: 1, totalCount: 627 });
    });

    it('counts what was sent when there is no total or it is too small', () => {
      expect(buildWorkItemBoard(loadSample()).totalCount).toBe(8);
      expect(buildWorkItemBoard({ ...loadSample(), totalWorkItemCount: 3 }).totalCount).toBe(8);
    });
  });
});

describe('labels', () => {
  const board = (shownCount: number, totalCount: number): WorkItemBoard => ({
    columns: [],
    shownCount,
    totalCount,
    offBoard: [],
  });

  it('reads like core’s board header', () => {
    expect(boardCountLabel(board(50, 627))).toBe('50 of 627 Work Items');
    expect(boardCountLabel(board(8, 8))).toBe('8 Work Items • Showing All');
    expect(boardCountLabel(board(1, 1))).toBe('1 Work Item • Showing All');
    expect(boardCountLabel(board(0, 0))).toBe('0 Work Items • Showing All');
  });

  it('announces without the bullet', () => {
    expect(boardAnnouncement(board(50, 627))).toBe('50 of 627 work items.');
    expect(boardAnnouncement(board(1, 1))).toBe('1 work item.');
  });

  it('lists the statuses that are off the board', () => {
    expect(offBoardNote([])).toBeNull();
    expect(offBoardNote([{ label: 'Merge Conflict', count: 1 }])).toBe(
      '1 work item isn’t on the board: Merge Conflict (1).'
    );
    expect(
      offBoardNote([
        { label: 'Combined', count: 2 },
        { label: 'Never', count: 1 },
      ])
    ).toBe('3 work items aren’t on the board: Combined (2), Never (1).');
  });

  it('formats a timestamp, or returns null when it can’t be parsed', () => {
    expect(formatTimestamp('2026-10-05T10:00:00.000Z')).toEqual(expect.any(String));
    expect(formatTimestamp('not a date')).toBeNull();
  });
});
