/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import {
  countLabel,
  type BoardColumn,
  type WorkItemBoard as WorkItemBoardModel,
  type WorkItemCard,
} from '../workItemBoard';
import { ViewActionButton } from '../viewActions';

const WORK_ITEM_NAME = /^WI-[0-9]{1,10}$/;

/**
 * The status moves a card offers, the same two targets the CLI allows. Statuses
 * past Ready to Promote change only by promoting.
 */
export const STATUS_MOVES: Readonly<
  Record<string, readonly { toStatus: 'IN_PROGRESS' | 'READY_TO_PROMOTE'; text: string }[]>
> = {
  NEW: [{ toStatus: 'IN_PROGRESS', text: 'Start' }],
  PLANNED: [{ toStatus: 'IN_PROGRESS', text: 'Start' }],
  IN_PROGRESS: [{ toStatus: 'READY_TO_PROMOTE', text: 'Ready to Promote' }],
  READY_TO_PROMOTE: [{ toStatus: 'IN_PROGRESS', text: 'Back to In Progress' }],
};

const STATUS_LABELS = { IN_PROGRESS: 'In Progress', READY_TO_PROMOTE: 'Ready to Promote' } as const;

function StatusMoves({
  card,
  status,
}: {
  card: WorkItemCard;
  status: string;
}): React.ReactElement | null {
  const moves = STATUS_MOVES[status];
  if (!moves || !WORK_ITEM_NAME.test(card.name)) return null;
  return (
    <div className="devopscenter-card-actions">
      {moves.map((move) => (
        <ViewActionButton
          key={move.toStatus}
          action="setWorkItemStatus"
          params={{ workItemId: card.id, workItemName: card.name, toStatus: move.toStatus }}
          text={move.text}
          ariaLabel={`Move ${card.name} to ${STATUS_LABELS[move.toStatus]}`}
          className="devopscenter-card-action"
        />
      ))}
    </div>
  );
}

/** Core's `workItemKanbanCard`: the name and the subject, and its status moves. */
function Card({ card, status }: { card: WorkItemCard; status: string }): React.ReactElement {
  return (
    <li className="devopscenter-card">
      <h3 className="devopscenter-card-name">{card.name}</h3>
      <p
        className={
          card.hasSubject
            ? 'devopscenter-card-subject'
            : 'devopscenter-card-subject mv-text-secondary'
        }
        title={card.hasSubject ? card.subject : undefined}
      >
        {card.subject}
      </p>
      <StatusMoves card={card} status={status} />
    </li>
  );
}

function Column({ column }: { column: BoardColumn }): React.ReactElement {
  const headingId = `devopscenter-column-${column.status}`;
  return (
    <section className="devopscenter-column">
      <h2 id={headingId} className="devopscenter-column-title">
        <span>{column.label}</span>
        <span className="devopscenter-column-count" aria-hidden="true">
          {column.cards.length}
        </span>
        <span className="visually-hidden">, {countLabel(column.cards.length)}</span>
      </h2>
      {column.cards.length === 0 ? null : (
        <ul className="devopscenter-cards" aria-labelledby={headingId}>
          {column.cards.map((card) => (
            <Card key={card.id} card={card} status={column.status} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * One column per status, in core's order. The columns share the width, and the
 * board scrolls down as one.
 */
export function WorkItemBoard({ board }: { board: WorkItemBoardModel }): React.ReactElement {
  return (
    // Focusable so keyboard users can scroll the board.
    <div className="devopscenter-board" role="region" aria-label="Work item board" tabIndex={0}>
      {board.columns.map((column) => (
        <Column key={column.status} column={column} />
      ))}
    </div>
  );
}
