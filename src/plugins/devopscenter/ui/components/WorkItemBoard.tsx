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

/** Core's `workItemKanbanCard`: the name and the subject. Read-only. */
function Card({ card }: { card: WorkItemCard }): React.ReactElement {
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
            <Card key={card.id} card={card} />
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
